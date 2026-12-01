import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { alerts, assetLinks, assets } from '../../../BuildingBlocks/Persistence/schema.js';
import { domainEvents } from '../../../BuildingBlocks/SharedKernel/events.js';
import type { OperationalStatus } from '../../../BuildingBlocks/SharedKernel/types.js';

export interface GraphLink {
  sourceAssetId: string;
  targetAssetId: string;
  linkType: string;
}

/**
 * Recorre el grafo de AssetLinks desde un activo raíz hacia todos sus dependientes.
 * Semántica del grafo en RADAR:
 * - sourceAssetId -> targetAssetId indica que `sourceAssetId` provee soporte/energía/conectividad a `targetAssetId`.
 *   Ejemplo: UPS (source) --[PoweredBy]--> Switch (target) --[ConnectedTo]--> AP WiFi (target).
 * Protección contra ciclos incluida mediante Set de visitados.
 */
export function findDownstreamAssets(
  rootAssetId: string,
  links: GraphLink[],
): string[] {
  const adjacency = new Map<string, string[]>();
  for (const link of links) {
    const list = adjacency.get(link.sourceAssetId) ?? [];
    list.push(link.targetAssetId);
    adjacency.set(link.sourceAssetId, list);
  }

  const visited = new Set<string>([rootAssetId]);
  const queue: string[] = [rootAssetId];
  const downstream: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adjacency.get(current) ?? [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        downstream.push(next);
        queue.push(next);
      }
    }
  }

  return downstream;
}

/**
 * Busca si existe algún ancestro (padre/proveedor) aguas arriba que ya esté offline.
 */
export function findUpstreamRootAsset(
  assetId: string,
  links: GraphLink[],
  offlineAssetIds: Set<string>,
): string | null {
  const reverseAdj = new Map<string, string[]>();
  for (const link of links) {
    const list = reverseAdj.get(link.targetAssetId) ?? [];
    list.push(link.sourceAssetId);
    reverseAdj.set(link.targetAssetId, list);
  }

  const visited = new Set<string>([assetId]);
  const queue: string[] = [assetId];
  let highestOfflineAncestor: string | null = null;

  while (queue.length > 0) {
    const current = queue.shift()!;
    const parents = reverseAdj.get(current) ?? [];
    for (const parent of parents) {
      if (!visited.has(parent)) {
        visited.add(parent);
        if (offlineAssetIds.has(parent)) {
          highestOfflineAncestor = parent;
        }
        queue.push(parent);
      }
    }
  }

  return highestOfflineAncestor;
}

export interface RcaEvaluationResult {
  rootAlertId: string | null;
  impactedAssetIds: string[];
  resolvedAlertIds: string[];
}

