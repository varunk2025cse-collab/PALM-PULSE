import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AUTH_COOKIE_NAME } from '../modules/auth/auth.middleware';
import { ApiError } from '../utils/ApiError';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    next();
    return;
  }

  // Only enforce Origin check when cookie-based auth is present
  const hasAuthCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin || origin !== env.FRONTEND_ORIGIN) {
    next(new ApiError(403, 'CSRF_ORIGIN_MISMATCH', 'Missing or untrusted request origin'));
    return;
  }

  next();
}
