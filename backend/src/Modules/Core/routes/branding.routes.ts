import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import { tenants } from '../../../BuildingBlocks/Persistence/schema.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { PERMISSIONS } from '../../../BuildingBlocks/SharedKernel/types.js';
import { recordAudit } from '../services/auditService.js';

const brandingUpdateSchema = z.object({
  commercialName: z.string().min(2).max(160),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logoLightUrl: z.string().url().max(500).nullable().optional(),
  logoDarkUrl: z.string().url().max(500).nullable().optional(),
  customDomain: z.string().max(255).nullable().optional(),
  timezone: z.string().min(2).max(80),
  language: z.enum(['es', 'en', 'pt']),
});

export async function registerBrandingRoutes(
  app: FastifyInstance,
  db: RadarDb,
  jwtSecret: string,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, jwtSecret);

  app.get('/api/v1/public/branding', async (request) => {
    const query = request.query as { slug?: string };
    const rows = query.slug
      ? await db.select().from(tenants).where(eq(tenants.slug, query.slug)).limit(1)
      : await db.select().from(tenants).where(eq(tenants.isActive, true)).limit(1);

    const t = rows[0];
    if (!t) {
      return {
        initialized: false,
        commercialName: 'RADAR',
        primaryColor: '#06b6d4',
        accentColor: '#6366f1',
        logoLightUrl: null,
        logoDarkUrl: null,
        language: 'es',
      };
    }

    return {
      initialized: true,
      slug: t.slug,
      commercialName: t.commercialName,
      primaryColor: t.primaryColor,
      accentColor: t.accentColor,
      logoLightUrl: t.logoLightUrl,
      logoDarkUrl: t.logoDarkUrl,
      language: t.language,
    };
  });

  app.put(
    '/api/v1/tenant/branding',
    { preHandler: [requirePermission(PERMISSIONS.ADMIN_BRANDING_WRITE)] },
    async (request, reply) => {
      const parsed = brandingUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Datos de marca blanca inválidos',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const p = request.principal!;
      const [previous] = await db
        .select()
        .from(tenants)
        .where(eq(tenants.id, p.tenantId))
        .limit(1);

      const [updated] = await db
        .update(tenants)
        .set({
          commercialName: parsed.data.commercialName,
          primaryColor: parsed.data.primaryColor,
          accentColor: parsed.data.accentColor,
          logoLightUrl: parsed.data.logoLightUrl ?? null,
          logoDarkUrl: parsed.data.logoDarkUrl ?? null,
          customDomain: parsed.data.customDomain ?? null,
          timezone: parsed.data.timezone,
          language: parsed.data.language,
          updatedAt: new Date(),
        })
        .where(eq(tenants.id, p.tenantId))
        .returning();

      await recordAudit(db, {
        tenantId: p.tenantId,
        userId: p.userId,
        username: p.username,
        module: 'core',
        action: 'branding.update',
        entityId: p.tenantId,
        previousState: previous
          ? {
              commercialName: previous.commercialName,
              primaryColor: previous.primaryColor,
              accentColor: previous.accentColor,
              language: previous.language,
            }
          : null,
        newState: parsed.data,
        request,
      });

      return updated;
    },
  );
}