export async function evaluateAssetStatusChange(
  db: RadarDb,
  tenantId: string,
  assetId: string,
  newStatus: OperationalStatus,
): Promise<RcaEvaluationResult> {
  const [targetAsset] = await db
    .select()
    .from(assets)
    .where(and(eq(assets.id, assetId), eq(assets.tenantId, tenantId)))
    .limit(1);

  if (!targetAsset) {
    return { rootAlertId: null, impactedAssetIds: [], resolvedAlertIds: [] };
  }

  const allLinks = await db
    .select({
      sourceAssetId: assetLinks.sourceAssetId,
      targetAssetId: assetLinks.targetAssetId,
      linkType: assetLinks.linkType,
    })
    .from(assetLinks)
    .where(eq(assetLinks.tenantId, tenantId));

  // Caso 1: El activo se recuperó (online) -> resolver alertas abiertas asociadas
  if (newStatus === 'online') {
    const openAlerts = await db
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.tenantId, tenantId),
          eq(alerts.assetId, assetId),
          inArray(alerts.status, ['open', 'acknowledged']),
        ),
      );

    const resolvedIds: string[] = [];
    for (const alert of openAlerts) {
      await db
        .update(alerts)
        .set({ status: 'resolved', resolvedAt: new Date() })
        .where(and(eq(alerts.id, alert.id), eq(alerts.tenantId, tenantId)));
      resolvedIds.push(alert.id);
      domainEvents.emit('alert.updated', {
        tenantId,
        alertId: alert.id,
        status: 'resolved',
      });

      // También resolver alertas hijas correlacionadas si corresponde
      const childAlerts = await db
        .select()
        .from(alerts)
        .where(
          and(
            eq(alerts.tenantId, tenantId),
            eq(alerts.rootCauseAlertId, alert.id),
            inArray(alerts.status, ['open', 'acknowledged']),
          ),
        );

      for (const child of childAlerts) {
        await db
          .update(alerts)
          .set({ status: 'resolved', resolvedAt: new Date() })
          .where(and(eq(alerts.id, child.id), eq(alerts.tenantId, tenantId)));
        resolvedIds.push(child.id);
        domainEvents.emit('alert.updated', {
          tenantId,
          alertId: child.id,
          status: 'resolved',
        });
      }
    }

    return { rootAlertId: null, impactedAssetIds: [], resolvedAlertIds: resolvedIds };
  }

  // Caso 2: Caída (offline) o degradación (degraded) -> correlación RCA en AssetLinks
  if (newStatus !== 'offline' && newStatus !== 'degraded') {
    return { rootAlertId: null, impactedAssetIds: [], resolvedAlertIds: [] };
  }

  const allTenantAssets = await db
    .select()
    .from(assets)
    .where(eq(assets.tenantId, tenantId));

  const offlineSet = new Set(
    allTenantAssets
      .filter((a) => a.operationalStatus === 'offline' || a.id === assetId)
      .map((a) => a.id),
  );

  // Verificar si ya existe un ancestro offline con una alerta raíz abierta
  const upstreamRootId = findUpstreamRootAsset(assetId, allLinks, offlineSet);
  if (upstreamRootId) {
    const [existingRootAlert] = await db
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.tenantId, tenantId),
          eq(alerts.assetId, upstreamRootId),
          isNull(alerts.rootCauseAlertId),
          inArray(alerts.status, ['open', 'acknowledged']),
        ),
      )
      .limit(1);

    if (existingRootAlert) {
      const [childAlert] = await db
        .insert(alerts)
        .values({
          tenantId,
          siteId: targetAsset.siteId,
          assetId: targetAsset.id,
          rootCauseAlertId: existingRootAlert.id,
          severity: newStatus === 'offline' ? 'warning' : 'info',
          status: 'open',
          title: `Impacto dependiente: ${targetAsset.name}`,
          message: `Activo ${targetAsset.name} (${targetAsset.assetType}) afectado por falla en causa raíz previa.`,
          affectedCount: 0,
        })
        .returning();

      const updatedCount = existingRootAlert.affectedCount + 1;
      await db
        .update(alerts)
        .set({ affectedCount: updatedCount })
        .where(eq(alerts.id, existingRootAlert.id));

      domainEvents.emit('alert.updated', {
        tenantId,
        alertId: existingRootAlert.id,
        status: existingRootAlert.status,
        affectedCount: updatedCount,
      });

      return {
        rootAlertId: existingRootAlert.id,
        impactedAssetIds: [childAlert.assetId ?? assetId],
        resolvedAlertIds: [],
      };
    }
  }

  // Este activo es Causa Raíz: detectar todos los dependientes aguas abajo
  const downstreamIds = findDownstreamAssets(assetId, allLinks);
  const downstreamAssets = allTenantAssets.filter((a) => downstreamIds.includes(a.id));

  const byTypeCount = new Map<string, number>();
  for (const child of downstreamAssets) {
    byTypeCount.set(child.assetType, (byTypeCount.get(child.assetType) ?? 0) + 1);
  }
  const breakdown = Array.from(byTypeCount.entries())
    .map(([type, count]) => `${count} ${type}`)
    .join(', ');

  const severity = newStatus === 'offline' ? 'critical' : 'warning';
  const actionVerb = newStatus === 'offline' ? 'Caída detectada' : 'Degradación detectada';
  const title =
    downstreamAssets.length > 0
      ? `Causa raíz: ${actionVerb} en ${targetAsset.name} (${downstreamAssets.length} dependientes)`
      : `${actionVerb} en ${targetAsset.name}`;

  const message =
    downstreamAssets.length > 0
      ? `${actionVerb} en ${targetAsset.name} (${targetAsset.assetType}${targetAsset.hostOrIp ? ` · ${targetAsset.hostOrIp}` : ''}) — afecta potencialmente a ${downstreamAssets.length} activos dependientes: ${breakdown}.`
      : `${actionVerb} en ${targetAsset.name} (${targetAsset.assetType}${targetAsset.hostOrIp ? ` · ${targetAsset.hostOrIp}` : ''}). Sin activos dependientes vinculados.`;

  const [rootAlert] = await db
    .insert(alerts)
    .values({
      tenantId,
      siteId: targetAsset.siteId,
      assetId: targetAsset.id,
      rootCauseAlertId: null,
      severity,
      status: 'open',
      title,
      message,
      affectedCount: downstreamAssets.length,
    })
    .returning();

  // Si había alertas abiertas previas en hijos sin causa raíz, las re-parentamos bajo esta causa raíz
  if (downstreamIds.length > 0) {
    await db
      .update(alerts)
      .set({ rootCauseAlertId: rootAlert.id })
      .where(
        and(
          eq(alerts.tenantId, tenantId),
          inArray(alerts.assetId, downstreamIds),
          isNull(alerts.rootCauseAlertId),
          inArray(alerts.status, ['open', 'acknowledged']),
        ),
      );
  }

  domainEvents.emit('alert.created', {
    tenantId,
    alertId: rootAlert.id,
    severity: rootAlert.severity,
    title: rootAlert.title,
    message: rootAlert.message,
    assetId: rootAlert.assetId,
    siteId: rootAlert.siteId,
    rootCauseAlertId: null,
    affectedCount: rootAlert.affectedCount,
    createdAt: rootAlert.createdAt.toISOString(),
  });

  return {
    rootAlertId: rootAlert.id,
    impactedAssetIds: downstreamIds,
    resolvedAlertIds: [],
  };
}
