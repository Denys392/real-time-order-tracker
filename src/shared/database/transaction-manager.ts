import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { getRequestContext, runWithContext } from '../context/request-context.js';
import { toExecutor, type Executor } from './executor.js';

export const SYSTEM_USER_ID = 'system';

export class TransactionManager {
  private readonly poolExecutor: Executor;

  constructor(private readonly pool: Pool) {
    this.poolExecutor = toExecutor(pool);
  }

  getExecutor(): Executor {
    return getRequestContext()?.transaction ?? this.poolExecutor;
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    const current = getRequestContext();
    if (current?.transaction) return fn();

    const parent = current ?? { requestId: randomUUID() };
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        "SELECT set_config('app.user_id', $1, true), set_config('app.request_id', $2, true)",
        [parent.userId ?? SYSTEM_USER_ID, parent.requestId],
      );
      const result = await runWithContext({ ...parent, transaction: toExecutor(client) }, fn);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Se conserva el error original.
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
