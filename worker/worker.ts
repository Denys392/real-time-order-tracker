import { createPool } from '../src/config/database.js';
import { getEnvironment } from '../src/config/environment.js';
import { createLogger } from '../src/config/logger.js';
import { createRedis } from '../src/config/redis.js';

const env = getEnvironment();
const logger = createLogger(env);
const pool = createPool(env, logger);
const redis = createRedis(env, logger);

// TODO (fase 0 / módulo outbox): procesador con FOR UPDATE SKIP LOCKED + emisión vía
// @socket.io/redis-emitter (ADR-001).
logger.info('Worker iniciado (procesador de Outbox pendiente de implementar)');

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Apagado ordenado del worker');
  try {
    await pool.end();
    redis.disconnect();
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error durante el apagado');
    process.exit(1);
  }
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
