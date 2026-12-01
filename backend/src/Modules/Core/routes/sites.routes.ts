import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { assets, sites } from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { PERMISSIONS } from '../../../BuildingBlocks/SharedKernel/types.js';
import { domainEvents } from '../../../BuildingBlocks/SharedKernel/events.js';
import { recordAudit } from '../services/auditService.js';

const siteInputSchema = z.object({
  code: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_-]+$/i, 'Solo letras, números, guiones y guion bajo'),
  name: z.string().min(2).max(160),
  locality: z.string().max(120).nullable().optional(),
  address: z.string().max(255).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  siteType: z.enum(['datacenter', 'node', 'tower', 'pop', 'branch', 'cabinet']).default('node'),
  notes: z.string().max(1000).nullable().optional(),
});

export async function registerSitesRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  app.get(
    '/api/v1/sites',
    { preHandler: [requirePermission(PERMISSIONS.SITES_READ)] },
    async (request) => {
      const tenantId = request.principal!.tenantId;
      const [siteList, assetList] = await Promise.all([
        db
          .select()
          .from(sites)
          .where(eq(sites.tenantId, tenantId))
          .orderBy(asc(sites.name)),
        db.select().from(assets).where(eq(assets.tenantId, tenantId)),
      ]);

      return siteList.map((site) => {
        const siteAssets = assetList.filter((a) => a.siteId === site.id);
        return {
          ...site,
          assetCount: siteAssets.length,
          onlineCount: siteAssets.filter((a) => a.operationalStatus === 'online').length,
          offlineCount: siteAssets.filter((a) => a.operationalStatus === 'offline').length,
        };
      });
    },
  );

  app.get(
    '/api/v1/sites/:id',
    { preHandler: [requirePermission(PERMISSIONS.SITES_READ)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const tenantId = request.principal!.tenantId;
      const [site] = await db
        .select()
        .from(sites)
        .where(and(eq(sites.id, id), eq(sites.tenantId, tenantId)))
        .limit(1);

      if (!site) {
        return reply.code(404).send({ error: 'Sitio / Nodo no encontrado' });
      }

      const siteAssets = await db
        .select()
        .from(assets)
        .where(and(eq(assets.siteId, site.id), eq(assets.tenantId, tenantId)))
        .orderBy(asc(assets.name));

      return { ...site, assets: siteAssets };
    },
  );

  app.post(
    '/api/v1/sites',
    { preHandler: [requirePermission(PERMISSIONS.SITES_WRITE)] },
    async (request, reply) => {
      const parsed = siteInputSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Datos de sitio inválidos',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const p = request.principal!;
      const data = parsed.data;

      try {
        const [created] = await db
          .insert(sites)
          .values({
            tenantId: p.tenantId,
            code: data.code.toUpperCase(),
            name: data.name,
            locality: data.locality ?? null,
            address: data.address ?? null,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            siteType: data.siteType,
            notes: data.notes ?? null,
          })
          .returning();

        await recordAudit(db, {
          tenantId: p.tenantId,
          userId: p.userId,
          username: p.username,
          module: 'core',
          action: 'site.create',
          entityId: created.id,
          newState: created,
          request,
        });

        domainEvents.emit('topology.changed', {
          tenantId: p.tenantId,
          action: 'site',
          entityId: created.id,
        });

        return reply.code(201).send(created);
      } catch {
        return reply.code(409).send({
          error: `Ya existe un sitio con el código '${data.code.toUpperCase()}' en este Tenant`,
        });
      }
    },
  );

  app.put(
    '/api/v1/sites/:id',
    { preHandler: [requirePermission(PERMISSIONS.SITES_WRITE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = siteInputSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Datos de sitio inválidos',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const p = request.principal!;
      const [existing] = await db
        .select()
        .from(sites)
        .where(and(eq(sites.id, id), eq(sites.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Sitio / Nodo no encontrado' });
      }

      const [updated] = await db
        .update(sites)
        .set({
          code: parsed.data.code.toUpperCase(),
          name: parsed.data.name,
          locality: parsed.data.locality ?? null,
          address: parsed.data.address ?? null,
          latitude: parsed.data.latitude ?? null,
          longitude: parsed.data.longitude ?? null,
          siteType: parsed.data.siteType,
          notes: parsed.data.notes ?? null,
          updatedAt: new Date(),
        })
        .where(and(eq(sites.id, id), eq(sites.tenantId, p.tenantId)))
        .returning();

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'site.update',
        entityId: id,
        previousState: existing,
        newState: updated,
        request,
      });

      return updated;
    },
  );

  app.delete(
    '/api/v1/sites/:id',
    { preHandler: [requirePermission(PERMISSIONS.SITES_WRITE)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const p = request.principal!;
      const [existing] = await db
        .select()
        .from(sites)
        .where(and(eq(sites.id, id), eq(sites.tenantId, p.tenantId)))
        .limit(1);

      if (!existing) {
        return reply.code(404).send({ error: 'Sitio / Nodo no encontrado' });
      }

      await db.delete(sites).where(and(eq(sites.id, id), eq(sites.tenantId, p.tenantId)));

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'site.delete',
        entityId: id,
        previousState: existing,
        request,
      });

      return { ok: true };
    },
  );
}
