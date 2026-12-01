import type { FastifyReply, FastifyRequest } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { verifyAccessToken } from './jwt.js';
import type { RadarDb } from '../Persistence/db.js';
import { tenantLicenses, users, roles } from '../Persistence/schema.js';
import type { ModuleCode, PermissionCode } from '../SharedKernel/types.js';

export function createAuthGuards(db: RadarDb, jwtSecret: string) {
  async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      reply.code(401).send({ error: 'Token de acceso requerido' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    try {
      const claims = await verifyAccessToken(token, jwtSecret);
      const userRows = await db
        .select({
          id: users.id,
          tenantId: users.tenantId,
          username: users.username,
          roleId: users.roleId,
          isSuperAdmin: users.isSuperAdmin,
          isActive: users.isActive,
          roleName: roles.name,
          permissions: roles.permissions,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .where(and(eq(users.id, claims.sub), eq(users.tenantId, claims.tenantId)))
        .limit(1);

      const user = userRows[0];
      if (!user || !user.isActive) {
        reply.code(401).send({ error: 'Sesión inválida o usuario deshabilitado' });
        return;
      }

      const licenseRows = await db
        .select({
          moduleCode: tenantLicenses.moduleCode,
          isEnabled: tenantLicenses.isEnabled,
          expiresAt: tenantLicenses.expiresAt,
        })
        .from(tenantLicenses)
        .where(eq(tenantLicenses.tenantId, user.tenantId));

      const now = Date.now();
      const enabledModules = new Set<ModuleCode>(['core']);
      for (const lic of licenseRows) {
        if (lic.isEnabled && (!lic.expiresAt || lic.expiresAt.getTime() > now)) {
          enabledModules.add(lic.moduleCode as ModuleCode);
        }
      }

      request.principal = {
        userId: user.id,
        tenantId: user.tenantId,
        username: user.username,
        roleId: user.roleId,
        roleName: user.roleName,
        isSuperAdmin: user.isSuperAdmin,
        permissions: Array.isArray(user.permissions) ? user.permissions : [],
        enabledModules: Array.from(enabledModules),
      };
    } catch {
      reply.code(401).send({ error: 'Token expirado o inválido' });
    }
  }

  function requirePermission(
    permission: PermissionCode,
    requiredModule: ModuleCode = 'core',
  ) {
    return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      if (!request.principal) {
        await authenticate(request, reply);
        if (reply.sent) return;
      }
      const principal = request.principal!;

      if (requiredModule !== 'core' && !principal.enabledModules.includes(requiredModule)) {
        reply.code(403).send({
          error: `El módulo '${requiredModule}' no está habilitado en la licencia del Tenant`,
          code: 'MODULE_NOT_LICENSED',
        });
        return;
      }

      if (!principal.isSuperAdmin && !principal.permissions.includes(permission)) {
        reply.code(403).send({
          error: `Permiso insuficiente: se requiere '${permission}'`,
          code: 'FORBIDDEN_PERMISSION',
        });
        return;
      }
    };
  }

  return { authenticate, requirePermission };
}
