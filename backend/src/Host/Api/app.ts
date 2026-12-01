import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { Server as SocketIOServer } from 'socket.io';
import { loadConfig, type RadarConfig } from '../../BuildingBlocks/SharedKernel/config.js';
import { createDatabase, type DatabaseHandle } from '../../BuildingBlocks/Persistence/db.js';
import { registerCoreModule } from '../../Modules/Core/index.js';
import { attachRealtimeHub } from '../../Modules/Core/services/realtimeHub.js';

export interface RadarAppInstance {
  app: FastifyInstance;
  io: SocketIOServer;
  dbHandle: DatabaseHandle;
  config: RadarConfig;
  close: () => Promise<void>;
}

export async function buildRadarApp(options?: {
  configOverrides?: Partial<RadarConfig>;
  inMemoryDb?: boolean;
}): Promise<RadarAppInstance> {
  const config = loadConfig(options?.configOverrides);
  const dbHandle = await createDatabase(config, Boolean(options?.inMemoryDb));

  const app = Fastify({
    logger: {
      level: config.logLevel,
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          '*.password',
          '*.adminPassword',
          '*.token',
          '*.secret',
          '*.apiKey',
          '*.community',
        ],
        censor: '[REDACTED]',
      },
    },
    trustProxy: true,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (config.corsOrigins.includes(origin)) return cb(null, true);
      return cb(new Error('Origen CORS no autorizado'), false);
    },
    credentials: true,
  });

  await app.register(cookie);

  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'RADAR Platform API',
        description:
          'Real-time Asset Discovery, Alerting & Response — API Modular Multi-Tenant',
        version: '0.2.0-alpha',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/api/docs',
  });

  app.get('/api/v1/health', async () => ({
    status: 'ok',
    service: 'radar-api',
    version: '0.2.0-alpha',
    databaseDriver: dbHandle.driver,
    timestampUtc: new Date().toISOString(),
  }));

  await registerCoreModule(app, dbHandle.db, config);

  const io = attachRealtimeHub(app.server, config.jwtSecret, config.corsOrigins);

  // Servir Frontend compilado (despliegue autónomo único)
  if (fs.existsSync(config.frontendDistDir)) {
    await app.register(fastifyStatic, {
      root: config.frontendDistDir,
      prefix: '/',
      wildcard: false,
    });

    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/') || request.url.startsWith('/socket.io')) {
        return reply.code(404).send({ error: 'Endpoint no encontrado' });
      }
      const indexHtml = path.join(config.frontendDistDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        return reply.type('text/html').send(fs.readFileSync(indexHtml, 'utf8'));
      }
      return reply.code(404).send({ error: 'Frontend no compilado aún' });
    });
  }

  return {
    app,
    io,
    dbHandle,
    config,
    close: async () => {
      await io.close();
      await app.close();
      await dbHandle.close();
    },
  };
}
