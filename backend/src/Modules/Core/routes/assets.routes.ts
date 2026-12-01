import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { assetLinks, assets, sites } from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import {
  ASSET_TYPES,
  LINK_TYPES,
  OPERATIONAL_STATUSES,
  PERMISSIONS,
} from '../../../BuildingBlocks/SharedKernel/types.js';
import { domainEvents } from '../../../BuildingBlocks/SharedKernel/events.js';
import { evaluateAssetStatusChange } from '../services/rcaEngine.js';
import { recordAudit } from '../services/auditService.js';

const createAssetSchema = z.object({
  siteId: z.string().uuid(),
  assetType: z.enum(ASSET_TYPES),
  name: z.string().min(2).max(160),
  hostOrIp: z.string().max(160).nullable().optional(),
  vendor: z.string().max(80).nullable().optional(),
  model: z.string().max(120).nullable().optional(),
  serialNumber: z.string().max(120).nullable().optional(),
  operationalStatus: z.enum(OPERATIONAL_STATUSES).default('online'),
  tags: z.array(z.string().max(40)).default([]),
});

const updateStatusSchema = z.object({
  operationalStatus: z.enum(OPERATIONAL_STATUSES),
});

const createLinkSchema = z.object({
  sourceAssetId: z.string().uuid(),
  targetAssetId: z.string().uuid(),
  linkType: z.enum(LINK_TYPES),
  sourcePort: z.string().max(80).nullable().optional(),
  targetPort: z.string().max(80).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  isAutoDiscovered: z.boolean().default(false),
});

