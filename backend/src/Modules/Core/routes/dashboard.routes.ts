import type { FastifyInstance } from 'fastify';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import {
  alerts,
  assetLinks,
  assets,
  sites,
} from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { PERMISSIONS } from '../../../BuildingBlocks/SharedKernel/types.js';

export async function registerDashboardRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  app.get(
    '/api/v1/dashboard/summary',
    { preHandler: [requirePermission(PERMISSIONS.DASHBOARD_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;

      const [tenantSites, tenantAssets, tenantLinks, activeAlerts] = await Promise.all([
        db.select().from(sites).where(eq(sites.tenantId, tenantId)),
        db.select().from(assets).where(eq(assets.tenantId, tenantId)),
        db.select().from(assetLinks).where(eq(assetLinks.tenantId, tenantId)),
        db
          .select()
          .from(alerts)
          .where(
            and(
              eq(alerts.tenantId, tenantId),
              inArray(alerts.status, ['open', 'acknowledged']),
              isNull(alerts.rootCauseAlertId),
            ),
          )
          .orderBy(desc(alerts.createdAt))
          .limit(12),
      ]);

      const statusCounts = {
        online: 0,
        degraded: 0,
        offline: 0,
        maintenance: 0,
        unknown: 0,
      };
      const byType: Record<string, { total: number; online: number; offline: number }> = {};

      for (const a of tenantAssets) {
        const st = a.operationalStatus as keyof typeof statusCounts;
        if (st in statusCounts) statusCounts[st] += 1;
        else statusCounts.unknown += 1;

        const bucket = byType[a.assetType] ?? { total: 0, online: 0, offline: 0 };
        bucket.total += 1;
        if (a.operationalStatus === 'online') bucket.online += 1;
        if (a.operationalStatus === 'offline') bucket.offline += 1;
        byType[a.assetType] = bucket;
      }

      const siteSummaries = tenantSites.map((s) => {
        const siteAssets = tenantAssets.filter((a) => a.siteId === s.id);
        const offline = siteAssets.filter((a) => a.operationalStatus === 'offline').length;
        const degraded = siteAssets.filter((a) => a.operationalStatus === 'degraded').length;
        const health =
          offline > 0 ? 'critical' : degraded > 0 ? 'degraded' : 'healthy';
        return {
          id: s.id,
          code: s.code,
          name: s.name,
          locality: s.locality,
          siteType: s.siteType,
          totalAssets: siteAssets.length,
          offlineAssets: offline,
          degradedAssets: degraded,
          health,
        };
      });

      const availabilityPct =
        tenantAssets.length > 0
          ? Number(((statusCounts.online / tenantAssets.length) * 100).toFixed(1))
          : 100;

      return {
        kpis: {
          totalSites: tenantSites.length,
          totalAssets: tenantAssets.length,
          totalLinks: tenantLinks.length,
          availabilityPct,
          openRootAlerts: activeAlerts.length,
          criticalAlerts: activeAlerts.filter((a) => a.severity === 'critical').length,
          statusCounts,
        },
        assetsByType: Object.entries(byType).map(([assetType, stats]) => ({
          assetType,
          ...stats,
        })),
        siteSummaries,
        rootAlerts: activeAlerts,
      };
    },
  );
}
