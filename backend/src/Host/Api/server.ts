import { buildRadarApp } from './app.js';

async function main() {
  const instance = await buildRadarApp();
  const { app, config, dbHandle } = instance;

  const shutdown = async (signal: string) => {
    app.log.info(`Señal ${signal} recibida — cerrando RADAR ordenadamente...`);
    await instance.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ host: config.host, port: config.port });

  const localUrl = `http://localhost:${config.port}`;
  console.log('');
  console.log('==============================================================');
  console.log('  RADAR — Real-time Asset Discovery, Alerting & Response');
  console.log('==============================================================');
  console.log(`  Web UI / API : ${localUrl}`);
  console.log(`  OpenAPI Docs : ${localUrl}/api/docs`);
  console.log(`  Health Check : ${localUrl}/api/v1/health`);
  console.log(`  Base de Datos: ${dbHandle.driver === 'postgres' ? 'PostgreSQL externo' : `PGlite embebido (${config.pgliteDataDir})`}`);
  console.log('==============================================================');
  console.log('');
}

main().catch((err) => {
  console.error('Error fatal al iniciar RADAR:', err);
  process.exit(1);
});
