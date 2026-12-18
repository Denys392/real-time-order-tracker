import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export interface ValidatedRequest {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

export function validateRequest(schemas: Schemas): RequestHandler {
  return (req, res, next) => {
    const validated: ValidatedRequest = {};
    if (schemas.params) validated.params = schemas.params.parse(req.params);
    if (schemas.query) validated.query = schemas.query.parse(req.query);
    if (schemas.body) validated.body = schemas.body.parse(req.body);
    res.locals.validated = validated;
    next();
  };
}
