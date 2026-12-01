import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { count } from 'drizzle-orm';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import {
  assetLinks,
  assets,
  roles,
  sites,
  tenantLicenses,
  tenants,
  users,
} from '../../../BuildingBlocks/Persistence/schema.js';
import { hashPassword } from '../../../BuildingBlocks/Security/password.js';
import {
  ALL_PERMISSIONS,
  MODULE_CODES,
  OPERATOR_PERMISSIONS,
  VIEWER_PERMISSIONS,
  type ModuleCode,
} from '../../../BuildingBlocks/SharedKernel/types.js';
import { recordAudit } from '../services/auditService.js';

const setupInitializeSchema = z.object({
  organizationName: z.string().min(2).max(120),
  commercialName: z.string().min(2).max(120),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Solo minúsculas, números y guiones'),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#06b6d4'),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#6366f1'),
  timezone: z.string().min(2).max(80).default('America/Argentina/Buenos_Aires'),
  language: z.enum(['es', 'en', 'pt']).default('es'),
  enabledModules: z.array(z.enum(MODULE_CODES)).default(['core']),
  adminFullName: z.string().min(2).max(120),
  adminUsername: z
    .string()
    .min(3)
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/),
  adminEmail: z.string().email().max(160),
  adminPassword: z.string().min(10).max(128),
  seedSampleTopology: z.boolean().default(false),
});

export async function registerSetupRoutes(app: FastifyInstance, db: RadarDb): Promise<void> {
  app.get('/api/v1/setup/status', async () => {
    const [res] = await db.select({ total: count() }).from(tenants);
    const initialized = Number(res?.total ?? 0) > 0;
    return {
      initialized,
      requiresSetup: !initialized,
    };
  });

  app.post('/api/v1/setup/initialize', async (request, reply) => {
    const [existing] = await db.select({ total: count() }).from(tenants);
    if (Number(existing?.total ?? 0) > 0) {
      return reply.code(409).send({
        error: 'RADAR ya fue inicializado. Iniciá sesión con tu cuenta de administrador.',
      });
    }

    const parsed = setupInitializeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Datos de instalación inválidos',
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const input = parsed.data;

    const [tenant] = await db
      .insert(tenants)
      .values({
        slug: input.slug,
        name: input.organizationName,
        commercialName: input.commercialName,
        primaryColor: input.primaryColor,
        accentColor: input.accentColor,
        timezone: input.timezone,
        language: input.language,
      })
      .returning();

    const enabledSet = new Set<ModuleCode>(['core', ...input.enabledModules]);
    await db.insert(tenantLicenses).values(
      MODULE_CODES.map((code) => ({
        tenantId: tenant.id,
        moduleCode: code,
        isEnabled: enabledSet.has(code),
      })),
    );

    const [adminRole] = await db
      .insert(roles)
      .values([
        {
          tenantId: tenant.id,
          name: 'SuperAdmin',
          description: 'Acceso total de administración y operación',
          isSystem: true,
          permissions: ALL_PERMISSIONS,
        },
        {
          tenantId: tenant.id,
          name: 'Operador NOC',
          description: 'Operación diaria de monitoreo, alertas y topología',
          isSystem: true,
          permissions: OPERATOR_PERMISSIONS,
        },
        {
          tenantId: tenant.id,
          name: 'Solo Lectura',
          description: 'Visualización de estado, nodos, activos y alertas',
          isSystem: true,
          permissions: VIEWER_PERMISSIONS,
        },
      ])
      .returning();

    const passwordHash = await hashPassword(input.adminPassword);
    const [adminUser] = await db
      .insert(users)
      .values({
        tenantId: tenant.id,
        roleId: adminRole.id,
        username: input.adminUsername,
        email: input.adminEmail,
        fullName: input.adminFullName,
        passwordHash,
        isSuperAdmin: true,
        isActive: true,
      })
      .returning();

    if (input.seedSampleTopology) {
      await seedGenericDemoTopology(db, tenant.id);
    }

    await recordAudit(db, {
      tenantId: tenant.id,
      userId: adminUser.id,
      username: adminUser.username,
      module: 'core',
      action: 'setup.initialize',
      entityId: tenant.id,
      newState: {
        slug: tenant.slug,
        commercialName: tenant.commercialName,
        enabledModules: Array.from(enabledSet),
        seedSampleTopology: input.seedSampleTopology,
      },
      request,
    });

    return reply.code(201).send({
      initialized: true,
      tenant: {
        id: tenant.id,
        slug: tenant.slug,
        commercialName: tenant.commercialName,
      },
      adminUsername: adminUser.username,
    });
  });
}

