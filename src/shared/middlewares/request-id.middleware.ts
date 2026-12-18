import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { runWithContext } from '../context/request-context.js';

const MAX_LENGTH = 100;

export const requestIdMiddleware: RequestHandler = (req, res, next) => {
  const incoming = req.header('x-request-id');
  const requestId =
    incoming && /^[\w-]+$/.test(incoming) && incoming.length <= MAX_LENGTH ? incoming : randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  runWithContext({ requestId }, () => next());
};
