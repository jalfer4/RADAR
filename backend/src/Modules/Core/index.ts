import type { FastifyInstance } from 'fastify';
import type { RadarDb } from '../../BuildingBlocks/Persistence/db.js';
import type { RadarConfig } from '../../BuildingBlocks/SharedKernel/config.js';
import { registerSetupRoutes } from './routes/setup.routes.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerBrandingRoutes } from './routes/branding.routes.js';
import { registerDashboardRoutes } from './routes/dashboard.routes.js';
import { registerSitesRoutes } from './routes/sites.routes.js';
import { registerAssetsRoutes } from './routes/assets.routes.js';
import { registerAlertsRoutes } from './routes/alerts.routes.js';
import { registerSearchRoutes } from './routes/search.routes.js';
import { registerAdminRoutes } from './routes/admin.routes.js';
import { registerHelpRoutes } from './routes/help.routes.js';

export async function registerCoreModule(
  app: FastifyInstance,
  db: RadarDb,
  config: RadarConfig,
): Promise<void> {
  await registerSetupRoutes(app, db);
  await registerAuthRoutes(app, db, config);
  await registerBrandingRoutes(app, db, config.jwtSecret);
  await registerDashboardRoutes(app, db, config.jwtSecret);
  await registerSitesRoutes(app, db, config.jwtSecret);
  await registerAssetsRoutes(app, db, config.jwtSecret);
  await registerAlertsRoutes(app, db, config.jwtSecret);
  await registerSearchRoutes(app, db, config.jwtSecret);
  await registerAdminRoutes(app, db, config.jwtSecret);
  await registerHelpRoutes(app, db, config);
}
