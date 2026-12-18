import type { Server as HttpServer } from 'node:http';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import { Server } from 'socket.io';
import type { Logger } from './logger.js';

export interface SocketServer {
  io: Server;
  close(): Promise<void>;
}

export function createSocketServer(httpServer: HttpServer, redis: Redis, logger: Logger): SocketServer {
  const pub = redis.duplicate();
  const sub = redis.duplicate();
  for (const client of [pub, sub]) {
    client.on('error', (err) => logger.error({ err: err.message }, 'Error en cliente Redis de Socket.IO'));
  }
  const io = new Server(httpServer, { adapter: createAdapter(pub, sub) });

  io.use((_socket, next) => next(new Error('UNAUTHORIZED')));
  logger.info('Socket.IO listo (conexiones denegadas hasta implementar auth)');

  return {
    io,
    async close() {
      await io.close();
      pub.disconnect();
      sub.disconnect();
    },
  };
}