async function seedGenericDemoTopology(db: RadarDb, tenantId: string): Promise<void> {
  const [siteCentral, siteNorth] = await db
    .insert(sites)
    .values([
      {
        tenantId,
        code: 'NODO-CENTRAL',
        name: 'Nodo Central Core',
        locality: 'Ciudad Principal',
        address: 'Data Center Principal',
        latitude: -34.6037,
        longitude: -58.3816,
        siteType: 'datacenter',
        status: 'online',
        notes: 'Sitio de muestra genérico creado desde el asistente inicial.',
      },
      {
        tenantId,
        code: 'NODO-NORTE',
        name: 'Nodo Distribución Norte',
        locality: 'Zona Norte',
        address: 'Torre de Comunicaciones Norte',
        latitude: -34.5612,
        longitude: -58.4562,
        siteType: 'tower',
        status: 'online',
        notes: 'Nodo remoto enlazado por backhaul para demostración de RCA.',
      },
    ])
    .returning();

  const [upsCore, swCore, oltCore, radioA, radioB, swNorth, apNorth, camNorth] = await db
    .insert(assets)
    .values([
      {
        tenantId,
        siteId: siteCentral.id,
        assetType: 'Ups',
        name: 'UPS-CORE-01',
        hostOrIp: '198.51.100.10',
        vendor: 'Generic Power',
        model: 'Online 10kVA',
        operationalStatus: 'online',
        tags: ['energia', 'critico', 'demo'],
      },
      {
        tenantId,
        siteId: siteCentral.id,
        assetType: 'Switch',
        name: 'SW-CORE-01',
        hostOrIp: '198.51.100.11',
        vendor: 'Generic Net',
        model: 'L3 48P SFP+',
        operationalStatus: 'online',
        tags: ['core', 'demo'],
      },
      {
        tenantId,
        siteId: siteCentral.id,
        assetType: 'Olt',
        name: 'OLT-GPON-01',
        hostOrIp: '198.51.100.20',
        vendor: 'Generic FTTH',
        model: 'GPON 16-Port',
        operationalStatus: 'online',
        tags: ['ftth', 'demo'],
      },
      {
        tenantId,
        siteId: siteCentral.id,
        assetType: 'RadioLink',
        name: 'PTP-CENTRAL-NORTE-A',
        hostOrIp: '198.51.100.30',
        vendor: 'Generic Wireless',
        model: 'Backhaul 11GHz',
        operationalStatus: 'online',
        tags: ['backhaul', 'demo'],
      },
      {
        tenantId,
        siteId: siteNorth.id,
        assetType: 'RadioLink',
        name: 'PTP-CENTRAL-NORTE-B',
        hostOrIp: '198.51.100.31',
        vendor: 'Generic Wireless',
        model: 'Backhaul 11GHz',
        operationalStatus: 'online',
        tags: ['backhaul', 'demo'],
      },
      {
        tenantId,
        siteId: siteNorth.id,
        assetType: 'Switch',
        name: 'SW-NORTE-01',
        hostOrIp: '198.51.100.40',
        vendor: 'Generic Net',
        model: 'L2 PoE 24P',
        operationalStatus: 'online',
        tags: ['acceso', 'demo'],
      },
      {
        tenantId,
        siteId: siteNorth.id,
        assetType: 'WifiAp',
        name: 'AP-PLAZA-NORTE-01',
        hostOrIp: '198.51.100.50',
        vendor: 'Generic WiFi',
        model: 'Outdoor WiFi6',
        operationalStatus: 'online',
        tags: ['wifi', 'demo'],
      },
      {
        tenantId,
        siteId: siteNorth.id,
        assetType: 'Camera',
        name: 'CAM-TORRE-NORTE-01',
        hostOrIp: '198.51.100.60',
        vendor: 'Generic ONVIF',
        model: 'PTZ 4MP',
        operationalStatus: 'online',
        tags: ['seguridad', 'demo'],
      },
    ])
    .returning();

  await db.insert(assetLinks).values([
    {
      tenantId,
      sourceAssetId: upsCore.id,
      targetAssetId: swCore.id,
      linkType: 'PoweredBy',
      sourcePort: 'OUT-1',
      targetPort: 'PSU-A',
      notes: 'Alimentación primaria del Switch Core',
    },
    {
      tenantId,
      sourceAssetId: upsCore.id,
      targetAssetId: oltCore.id,
      linkType: 'PoweredBy',
      sourcePort: 'OUT-2',
      targetPort: 'PSU-A',
      notes: 'Alimentación primaria OLT',
    },
    {
      tenantId,
      sourceAssetId: swCore.id,
      targetAssetId: oltCore.id,
      linkType: 'ConnectedTo',
      sourcePort: 'Te1/1/1',
      targetPort: 'Uplink-0/1',
      notes: 'Uplink 10G hacia OLT',
    },
    {
      tenantId,
      sourceAssetId: swCore.id,
      targetAssetId: radioA.id,
      linkType: 'ConnectedTo',
      sourcePort: 'Gi1/0/24',
      targetPort: 'ETH0',
      notes: 'Alimentación de transporte al radioenlace troncal',
    },
    {
      tenantId,
      sourceAssetId: radioA.id,
      targetAssetId: radioB.id,
      linkType: 'UplinkVia',
      sourcePort: 'RF-11GHz',
      targetPort: 'RF-11GHz',
      notes: 'Enlace PtP entre Nodo Central y Nodo Norte',
    },
    {
      tenantId,
      sourceAssetId: radioB.id,
      targetAssetId: swNorth.id,
      linkType: 'UplinkVia',
      sourcePort: 'ETH0',
      targetPort: 'SFP1',
      notes: 'Transporte principal del Nodo Norte',
    },
    {
      tenantId,
      sourceAssetId: swNorth.id,
      targetAssetId: apNorth.id,
      linkType: 'ConnectedTo',
      sourcePort: 'Gi0/5',
      targetPort: 'PoE-In',
      notes: 'AP WiFi alimentado por PoE desde Switch Norte',
    },
    {
      tenantId,
      sourceAssetId: swNorth.id,
      targetAssetId: camNorth.id,
      linkType: 'ConnectedTo',
      sourcePort: 'Gi0/6',
      targetPort: 'PoE-In',
      notes: 'Cámara de seguridad de torre',
    },
  ]);
}
