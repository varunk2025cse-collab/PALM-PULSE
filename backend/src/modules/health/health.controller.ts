import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { getHealthStatus } from './health.service';

export const getHealth = asyncHandler(async (_req: Request, res: Response) => {
  const health = await getHealthStatus();
  const statusCode = health.database.connected ? 200 : 503;
  res.status(statusCode).json({
    success: health.database.connected,
    message: health.database.connected ? 'Service is healthy' : 'Database unavailable',
    data: health,
  });
});
