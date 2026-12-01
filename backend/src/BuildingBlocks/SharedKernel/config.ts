import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '..', '.env') });

export interface RadarConfig {
  nodeEnv: 'development' | 'production' | 'test';
  host: string;
  port: number;
  databaseUrl: string | null;
  pgliteDataDir: string;
  jwtSecret: string;
  masterKey: string;
  corsOrigins: string[];
  cookieSecure: boolean;
  logLevel: string;
  frontendDistDir: string;
  userManualsDir: string;
}

function getOrGenerateRuntimeKey(envName: string, dataDir: string, fileName: string): string {
  const fromEnv = process.env[envName]?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return fromEnv;
  }

  if (process.env.NODE_ENV === 'production') {
    // En producción sin clave en env, generamos y persistimos una clave aleatoria local en el directorio de datos
    // para que las instalaciones autónomas 1-click no tengan secretos hardcodeados en código fuente.
    const keyDir = path.resolve(dataDir, '.keys');
    fs.mkdirSync(keyDir, { recursive: true });
    const keyFile = path.join(keyDir, fileName);
    if (fs.existsSync(keyFile)) {
      return fs.readFileSync(keyFile, 'utf8').trim();
    }
    const generated = randomBytes(32).toString('hex');
    fs.writeFileSync(keyFile, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  }

  // En desarrollo/test, generamos o leemos de ./data/.keys para mantener sesiones entre reinicios
  if (process.env.NODE_ENV === 'test') {
    return randomBytes(32).toString('hex');
  }

  const keyDir = path.resolve(dataDir, '.keys');
  fs.mkdirSync(keyDir, { recursive: true });
  const keyFile = path.join(keyDir, fileName);
  if (fs.existsSync(keyFile)) {
    return fs.readFileSync(keyFile, 'utf8').trim();
  }
  const generated = randomBytes(32).toString('hex');
  fs.writeFileSync(keyFile, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

function resolveExistingPath(candidates: string[]): string {
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export function loadConfig(overrides?: Partial<RadarConfig>): RadarConfig {
  const nodeEnv = (process.env.NODE_ENV as RadarConfig['nodeEnv']) || 'development';
  const pgliteDataDir =
    overrides?.pgliteDataDir ??
    path.resolve(process.cwd(), process.env.PGLITE_DATA_DIR || './data/radar-db');

  const dataRoot = path.dirname(pgliteDataDir);
  const jwtSecret =
    overrides?.jwtSecret ?? getOrGenerateRuntimeKey('JWT_SECRET', dataRoot, 'jwt.key');
  const masterKey =
    overrides?.masterKey ?? getOrGenerateRuntimeKey('RADAR_MASTER_KEY', dataRoot, 'master.key');

  const rawCors = process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3080';
  const corsOrigins = rawCors
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const frontendDistDir =
    overrides?.frontendDistDir ??
    resolveExistingPath([
      path.resolve(process.cwd(), 'public'),
      path.resolve(process.cwd(), 'frontend', 'dist'),
      path.resolve(process.cwd(), '..', 'frontend', 'dist'),
    ]);

  const userManualsDir =
    overrides?.userManualsDir ??
    resolveExistingPath([
      path.resolve(process.cwd(), 'docs', 'manual-usuario'),
      path.resolve(process.cwd(), '..', 'docs', 'manual-usuario'),
    ]);

  const databaseUrl =
    overrides?.databaseUrl !== undefined
      ? overrides.databaseUrl
      : process.env.DATABASE_URL?.trim() || null;

  return {
    nodeEnv,
    host: overrides?.host ?? process.env.HOST ?? '0.0.0.0',
    port: overrides?.port ?? Number(process.env.PORT || 3080),
    databaseUrl,
    pgliteDataDir,
    jwtSecret,
    masterKey,
    corsOrigins: overrides?.corsOrigins ?? corsOrigins,
    cookieSecure:
      overrides?.cookieSecure ??
      (process.env.COOKIE_SECURE
        ? process.env.COOKIE_SECURE === 'true'
        : nodeEnv === 'production'),
    logLevel: overrides?.logLevel ?? process.env.LOG_LEVEL ?? (nodeEnv === 'test' ? 'silent' : 'info'),
    frontendDistDir,
    userManualsDir,
  };
}
