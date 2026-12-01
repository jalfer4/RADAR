import { loadConfig } from '../../BuildingBlocks/SharedKernel/config.js';
import { createDatabase } from '../../BuildingBlocks/Persistence/db.js';

/**
 * Esqueleto del Worker desacoplado de RADAR.
 * A partir de la Etapa 2+ ejecutará colectores SNMP, Meraki, OLT, Radios, UPS y Cámaras
 * en modo SOLO LECTURA sobre el estado comercial, usando Circuit Breaker y timeouts estrictos.
 */
async function startWorkers() {
  const config = loadConfig();
  const dbHandle = await createDatabase(config);

  console.log(`[RADAR Workers] Iniciado correctamente (DB driver: ${dbHandle.driver}).`);
  console.log('[RADAR Workers] Esperando colectores de módulos licenciados (Etapa 2+)...');

  const heartbeat = setInterval(() => {
    // Heartbeat liviano para monitoreo de salud del proceso worker
  }, 60_000);

  const shutdown = async (signal: string) => {
    console.log(`[RADAR Workers] Señal ${signal} — cerrando...`);
    clearInterval(heartbeat);
    await dbHandle.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startWorkers().catch((err) => {
  console.error('[RADAR Workers] Error fatal:', err);
  process.exit(1);
});
