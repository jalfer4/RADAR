import type { ModuleCode } from '../SharedKernel/types.js';

export interface AuthPrincipal {
  userId: string;
  tenantId: string;
  username: string;
  roleId: string;
  roleName: string;
  isSuperAdmin: boolean;
  permissions: string[];
  enabledModules: ModuleCode[];
}

declare module 'fastify' {
  interface FastifyRequest {
    principal?: AuthPrincipal;
  }
}
