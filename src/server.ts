import { createServer } from 'node:http';
import { createApp } from './app.js';
import { createPool } from './config/database.js';
import { getEnvironment } from './config/environment.js';
import { createLogger } from './config/logger.js';
import { createRedis } from './config/redis.js';
import { createSocketServer } from './config/socket.js';

const env = getEnvironment();
const logger = createLogger(env);
const pool = createPool(env, logger);
const redis = createRedis(env, logger);

const app = createApp({
  logger,
  readinessChecks: {
    database: async () => {
      await pool.query('SELECT 1');
    },
    redis: async () => {
      if (redis.status !== 'ready') throw new Error('Redis no conectado');
      await redis.ping();
    },
  },
});

const server = createServer(app);
const sockets = createSocketServer(server, redis, logger);

server.listen(env.PORT, () => logger.info({ port: env.PORT }, 'Servidor HTTP iniciado'));

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Apagado ordenado');
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  try {
    await sockets.close();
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
