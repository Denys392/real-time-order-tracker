import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { pino } from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../../src/app.js';
import { ApplicationError } from '../../src/shared/errors/application.error.js';
import { ERROR_CODES } from '../../src/shared/errors/error-codes.js';
import { validateRequest } from '../../src/shared/middlewares/validate-request.middleware.js';

let server: Server;
let base: string;
let dbHealthy = true;
let cacheHangs = false;

beforeAll(async () => {
  const app = createApp({
    logger: pino({ level: 'silent' }),
    readinessTimeoutMs: 100,
    readinessChecks: {
      database: async () => {
        if (!dbHealthy) throw new Error('down');
      },
      cache: () => (cacheHangs ? new Promise<void>(() => undefined) : Promise.resolve()),
    },
    mountRoutes: (app) => {
      app.post('/echo', validateRequest({ body: z.object({ name: z.string().min(1) }) }), (_req, res) => {
        res.json(res.locals.validated);
      });
      app.get('/conflict', () => {
        throw new ApplicationError(ERROR_CODES.CONFLICT, 'Ya existe', 409);
      });
      app.get('/boom', () => {
        throw new Error('secreto interno');
      });
    },
  });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('fundamentos HTTP', () => {
  it('/health responde ok y devuelve x-request-id', async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('respeta un x-request-id válido y descarta uno inválido', async () => {
    const ok = await fetch(`${base}/health`, { headers: { 'x-request-id': 'abc-123' } });
    expect(ok.headers.get('x-request-id')).toBe('abc-123');
    const bad = await fetch(`${base}/health`, { headers: { 'x-request-id': 'a b;<script>' } });
    expect(bad.headers.get('x-request-id')).not.toBe('a b;<script>');
  });

  it('/ready devuelve 503 si una comprobación falla', async () => {
    expect((await fetch(`${base}/ready`)).status).toBe(200);
    dbHealthy = false;
    const res = await fetch(`${base}/ready`);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: 'unavailable', checks: { database: 'fail' } });
    dbHealthy = true;
  });

  it('/ready no se cuelga si una comprobación nunca responde: 503 por timeout', async () => {
    cacheHangs = true;
    const startedAt = Date.now();
    const res = await fetch(`${base}/ready`);
    expect(Date.now() - startedAt).toBeLessThan(1500);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ checks: { database: 'ok', cache: 'fail' } });
    cacheHangs = false;
  });

  it('404 con el formato de error común', async () => {
    const res = await fetch(`${base}/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'NOT_FOUND', requestId: expect.any(String) } });
  });

  it('validación Zod → 400 VALIDATION_ERROR con detalles', async () => {
    const res = await fetch(`${base}/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR', details: [{ path: 'name' }] },
    });
  });

  it('ApplicationError → su código HTTP', async () => {
    const res = await fetch(`${base}/conflict`);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'CONFLICT', message: 'Ya existe' } });
  });

  it('un error no controlado → 500 sin filtrar detalles internos', async () => {
    const res = await fetch(`${base}/boom`);
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('secreto interno');
    expect(JSON.parse(text)).toMatchObject({ error: { code: 'INTERNAL_ERROR' } });
  });
});
