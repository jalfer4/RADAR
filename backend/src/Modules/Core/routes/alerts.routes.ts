import type { FastifyInstance } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { alerts, assets, sites } from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { PERMISSIONS } from '../../../BuildingBlocks/SharedKernel/types.js';
import { domainEvents } from '../../../BuildingBlocks/SharedKernel/events.js';
import { recordAudit } from '../services/auditService.js';

export async function registerAlertsRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  app.get(
    '/api/v1/alerts',
    { preHandler: [requirePermission(PERMISSIONS.ALERTS_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const query = request.query as { status?: string; includeChildren?: string };

      const [allAlerts, allAssets, allSites] = await Promise.all([
        db
          .select()
          .from(alerts)
          .where(eq(alerts.tenantId, tenantId))
          .orderBy(desc(alerts.createdAt))
          .limit(200),
        db.select().from(assets).where(eq(assets.tenantId, tenantId)),
        db.select().from(sites).where(eq(sites.tenantId, tenantId)),
      ]);

      const assetMap = new Map(allAssets.map((a) => [a.id, a]));
      const siteMap = new Map(allSites.map((s) => [s.id, s]));

      const filtered = allAlerts.filter((a) => {
        if (query.status && query.status !== 'all' && a.status !== query.status) {
          return false;
        }
        if (query.includeChildren !== 'true' && a.rootCauseAlertId !== null) {
          return false;
        }
        return true;
      });

      return filtered.map((a) => {
        const children = allAlerts.filter((c) => c.rootCauseAlertId === a.id);
        return {
          ...a,
          assetName: a.assetId ? (assetMap.get(a.assetId)?.name ?? null) : null,
          assetType: a.assetId ? (assetMap.get(a.assetId)?.assetType ?? null) : null,
          siteName: a.siteId ? (siteMap.get(a.siteId)?.name ?? null) : null,
          correlatedChildren: children.map((c) => ({
            id: c.id,
            title: c.title,
            assetId: c.assetId,
            assetName: c.assetId ? (assetMap.get(c.assetId)?.name ?? null) : null,
            severity: c.severity,
            status: c.status,
          })),
        };
      });
    },
  );

  app.post(
    '/api/v1/alerts/:id/acknowledge',
    { preHandler: [requirePermission(PERMISSIONS.ALERTS_MANAGE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const p = request.principal!;

      const [existing] = await db
        .select()
        .from(alerts)
        .where(and(eq(alerts.id, id), eq(alerts.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Alerta no encontrada' });
      }

      const [updated] = await db
        .update(alerts)
        .set({
          status: 'acknowledged',
          acknowledgedBy: p.username,
          acknowledgedAt: new Date(),
        })
        .where(and(eq(alerts.id, id), eq(alerts.tenantId, p.tenantId)))
        .returning();

      domainEvents.emit('alert.updated', {
        tenantId: p.tenantId,
        alertId: updated.id,
        status: updated.status,
      });

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'alert.acknowledge',
        entityId: id,
        previousState: { status: existing.status },
        newState: { status: 'acknowledged' },
        request,
      });

      return updated;
    },
  );

  app.post(
    '/api/v1/alerts/:id/resolve',
    { preHandler: [requirePermission(PERMISSIONS.ALERTS_MANAGE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const p = request.principal!;

      const [existing] = await db
        .select()
        .from(alerts)
        .where(and(eq(alerts.id, id), eq(alerts.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Alerta no encontrada' });
      }

      const now = new Date();
      const [updated] = await db
        .update(alerts)
        .set({ status: 'resolved', resolvedAt: now })
        .where(and(eq(alerts.id, id), eq(alerts.tenantId, p.tenantId)))
        .returning();

      await db
        .update(alerts)
        .set({ status: 'resolved', resolvedAt: now })
        .where(and(eq(alerts.rootCauseAlertId, id), eq(alerts.tenantId, p.tenantId)));

      domainEvents.emit('alert.updated', {
        tenantId: p.tenantId,
        alertId: updated.id,
        status: 'resolved',
      });

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'alert.resolve',
        entityId: id,
        previousState: { status: existing.status },
        newState: { status: 'resolved' },
        request,
      });

      return updated;
    },
  );
}
