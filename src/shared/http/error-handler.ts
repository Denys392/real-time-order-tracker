import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { Logger } from '../../config/logger.js';
import { ApplicationError } from '../errors/application.error.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import type { ErrorBody } from './response.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ErrorBody = {
    error: {
      code: ERROR_CODES.NOT_FOUND,
      message: `Ruta no encontrada: ${req.method} ${req.path}`,
      requestId: res.locals.requestId as string | undefined,
    },
  };
  res.status(404).json(body);
};

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const requestId = res.locals.requestId as string | undefined;

    if (err instanceof ZodError) {
      const body: ErrorBody = {
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Datos de entrada inválidos',
          requestId,
          details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      };
      res.status(400).json(body);
      return;
    }

    if (err instanceof ApplicationError) {
      const body: ErrorBody = {
        error: { code: err.code, message: err.message, requestId, details: err.details },
      };
      res.status(err.httpStatus).json(body);
      return;
    }

    logger.error({ err }, 'Error no controlado');
    const body: ErrorBody = {
      error: { code: ERROR_CODES.INTERNAL_ERROR, message: 'Error interno del servidor', requestId },
    };
    res.status(500).json(body);
  };
}
