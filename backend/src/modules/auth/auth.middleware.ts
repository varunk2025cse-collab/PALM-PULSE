import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError';
import { getCurrentUser, verifyAccessToken } from './auth.service';
import { SafeUser } from './auth.types';

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
      tokenJti?: string;
      tokenExp?: number;
    }
  }
}

export const AUTH_COOKIE_NAME = 'palmpulse_token';

export async function requireAuthenticatedUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const payload = await verifyAccessToken(token);
    const user = await getCurrentUser(payload.sub);

    req.user = user;
    req.tokenJti = payload.jti;
    req.tokenExp = payload.exp;
    next();
  } catch (err) {
    next(err);
  }
}
