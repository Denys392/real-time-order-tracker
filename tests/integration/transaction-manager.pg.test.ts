import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runWithContext } from '../../src/shared/context/request-context.js';
import { TransactionManager } from '../../src/shared/database/transaction-manager.js';

const url = process.env.DATABASE_URL;
const table = `tx_probe_${process.pid}_${Date.now()}`;

// Requiere PostgreSQL (docker compose up -d). Sin DATABASE_URL, Vitest las marca como omitidas.
describe.skipIf(!url)('TransactionManager contra PostgreSQL real', () => {
  let pool: pg.Pool;
  let tm: TransactionManager;

  const labels = async () =>
    (await pool.query<{ label: string }>(`SELECT label FROM ${table} ORDER BY label`)).rows.map((r) => r.label);

  const insert = (label: string) =>
    tm.getExecutor().query(`INSERT INTO ${table} (label) VALUES ($1)`, [label]);

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: url, max: 5 });
    tm = new TransactionManager(pool);
    await pool.query(`CREATE TABLE ${table} (id serial PRIMARY KEY, label text NOT NULL)`);
  });

  afterAll(async () => {
    await pool.query(`DROP TABLE IF EXISTS ${table}`);
    await pool.end();
  });

  it('COMMIT: los cambios persisten al terminar run()', async () => {
    await tm.run(async () => {
      await insert('commit-a');
      await insert('commit-b');
    });
    expect(await labels()).toEqual(['commit-a', 'commit-b']);
  });

  it('ROLLBACK: si falla, no queda nada y el error original se propaga', async () => {
    await expect(
      tm.run(async () => {
        await insert('rollback-a');
        throw new Error('fallo de negocio');
      }),
    ).rejects.toThrow('fallo de negocio');
    expect(await labels()).not.toContain('rollback-a');
  });

  it('una transacción anidada es atómica con la externa', async () => {
    await expect(
      tm.run(async () => {
        await insert('nested-outer');
        await tm.run(async () => {
          await insert('nested-inner');
        });
        throw new Error('falla la externa');
      }),
    ).rejects.toThrow('falla la externa');
    const found = await labels();
    expect(found).not.toContain('nested-outer');
    expect(found).not.toContain('nested-inner');
  });

  it('transacciones concurrentes no se mezclan', async () => {
    const results = await Promise.allSettled([
      tm.run(async () => {
        await insert('par-ok');
      }),
      tm.run(async () => {
        await insert('par-fail');
        throw new Error('falla una');
      }),
    ]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    const found = await labels();
    expect(found).toContain('par-ok');
    expect(found).not.toContain('par-fail');
  });

  it('propaga userId y requestId a la sesión de PostgreSQL (para los triggers de auditoría)', async () => {
    const row = await runWithContext({ requestId: 'req-42', userId: 'user-7' }, () =>
      tm.run(async () => {
        const { rows } = await tm
          .getExecutor()
          .query<{ u: string; r: string }>(
            "SELECT current_setting('app.user_id', true) AS u, current_setting('app.request_id', true) AS r",
          );
        return rows[0]!;
      }),
    );
    expect(row).toEqual({ u: 'user-7', r: 'req-42' });
  });

  it('sin usuario usa "system" y el valor NO queda activo fuera de la transacción', async () => {
    const inside = await tm.run(async () => {
      const { rows } = await tm
        .getExecutor()
        .query<{ u: string }>("SELECT current_setting('app.user_id', true) AS u");
      return rows[0]!.u;
    });
    expect(inside).toBe('system');

    const { rows } = await pool.query<{ u: string | null }>("SELECT current_setting('app.user_id', true) AS u");
    expect(rows[0]!.u ?? '').toBe('');
  });

  it('no deja conexiones del pool ocupadas tras éxitos y fallos', async () => {
    for (let i = 0; i < 12; i++) {
      await tm.run(async () => insert(`leak-${i}`)).catch(() => undefined);
      await tm.run(async () => { throw new Error('x'); }).catch(() => undefined);
    }
    expect(pool.idleCount).toBe(pool.totalCount);
    expect(pool.waitingCount).toBe(0);
  });
});
