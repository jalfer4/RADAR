import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import {
  apiKeys,
  auditLogs,
  roles,
  tenantLicenses,
  users,
} from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { hashPassword } from '../../../BuildingBlocks/Security/password.js';
import { sha256Hex } from '../../../BuildingBlocks/Security/crypto.js';
import {
  ALL_PERMISSIONS,
  MODULE_CATALOG,
  MODULE_CODES,
  PERMISSIONS,
} from '../../../BuildingBlocks/SharedKernel/types.js';
import { recordAudit } from '../services/auditService.js';

const createUserSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-zA-Z0-9._-]+$/),
  email: z.string().email().max(160),
  fullName: z.string().min(2).max(160),
  password: z.string().min(10).max(128),
  roleId: z.string().uuid(),
});

const createRoleSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(255).optional(),
  permissions: z.array(z.string()).default([]),
});

const updateLicensesSchema = z.object({
  modules: z.array(
    z.object({
      moduleCode: z.enum(MODULE_CODES),
      isEnabled: z.boolean(),
      maxAssets: z.number().int().positive().nullable().optional(),
    }),
  ),
});

const createApiKeySchema = z.object({
  name: z.string().min(2).max(120),
  scopes: z.array(z.string()).default(['core.read']),
});

export async function registerAdminRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  // Usuarios
  app.get(
    '/api/v1/admin/users',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_USERS_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const rows = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          fullName: users.fullName,
          roleId: users.roleId,
          roleName: roles.name,
          isSuperAdmin: users.isSuperAdmin,
          isActive: users.isActive,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .where(eq(users.tenantId, tenantId))
        .orderBy(asc(users.username));

      return rows;
    },
  );

  app.post(
    '/api/v1/admin/users',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_USERS_WRITE)] },
    async (request, reply) => {
      const parsed = createUserSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Datos de usuario inválidos',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const p = request.principal!;
      const data = parsed.data;

      const [role] = await db
        .select()
        .from(roles)
        .where(and(eq(roles.id, data.roleId), eq(roles.tenantId, p.tenantId)))
        .limit(1);

      if (!role) {
        return reply.code(404).send({ error: 'Rol no encontrado en este Tenant' });
      }

      const passwordHash = await hashPassword(data.password);
      try {
        const [createdRaw] = await db
          .insert(users)
          .values({
            tenantId: p.tenantId,
            roleId: data.roleId,
            username: data.username,
            email: data.email,
            fullName: data.fullName,
            passwordHash,
            isSuperAdmin: false,
            isActive: true,
          })
          .returning();

        const created = {
          id: createdRaw.id,
          username: createdRaw.username,
          email: createdRaw.email,
          fullName: createdRaw.fullName,
          roleId: createdRaw.roleId,
          isActive: createdRaw.isActive,
          createdAt: createdRaw.createdAt,
        };

        await recordAudit(db, {
          tenantId: p.tenantId,
          userId: p.userId,
          username: p.username,
          module: 'core',
          action: 'admin.user.create',
          entityId: created.id,
          newState: { username: created.username, email: created.email, roleId: created.roleId },
          request,
        });

        return reply.code(201).send(created);
      } catch {
        return reply.code(409).send({ error: 'El nombre de usuario o email ya existe' });
      }
    },
  );

  // Roles y catálogo de permisos
  app.get(
    '/api/v1/admin/roles',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_USERS_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const roleRows = await db
        .select()
        .from(roles)
        .where(eq(roles.tenantId, tenantId))
        .orderBy(asc(roles.name));

      return {
        roles: roleRows,
        availablePermissions: ALL_PERMISSIONS,
      };
    },
  );

  app.post(
    '/api/v1/admin/roles',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_ROLES_WRITE)] },
    async (request, reply) => {
      const parsed = createRoleSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Datos de rol inválidos' });
      }
      const p = request.principal!;
      const [created] = await db
        .insert(roles)
        .values({
          tenantId: p.tenantId,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          permissions: parsed.data.permissions,
          isSystem: false,
        })
        .returning();

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'admin.role.create',
        entityId: created.id,
        newState: created,
        request,
      });

      return reply.code(201).send(created);
    },
  );

  // Licencias / Feature Flags por Tenant
  app.get(
    '/api/v1/admin/licenses',
    { preHandler: [requirePermission(PERMISSIONS.DASHBOARD_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const licenseRows = await db
        .select()
        .from(tenantLicenses)
        .where(eq(tenantLicenses.tenantId, tenantId));

      const map = new Map(licenseRows.map((l) => [l.moduleCode, l]));
      return MODULE_CATALOG.map((mod) => ({
        ...mod,
        isEnabled: mod.alwaysEnabled ? true : Boolean(map.get(mod.code)?.isEnabled),
        maxAssets: map.get(mod.code)?.maxAssets ?? null,
        expiresAt: map.get(mod.code)?.expiresAt ?? null,
      }));
    },
  );

  app.put(
    '/api/v1/admin/licenses',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_LICENSES_WRITE)] },
    async (request, reply) => {
      const parsed = updateLicensesSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Payload de licencias inválido' });
      }
      const p = request.principal!;

      for (const item of parsed.data.modules) {
        const enabled = item.moduleCode === 'core' ? true : item.isEnabled;
        const [existing] = await db
          .select()
          .from(tenantLicenses)
          .where(
            and(
              eq(tenantLicenses.tenantId, p.tenantId),
              eq(tenantLicenses.moduleCode, item.moduleCode),
            ),
          )
          .limit(1);

        if (existing) {
          await db
            .update(tenantLicenses)
            .set({
              isEnabled: enabled,
              maxAssets: item.maxAssets ?? existing.maxAssets,
              updatedAt: new Date(),
            })
            .where(eq(tenantLicenses.id, existing.id));
        } else {
          await db.insert(tenantLicenses).values({
            tenantId: p.tenantId,
            moduleCode: item.moduleCode,
            isEnabled: enabled,
            maxAssets: item.maxAssets ?? null,
          });
        }
      }

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'admin.licenses.update',
        entityId: p.tenantId,
        newState: parsed.data.modules,
        request,
      });

      const updatedRows = await db
        .select()
        .from(tenantLicenses)
        .where(eq(tenantLicenses.tenantId, p.tenantId));
      return {
        enabledModules: Array.from(
          new Set(['core', ...updatedRows.filter((r) => r.isEnabled).map((r) => r.moduleCode)]),
        ),
      };
    },
  );

  // API Keys para integración comercial / Webhooks
  app.get(
    '/api/v1/admin/api-keys',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_APIKEYS_WRITE)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      return db
        .select({
          id: apiKeys.id,
          name: apiKeys.name,
          keyPrefix: apiKeys.keyPrefix,
          scopes: apiKeys.scopes,
          isActive: apiKeys.isActive,
          lastUsedAt: apiKeys.lastUsedAt,
          createdAt: apiKeys.createdAt,
        })
        .from(apiKeys)
        .where(eq(apiKeys.tenantId, tenantId))
        .orderBy(desc(apiKeys.createdAt));
    },
  );

  app.post(
    '/api/v1/admin/api-keys',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_APIKEYS_WRITE)] },
    async (request, reply) => {
      const parsed = createApiKeySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Datos de API Key inválidos' });
      }
      const p = request.principal!;
      const rawKey = `rdr_${randomBytes(24).toString('hex')}`;
      const prefix = rawKey.slice(0, 12);
      const hash = sha256Hex(rawKey);

      const [createdRaw] = await db
        .insert(apiKeys)
        .values({
          tenantId: p.tenantId,
          name: parsed.data.name,
          keyPrefix: prefix,
          keyHash: hash,
          scopes: parsed.data.scopes,
          isActive: true,
        })
        .returning();

      const created = {
        id: createdRaw.id,
        name: createdRaw.name,
        keyPrefix: createdRaw.keyPrefix,
        scopes: createdRaw.scopes,
        createdAt: createdRaw.createdAt,
      };

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'admin.apikey.create',
        entityId: created.id,
        newState: { name: created.name, keyPrefix: created.keyPrefix, scopes: created.scopes },
        request,
      });

      // Solo se muestra la clave completa una única vez al crearla
      return reply.code(201).send({
        ...created,
        plainKeyOnce: rawKey,
      });
    },
  );

  // Auditoría Inmutable (STRICTLY READ-ONLY — sin endpoints de UPDATE ni DELETE)
  app.get(
    '/api/v1/admin/audit-logs',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_AUDIT_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const query = request.query as { module?: string; limit?: string };
      const limit = Math.min(Math.max(Number(query.limit || 100), 1), 500);

      const rows = await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.tenantId, tenantId))
        .orderBy(desc(auditLogs.timestampUtc))
        .limit(limit);

      if (query.module && query.module !== 'all') {
        return rows.filter((r) => r.module === query.module);
      }
      return rows;
    },
  );
}
