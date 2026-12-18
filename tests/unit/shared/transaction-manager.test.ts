import type { Pool } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { getRequestContext, runWithContext } from '../../../src/shared/context/request-context.js';
import { TransactionManager } from '../../../src/shared/database/transaction-manager.js';

function createFakePool() {
  const clients: { query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> }[] = [];
  const pool = {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    connect: vi.fn(async () => {
      const client = { query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }), release: vi.fn() };
      clients.push(client);
      return client;
    }),
  };
  return { pool: pool as unknown as Pool, raw: pool, clients };
}

const sqlOf = (client: { query: ReturnType<typeof vi.fn> }) => client.query.mock.calls.map((c) => c[0] as string);

describe('TransactionManager', () => {
  it('fuera de una transacción getExecutor() usa el pool', async () => {
    const { pool, raw } = createFakePool();
    await new TransactionManager(pool).getExecutor().query('SELECT 1');
    expect(raw.query).toHaveBeenCalledWith('SELECT 1', undefined);
  });

  it('dentro de run() usa el cliente de la transacción y hace COMMIT', async () => {
    const { pool, raw, clients } = createFakePool();
    const tm = new TransactionManager(pool);
    await tm.run(async () => {
      await tm.getExecutor().query('INSERT INTO t VALUES ($1)', [1]);
    });
    expect(raw.query).not.toHaveBeenCalled();
    const sql = sqlOf(clients[0]!);
    expect(sql[0]).toBe('BEGIN');
    expect(sql[2]).toBe('INSERT INTO t VALUES ($1)');
    expect(sql.at(-1)).toBe('COMMIT');
    expect(clients[0]!.release).toHaveBeenCalledOnce();
  });

  it('hace ROLLBACK, libera el cliente y propaga el error original', async () => {
    const { pool, clients } = createFakePool();
    const tm = new TransactionManager(pool);
    await expect(tm.run(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    const sql = sqlOf(clients[0]!);
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(clients[0]!.release).toHaveBeenCalledOnce();
  });

  it('una transacción anidada se une a la activa (un solo BEGIN)', async () => {
    const { pool, clients } = createFakePool();
    const tm = new TransactionManager(pool);
    await tm.run(async () => {
      const outer = tm.getExecutor();
      await tm.run(async () => {
        expect(tm.getExecutor()).toBe(outer);
      });
    });
    expect(clients).toHaveLength(1);
    expect(sqlOf(clients[0]!).filter((s) => s === 'BEGIN')).toHaveLength(1);
  });

  it('propaga userId y requestId a la sesión de PostgreSQL para la auditoría', async () => {
    const { pool, clients } = createFakePool();
    const tm = new TransactionManager(pool);
    await runWithContext({ requestId: 'req-1', userId: 'user-9' }, () => tm.run(async () => undefined));
    expect(clients[0]!.query.mock.calls[1]![1]).toEqual(['user-9', 'req-1']);
  });

  it('usa el usuario "system" cuando no hay usuario (worker)', async () => {
    const { pool, clients } = createFakePool();
    await new TransactionManager(pool).run(async () => undefined);
    expect(clients[0]!.query.mock.calls[1]![1]![0]).toBe('system');
  });

  it('la transacción no se filtra fuera de run() ni entre ejecuciones concurrentes', async () => {
    const { pool, clients } = createFakePool();
    const tm = new TransactionManager(pool);
    const seen: unknown[] = [];
    await Promise.all([
      tm.run(async () => { await Promise.resolve(); seen.push(tm.getExecutor()); }),
      tm.run(async () => { await Promise.resolve(); seen.push(tm.getExecutor()); }),
    ]);
    expect(clients).toHaveLength(2);
    expect(seen[0]).not.toBe(seen[1]);
    expect(getRequestContext()?.transaction).toBeUndefined();
  });
});
