import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { Pool } from 'pg';
import * as schema from './schema.js';
import { CORE_SCHEMA_SQL } from './migrate.js';
import type { RadarConfig } from '../SharedKernel/config.js';

export type RadarDb = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

export interface DatabaseHandle {
  db: RadarDb;
  driver: 'postgres' | 'pglite';
  close: () => Promise<void>;
}

export async function createDatabase(config: RadarConfig, inMemory = false): Promise<DatabaseHandle> {
  if (!inMemory && config.databaseUrl && /^postgres(ql)?:\/\//i.test(config.databaseUrl)) {
    const pool = new Pool({
      connectionString: config.databaseUrl,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    await pool.query(CORE_SCHEMA_SQL);
    const db = drizzlePg(pool, { schema });
    return {
      db,
      driver: 'postgres',
      close: async () => {
        await pool.end();
      },
    };
  }

  let client: PGlite;
  if (inMemory) {
    client = new PGlite();
  } else {
    fs.mkdirSync(config.pgliteDataDir, { recursive: true });
    client = new PGlite(config.pgliteDataDir);
  }

  await client.waitReady;
  await client.exec(CORE_SCHEMA_SQL);

  const db = drizzlePglite(client, { schema });
  return {
    db,
    driver: 'pglite',
    close: async () => {
      await client.close();
    },
  };
}
