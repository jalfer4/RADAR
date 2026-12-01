import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { RadarDb } from '../../../BuildingBlocks/Persistence/db.js';
import type { RadarConfig } from '../../../BuildingBlocks/SharedKernel/config.js';
import { createAuthGuards } from '../../../BuildingBlocks/Security/rbac.js';
import { PERMISSIONS, type ModuleCode } from '../../../BuildingBlocks/SharedKernel/types.js';

interface ManualMeta {
  id: string;
  file: string;
  title: string;
  moduleCode: ModuleCode;
  order: number;
}

const MANUAL_INDEX: ManualMeta[] = [
  {
    id: 'primeros-pasos',
    file: '01-primeros-pasos-y-acceso.md',
    title: '01 · Primeros Pasos, Acceso e Instalación',
    moduleCode: 'core',
    order: 1,
  },
  {
    id: 'dashboard-y-alertas',
    file: '02-dashboard-y-alertas.md',
    title: '02 · Dashboard, Buscador Global, Topología y Alertas',
    moduleCode: 'core',
    order: 2,
  },
  {
    id: 'wifi-y-meraki',
    file: '03-wifi-y-cisco-meraki.md',
    title: '03 · WiFi, Antenas y Cisco Meraki',
    moduleCode: 'wifi',
    order: 3,
  },
  {
    id: 'ftth-y-olts',
    file: '04-ftth-y-auditoria-discrepancias.md',
    title: '04 · FTTH, OLTs y Auditoría de Discrepancias',
    moduleCode: 'ftth',
    order: 4,
  },
  {
    id: 'switches',
    file: '05-switches-y-topologia.md',
    title: '05 · Switches, Interfaces y Topología',
    moduleCode: 'switching',
    order: 5,
  },
  {
    id: 'radios',
    file: '06-radios-y-radioenlaces.md',
    title: '06 · Radios y Radioenlaces (PtP / PtMP)',
    moduleCode: 'radios',
    order: 6,
  },
  {
    id: 'administracion',
    file: '11-administracion-y-api.md',
    title: '11 · Administración, Marca Blanca, Roles y Licencias',
    moduleCode: 'core',
    order: 11,
  },
];

export async function registerHelpRoutes(
  app: FastifyInstance,
  db: RadarDb,
  config: RadarConfig,
): Promise<void> {
  const { requirePermission } = createAuthGuards(db, config.jwtSecret);

  app.get(
    '/api/v1/help/manuals',
    { preHandler: [requirePermission(PERMISSIONS.HELP_READ)] },
    async (request) => {
      const enabled = new Set(request.principal!.enabledModules);
      return MANUAL_INDEX.filter((m) => enabled.has(m.moduleCode)).map((m) => {
        const fullPath = path.join(config.userManualsDir, m.file);
        const available = fs.existsSync(fullPath);
        return {
          ...m,
          available,
        };
      });
    },
  );

  app.get(
    '/api/v1/help/manuals/:id',
    { preHandler: [requirePermission(PERMISSIONS.HELP_READ)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const enabled = new Set(request.principal!.enabledModules);
      const entry = MANUAL_INDEX.find((m) => m.id === id);

      if (!entry || !enabled.has(entry.moduleCode)) {
        return reply.code(404).send({
          error: 'Manual no disponible para los módulos licenciados de este Tenant',
        });
      }

      const fullPath = path.join(config.userManualsDir, entry.file);
      if (!fs.existsSync(fullPath)) {
        return {
          ...entry,
          content: `# ${entry.title}\n\nEste capítulo se completará cuando se habilite la etapa correspondiente del módulo \`${entry.moduleCode}\`.`,
        };
      }

      const content = fs.readFileSync(fullPath, 'utf8');
      return {
        ...entry,
        content,
      };
    },
  );
}
