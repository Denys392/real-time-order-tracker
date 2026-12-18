import pg from 'pg';
import type { Environment } from './environment.js';
import type { Logger } from './logger.js';

export function createPool(env: Pick<Environment, 'DATABASE_URL'>, logger: Logger): pg.Pool {
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });
  pool.on('error', (err) => logger.error({ err }, 'Error en cliente inactivo del pool'));
  return pool;
}
