import type { Response } from 'express';

export function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data });
}

export interface ErrorBody {
  error: { code: string; message: string; requestId?: string; details?: unknown };
}
