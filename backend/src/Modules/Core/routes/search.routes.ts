import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { alerts, assets, sites } from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { PERMISSIONS } from '../../../BuildingBlocks/SharedKernel/types.js';

export async function registerSearchRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  app.get(
    '/api/v1/search',
    { preHandler: [requirePermission(PERMISSIONS.SEARCH_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const rawQuery = String((request.query as { q?: string }).q ?? '').trim().toLowerCase();
      if (!rawQuery) {
        return { sites: [], assets: [], alerts: [] };
      }

      const [allSites, allAssets, allAlerts] = await Promise.all([
        db.select().from(sites).where(eq(sites.tenantId, tenantId)),
        db.select().from(assets).where(eq(assets.tenantId, tenantId)),
        db.select().from(alerts).where(eq(alerts.tenantId, tenantId)),
      ]);

      const matchedSites = allSites
        .filter(
          (s) =>
            s.name.toLowerCase().includes(rawQuery) ||
            s.code.toLowerCase().includes(rawQuery) ||
            (s.locality ?? '').toLowerCase().includes(rawQuery),
        )
        .slice(0, 8);

      const matchedAssets = allAssets
        .filter(
          (a) =>
            a.name.toLowerCase().includes(rawQuery) ||
            (a.hostOrIp ?? '').toLowerCase().includes(rawQuery) ||
            a.assetType.toLowerCase().includes(rawQuery) ||
            (a.vendor ?? '').toLowerCase().includes(rawQuery) ||
            (Array.isArray(a.tags) && a.tags.some((t) => t.toLowerCase().includes(rawQuery))),
        )
        .slice(0, 12);

      const matchedAlerts = allAlerts
        .filter(
          (al) =>
            al.title.toLowerCase().includes(rawQuery) ||
            al.message.toLowerCase().includes(rawQuery),
        )
        .slice(0, 8);

      return {
        sites: matchedSites,
        assets: matchedAssets,
        alerts: matchedAlerts,
      };
    },
  );
}
