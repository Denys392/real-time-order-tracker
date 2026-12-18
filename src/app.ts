import express, { type Express } from 'express';
import type { Logger } from './config/logger.js';
import { createErrorHandler, notFoundHandler } from './shared/http/error-handler.js';
import { requestIdMiddleware } from './shared/middlewares/request-id.middleware.js';

export interface AppDependencies {
  logger: Logger;
  /** Comprobaciones de /ready (base de datos, Redis...). */
  readinessChecks?: Record<string, () => Promise<void>>;
  /** Tiempo máximo por comprobación; una que no responde cuenta como fallo. */
  readinessTimeoutMs?: number;
  /** Aquí se montan los routers de los módulos. */
  mountRoutes?: (app: Express) => void;
}

function withTimeout(check: () => Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    check().then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
}

export function createApp({
  logger,
  readinessChecks = {},
  readinessTimeoutMs = 2000,
  mountRoutes,
}: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');

  app.use(requestIdMiddleware);
  app.use((req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
      logger.info({ method: req.method, path: req.path, status: res.statusCode, ms: Math.round(ms) }, 'request');
    });
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/ready', async (_req, res) => {
    const names = Object.keys(readinessChecks);
    const results = await Promise.allSettled(names.map((name) => withTimeout(readinessChecks[name]!, readinessTimeoutMs)));
    const checks = Object.fromEntries(
      names.map((name, i) => [name, results[i]!.status === 'fulfilled' ? 'ok' : 'fail']),
    );
    const ready = results.every((r) => r.status === 'fulfilled');
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable', checks });
  });

  // ADR-005: la ruta de webhooks DEBE montarse aquí con express.raw() (cuerpo crudo para
  // verificar la firma), ANTES de express.json().
  app.use(express.json({ limit: '1mb' }));

  mountRoutes?.(app);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
