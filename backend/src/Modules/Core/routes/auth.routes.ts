import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, eq, isNull } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import {
  refreshTokens,
  roles,
  tenantLicenses,
  tenants,
  users,
} from '../../../BuildingBlocks/Persistence/schema.js';
import { verifyPassword } from '../../../BuildingBlocks/Security/password.js';
import { generateRefreshToken, signAccessToken } from '../../../BuildingBlocks/Security/jwt.js';
import { sha256Hex } from '../../../BuildingBlocks/Security/crypto.js';
import type { RadarConfig } from '../../../BuildingBlocks/SharedKernel/config.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { recordAudit } from '../services/auditService.js';

const REFRESH_COOKIE_NAME = 'radar_refresh_token';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 10 * 60 * 1000;

const loginSchema = z.object({
  username: z.string().min(1).max(160),
  password: z.string().min(1).max(128),
  tenantSlug: z.string().min(1).max(80).optional(),
});

export async function registerAuthRoutes(
  app: FastifyInstance,
  db: RadarDb,
  config: RadarConfig,
): Promise<void> {
  const { authenticate } = createAuthGuards(db, config.jwtSecret);

  app.post(
    '/api/v1/auth/login',
    {
      config: {
        rateLimit: {
          max: 15,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Credenciales incompletas' });
      }
      const { username, password, tenantSlug } = parsed.data;

      let tenantRow;
      if (tenantSlug) {
        const rows = await db
          .select()
          .from(tenants)
          .where(and(eq(tenants.slug, tenantSlug), eq(tenants.isActive, true)))
          .limit(1);
        tenantRow = rows[0];
      } else {
        const rows = await db
          .select()
          .from(tenants)
          .where(eq(tenants.isActive, true))
          .limit(2);
        tenantRow = rows[0];
      }

      if (!tenantRow) {
        return reply.code(401).send({ error: 'Credenciales inválidas' });
      }

      const userRows = await db
        .select({
          user: users,
          role: roles,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .where(and(eq(users.tenantId, tenantRow.id), eq(users.username, username)))
        .limit(1);

      const found = userRows[0];
      if (!found || !found.user.isActive) {
        return reply.code(401).send({ error: 'Credenciales inválidas' });
      }

      const now = new Date();
      if (found.user.lockedUntil && found.user.lockedUntil.getTime() > now.getTime()) {
        await recordAudit(db, {
          tenantId: tenantRow.id,
          userId: found.user.id,
          username: found.user.username,
          module: 'core',
          action: 'auth.login',
          result: 'denied',
          newState: { reason: 'account_locked' },
          request,
        });
        return reply.code(429).send({
          error: 'Cuenta temporalmente bloqueada por intentos fallidos. Intentá nuevamente en unos minutos.',
        });
      }

      const valid = await verifyPassword(password, found.user.passwordHash);
      if (!valid) {
        const nextAttempts = found.user.failedLoginAttempts + 1;
        const lockedUntil =
          nextAttempts >= MAX_FAILED_ATTEMPTS
            ? new Date(Date.now() + LOCK_DURATION_MS)
            : null;
        await db
          .update(users)
          .set({
            failedLoginAttempts: nextAttempts,
            lockedUntil,
          })
          .where(eq(users.id, found.user.id));

        await recordAudit(db, {
          tenantId: tenantRow.id,
          userId: found.user.id,
          username: found.user.username,
          module: 'core',
          action: 'auth.login',
          result: 'failure',
          newState: { failedLoginAttempts: nextAttempts },
          request,
        });

        return reply.code(401).send({ error: 'Credenciales inválidas' });
      }

      await db
        .update(users)
        .set({
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
        })
        .where(eq(users.id, found.user.id));

      const permissions = Array.isArray(found.role.permissions)
        ? found.role.permissions
        : [];
      const accessToken = await signAccessToken(
        {
          sub: found.user.id,
          tenantId: tenantRow.id,
          username: found.user.username,
          roleId: found.role.id,
          roleName: found.role.name,
          isSuperAdmin: found.user.isSuperAdmin,
          permissions,
        },
        config.jwtSecret,
      );

      const { raw: rawRefresh, hash: refreshHash } = generateRefreshToken();
      const familyId = randomUUID();
      await db.insert(refreshTokens).values({
        tenantId: tenantRow.id,
        userId: found.user.id,
        familyId,
        tokenHash: refreshHash,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        ipAddress: request.ip,
        userAgent: String(request.headers['user-agent'] ?? '').slice(0, 255) || null,
      });

      reply.setCookie(REFRESH_COOKIE_NAME, rawRefresh, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: 'strict',
        path: '/api/v1/auth',
        maxAge: Math.floor(REFRESH_TTL_MS / 1000),
      });

      const licenseRows = await db
        .select()
        .from(tenantLicenses)
        .where(eq(tenantLicenses.tenantId, tenantRow.id));
      const enabledModules = Array.from(
        new Set(['core', ...licenseRows.filter((l) => l.isEnabled).map((l) => l.moduleCode)]),
      );

      await recordAudit(db, {
        tenantId: tenantRow.id,
        userId: found.user.id,
        username: found.user.username,
        module: 'core',
        action: 'auth.login',
        entityId: found.user.id,
        result: 'success',
        request,
      });

      return {
        accessToken,
        user: {
          id: found.user.id,
          username: found.user.username,
          email: found.user.email,
          fullName: found.user.fullName,
          roleName: found.role.name,
          isSuperAdmin: found.user.isSuperAdmin,
          permissions,
        },
        tenant: {
          id: tenantRow.id,
          slug: tenantRow.slug,
          name: tenantRow.name,
          commercialName: tenantRow.commercialName,
          primaryColor: tenantRow.primaryColor,
          accentColor: tenantRow.accentColor,
          logoLightUrl: tenantRow.logoLightUrl,
          logoDarkUrl: tenantRow.logoDarkUrl,
          timezone: tenantRow.timezone,
          language: tenantRow.language,
          enabledModules,
        },
      };
    },
  );

  app.post('/api/v1/auth/refresh', async (request, reply) => {
    const rawCookie = request.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawCookie) {
      return reply.code(401).send({ error: 'Sesión no encontrada' });
    }

    const tokenHash = sha256Hex(rawCookie);
    const [existing] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);

    if (!existing) {
      reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
      return reply.code(401).send({ error: 'Token de refresco inválido' });
    }

    // Detección de reuso de Refresh Token revocado: invalidar toda la familia
    if (existing.revokedAt) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(refreshTokens.familyId, existing.familyId),
            isNull(refreshTokens.revokedAt),
          ),
        );
      reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
      await recordAudit(db, {
        tenantId: existing.tenantId,
        userId: existing.userId,
        username: 'system',
        module: 'core',
        action: 'auth.refresh_reuse_detected',
        entityId: existing.familyId,
        result: 'denied',
        request,
      });
      return reply.code(401).send({
        error: 'Se detectó reutilización de sesión. Todas las sesiones fueron revocadas por seguridad.',
      });
    }

    if (existing.expiresAt.getTime() < Date.now()) {
      reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
      return reply.code(401).send({ error: 'Sesión expirada' });
    }

    const userRows = await db
      .select({ user: users, role: roles, tenant: tenants })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(eq(users.id, existing.userId), eq(users.tenantId, existing.tenantId)))
      .limit(1);

    const found = userRows[0];
    if (!found || !found.user.isActive || !found.tenant.isActive) {
      reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
      return reply.code(401).send({ error: 'Usuario o tenant inactivo' });
    }

    // Rotación atómica del refresh token
    const { raw: nextRaw, hash: nextHash } = generateRefreshToken();
    const [insertedNext] = await db
      .insert(refreshTokens)
      .values({
        tenantId: existing.tenantId,
        userId: existing.userId,
        familyId: existing.familyId,
        tokenHash: nextHash,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        ipAddress: request.ip,
        userAgent: String(request.headers['user-agent'] ?? '').slice(0, 255) || null,
      })
      .returning();

    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date(), replacedByTokenId: insertedNext.id })
      .where(eq(refreshTokens.id, existing.id));

    const permissions = Array.isArray(found.role.permissions)
      ? found.role.permissions
      : [];
    const accessToken = await signAccessToken(
      {
        sub: found.user.id,
        tenantId: found.tenant.id,
        username: found.user.username,
        roleId: found.role.id,
        roleName: found.role.name,
        isSuperAdmin: found.user.isSuperAdmin,
        permissions,
      },
      config.jwtSecret,
    );

    reply.setCookie(REFRESH_COOKIE_NAME, nextRaw, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: Math.floor(REFRESH_TTL_MS / 1000),
    });

    const licenseRows = await db
      .select()
      .from(tenantLicenses)
      .where(eq(tenantLicenses.tenantId, found.tenant.id));
    const enabledModules = Array.from(
      new Set(['core', ...licenseRows.filter((l) => l.isEnabled).map((l) => l.moduleCode)]),
    );

    return {
      accessToken,
      user: {
        id: found.user.id,
        username: found.user.username,
        email: found.user.email,
        fullName: found.user.fullName,
        roleName: found.role.name,
        isSuperAdmin: found.user.isSuperAdmin,
        permissions,
      },
      tenant: {
        id: found.tenant.id,
        slug: found.tenant.slug,
        name: found.tenant.name,
        commercialName: found.tenant.commercialName,
        primaryColor: found.tenant.primaryColor,
        accentColor: found.tenant.accentColor,
        logoLightUrl: found.tenant.logoLightUrl,
        logoDarkUrl: found.tenant.logoDarkUrl,
        timezone: found.tenant.timezone,
        language: found.tenant.language,
        enabledModules,
      },
    };
  });

  app.post('/api/v1/auth/logout', async (request, reply) => {
    const rawCookie = request.cookies?.[REFRESH_COOKIE_NAME];
    if (rawCookie) {
      const tokenHash = sha256Hex(rawCookie);
      const [existing] = await db
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, tokenHash))
        .limit(1);

      if (existing) {
        await db
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(eq(refreshTokens.familyId, existing.familyId));
      }
    }

    reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return { ok: true };
  });

  app.get('/api/v1/auth/me', { preHandler: [authenticate] }, async (request) => {
    const p = request.principal!;
    const [tenantRow] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, p.tenantId))
      .limit(1);
    const [userRow] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, p.userId), eq(users.tenantId, p.tenantId)))
      .limit(1);

    return {
      user: {
        id: p.userId,
        username: p.username,
        email: userRow?.email ?? '',
        fullName: userRow?.fullName ?? p.username,
        roleName: p.roleName,
        isSuperAdmin: p.isSuperAdmin,
        permissions: p.permissions,
      },
      tenant: tenantRow
        ? {
            id: tenantRow.id,
            slug: tenantRow.slug,
            name: tenantRow.name,
            commercialName: tenantRow.commercialName,
            primaryColor: tenantRow.primaryColor,
            accentColor: tenantRow.accentColor,
            logoLightUrl: tenantRow.logoLightUrl,
            logoDarkUrl: tenantRow.logoDarkUrl,
            timezone: tenantRow.timezone,
            language: tenantRow.language,
            enabledModules: p.enabledModules,
          }
        : null,
    };
  });
}
