import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Db } from './db';
import type { UserRole } from '../src/auth/types';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  theme: 'light' | 'dark';
}

export interface AppRequest extends Request {
  db: Db;
  user?: PublicUser;
  sessionToken?: string;
}

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function asyncRoute(handler: (req: AppRequest, res: Response) => unknown | Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req as AppRequest, res)).catch(next);
  };
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message, details: error.details ?? null });
    return;
  }
  console.error('Unhandled API error:', error);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
}

export function parseBody<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: { flatten: () => { fieldErrors: Record<string, string[]>; formErrors: string[] } } } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const { fieldErrors, formErrors } = result.error.flatten();
    const firstField = Object.entries(fieldErrors).find(([, errors]) => errors.length > 0);
    throw new HttpError(400, firstField ? `${firstField[0]}: ${firstField[1][0]}` : formErrors[0] ?? 'Invalid request.');
  }
  return result.data;
}
