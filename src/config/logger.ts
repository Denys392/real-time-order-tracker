import { pino, type Logger } from 'pino';
import { getRequestContext } from '../shared/context/request-context.js';
import type { Environment } from './environment.js';

export type { Logger };

export function createLogger(env: Pick<Environment, 'LOG_LEVEL' | 'NODE_ENV'>): Logger {
  return pino({
    level: env.LOG_LEVEL,
    redact: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token', '*.secret'],
    mixin() {
      const context = getRequestContext();
      return context ? { requestId: context.requestId, userId: context.userId } : {};
    },
    ...(env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
  });
}
