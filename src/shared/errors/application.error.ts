import type { ErrorCode } from './error-codes.js';

/** Error esperado que se traduce a una respuesta HTTP controlada. */
export class ApplicationError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly httpStatus: number = 500,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApplicationError';
  }
}
