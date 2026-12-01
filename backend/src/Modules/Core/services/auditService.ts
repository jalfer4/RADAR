import type { FastifyRequest } from 'fastify';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { auditLogs } from '../../../BuildingBlocks/Persistence/schema.js';

export interface AuditEntryInput {
  tenantId: string;
  userId?: string | null;
  username: string;
  module: string;
  action: string;
  entityId?: string | null;
  previousState?: unknown;
  newState?: unknown;
  result?: 'success' | 'failure' | 'denied';
  request?: FastifyRequest;
}

export async function recordAudit(db: RadarDb, entry: AuditEntryInput): Promise<void> {
  await db.insert(auditLogs).values({
    tenantId: entry.tenantId,
    userId: entry.userId ?? null,
    username: entry.username,
    ipOrigin: entry.request?.ip ?? null,
    userAgent: String(entry.request?.headers['user-agent'] ?? '').slice(0, 255) || null,
    module: entry.module,
    action: entry.action,
    entityId: entry.entityId ?? null,
    previousState: entry.previousState ?? null,
    newState: entry.newState ?? null,
    result: entry.result ?? 'success',
  });
}
