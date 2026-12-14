import { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env';
import { asyncHandler } from '../../utils/asyncHandler';
import { AUTH_COOKIE_NAME } from './auth.middleware';
import { loginSchema, registerSchema } from './auth.schema';
import { loginUser, registerUser, revokeToken } from './auth.service';

function getCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 1000, // 1 hour
    path: '/',
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const input = registerSchema.parse(req.body);
  const { user, token } = await registerUser(input);

  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: { user },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = loginSchema.parse(req.body);
  const { user, token } = await loginUser(input);

  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { user },
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  if (req.tokenJti) {
    await revokeToken(req.tokenJti, req.tokenExp);
  }
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
    data: null,
  });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Authenticated user retrieved',
    data: req.user,
  });
});
