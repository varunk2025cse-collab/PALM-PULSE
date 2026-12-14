import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: {
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      error: {
        code: 'VALIDATION_ERROR',
        details: err.flatten().fieldErrors,
      },
    });
    return;
  }

  // Handle PostgreSQL unique violation (23505) & foreign key violation (23503)
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const pgErr = err as { code?: string; detail?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({
        success: false,
        message: 'Resource already exists',
        error: { code: 'CONFLICT' },
      });
      return;
    }
    if (pgErr.code === '23503') {
      res.status(400).json({
        success: false,
        message: 'Referenced resource does not exist or cannot be modified',
        error: { code: 'FOREIGN_KEY_VIOLATION' },
      });
      return;
    }
    if (pgErr.code === '22P02') {
      res.status(400).json({
        success: false,
        message: 'Invalid identifier format',
        error: { code: 'INVALID_INPUT' },
      });
      return;
    }
  }

  logger.error({ err: err instanceof Error ? err.message : 'Unknown error' }, 'Unhandled error');
  res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err instanceof Error ? err.message : 'Internal server error',
    error: { code: 'INTERNAL_SERVER_ERROR' },
  });
}
