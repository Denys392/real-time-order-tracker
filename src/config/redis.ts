import { Redis } from 'ioredis';
import type { Environment } from './environment.js';
import type { Logger } from './logger.js';

export function createRedis(env: Pick<Environment, 'REDIS_URL'>, logger: Logger): Redis {
  const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  redis.on('error', (err) => logger.error({ err: err.message }, 'Error de conexión con Redis'));
  return redis;
}