export async function registerAssetsRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  app.get(
    '/api/v1/assets',
    { preHandler: [requirePermission(PERMISSIONS.ASSETS_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const query = request.query as { siteId?: string; assetType?: string; status?: string };

      const [allAssets, allSites] = await Promise.all([
        db
          .select()
          .from(assets)
          .where(eq(assets.tenantId, tenantId))
          .orderBy(asc(assets.name)),
        db.select().from(sites).where(eq(sites.tenantId, tenantId)),
      ]);

      const siteMap = new Map(allSites.map((s) => [s.id, s]));

      return allAssets
        .filter((a) => {
          if (query.siteId && a.siteId !== query.siteId) return false;
          if (query.assetType && a.assetType !== query.assetType) return false;
          if (query.status && a.operationalStatus !== query.status) return false;
          return true;
        })
        .map((a) => ({
          ...a,
          siteName: siteMap.get(a.siteId)?.name ?? 'Sin sitio',
          siteCode: siteMap.get(a.siteId)?.code ?? '',
        }));
    },
  );

  app.post(
    '/api/v1/assets',
    { preHandler: [requirePermission(PERMISSIONS.ASSETS_WRITE)] },
    async (request, reply) => {
      const parsed = createAssetSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Datos de activo inválidos',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const p = request.principal!;
      const data = parsed.data;

      const [site] = await db
        .select()
        .from(sites)
        .where(and(eq(sites.id, data.siteId), eq(sites.tenantId, p.tenantId)))
        .limit(1);

      if (!site) {
        return reply.code(404).send({ error: 'El Sitio / Nodo indicado no pertenece a este Tenant' });
      }

      const [created] = await db
        .insert(assets)
        .values({
          tenantId: p.tenantId,
          siteId: data.siteId,
          assetType: data.assetType,
          name: data.name,
          hostOrIp: data.hostOrIp ?? null,
          vendor: data.vendor ?? null,
          model: data.model ?? null,
          serialNumber: data.serialNumber ?? null,
          operationalStatus: data.operationalStatus,
          tags: data.tags,
        })
        .returning();

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'asset.create',
        entityId: created.id,
        newState: created,
        request,
      });

      domainEvents.emit('topology.changed', {
        tenantId: p.tenantId,
        action: 'asset',
        entityId: created.id,
      });

      return reply.code(201).send(created);
    },
  );

  app.patch(
    '/api/v1/assets/:id/status',
    { preHandler: [requirePermission(PERMISSIONS.ASSETS_WRITE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = updateStatusSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Estado operativo inválido' });
      }

      const p = request.principal!;
      const [existing] = await db
        .select()
        .from(assets)
        .where(and(eq(assets.id, id), eq(assets.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Activo no encontrado' });
      }

      const nextStatus = parsed.data.operationalStatus;
      const [updated] = await db
        .update(assets)
        .set({
          operationalStatus: nextStatus,
          lastSeenUtc: nextStatus === 'online' ? new Date() : existing.lastSeenUtc,
          updatedAt: new Date(),
        })
        .where(and(eq(assets.id, id), eq(assets.tenantId, p.tenantId)))
        .returning();

      const rca = await evaluateAssetStatusChange(db, p.tenantId, id, nextStatus);

      domainEvents.emit('asset.statusChanged', {
        tenantId: p.tenantId,
        assetId: updated.id,
        siteId: updated.siteId,
        name: updated.name,
        previousStatus: existing.operationalStatus,
        newStatus: nextStatus,
        changedAt: new Date().toISOString(),
      });

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'asset.status_change',
        entityId: updated.id,
        previousState: { operationalStatus: existing.operationalStatus },
        newState: { operationalStatus: nextStatus, rca },
        request,
      });

      return { asset: updated, rca };
    },
  );

  app.delete(
    '/api/v1/assets/:id',
    { preHandler: [requirePermission(PERMISSIONS.ASSETS_WRITE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const p = request.principal!;
      const [existing] = await db
        .select()
        .from(assets)
        .where(and(eq(assets.id, id), eq(assets.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Activo no encontrado' });
      }

      await db.delete(assets).where(and(eq(assets.id, id), eq(assets.tenantId, p.tenantId)));

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'asset.delete',
        entityId: id,
        previousState: existing,
        request,
      });

      return { ok: true };
    },
  );

  // AssetLinks — Grafo universal de relaciones Padre <-> Hijo
  app.get(
    '/api/v1/topology/graph',
    { preHandler: [requirePermission(PERMISSIONS.LINKS_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const [allSites, allAssets, allLinks] = await Promise.all([
        db.select().from(sites).where(eq(sites.tenantId, tenantId)),
        db.select().from(assets).where(eq(assets.tenantId, tenantId)),
        db.select().from(assetLinks).where(eq(assetLinks.tenantId, tenantId)),
      ]);

      const siteMap = new Map(allSites.map((s) => [s.id, s]));

      return {
        sites: allSites,
        nodes: allAssets.map((a) => ({
          ...a,
          siteName: siteMap.get(a.siteId)?.name ?? '',
          siteCode: siteMap.get(a.siteId)?.code ?? '',
        })),
        edges: allLinks,
      };
    },
  );

  app.post(
    '/api/v1/asset-links',
    { preHandler: [requirePermission(PERMISSIONS.LINKS_WRITE)] },
    async (request, reply) => {
      const parsed = createLinkSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Datos de relación inválidos',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const p = request.principal!;
      const data = parsed.data;

      if (data.sourceAssetId === data.targetAssetId) {
        return reply.code(400).send({ error: 'Un activo no puede enlazarse consigo mismo' });
      }

      const [source] = await db
        .select()
        .from(assets)
        .where(and(eq(assets.id, data.sourceAssetId), eq(assets.tenantId, p.tenantId)))
        .limit(1);
      const [target] = await db
        .select()
        .from(assets)
        .where(and(eq(assets.id, data.targetAssetId), eq(assets.tenantId, p.tenantId)))
        .limit(1);

      if (!source || !target) {
        return reply.code(404).send({
          error: 'Ambos activos deben existir dentro del mismo Tenant',
        });
      }

      const [created] = await db
        .insert(assetLinks)
        .values({
          tenantId: p.tenantId,
          sourceAssetId: data.sourceAssetId,
          targetAssetId: data.targetAssetId,
          linkType: data.linkType,
          sourcePort: data.sourcePort ?? null,
          targetPort: data.targetPort ?? null,
          notes: data.notes ?? null,
          isAutoDiscovered: data.isAutoDiscovered,
        })
        .returning();

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'asset_link.create',
        entityId: created.id,
        newState: created,
        request,
      });

      domainEvents.emit('topology.changed', {
        tenantId: p.tenantId,
        action: 'link',
        entityId: created.id,
      });

      return reply.code(201).send(created);
    },
  );

  app.delete(
    '/api/v1/asset-links/:id',
    { preHandler: [requirePermission(PERMISSIONS.LINKS_WRITE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const p = request.principal!;
      const [existing] = await db
        .select()
        .from(assetLinks)
        .where(and(eq(assetLinks.id, id), eq(assetLinks.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Vínculo no encontrado' });
      }

      await db
        .delete(assetLinks)
        .where(and(eq(assetLinks.id, id), eq(assetLinks.tenantId, p.tenantId)));

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'asset_link.delete',
        entityId: id,
        previousState: existing,
        request,
      });

      return { ok: true };
    },
  );
}
