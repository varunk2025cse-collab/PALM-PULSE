import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import {
  createUser,
  findUserByEmailOrPhone,
  findUserById,
  insertRevokedToken,
  isTokenRevokedInDb,
} from './auth.repository';
import { AuthTokenPayload, PreferredLanguage, SafeUser, UserRow } from './auth.types';

export async function revokeToken(jti: string, expUnixSeconds?: number): Promise<void> {
  const expiresAt = expUnixSeconds ? new Date(expUnixSeconds * 1000) : new Date(Date.now() + 60 * 60 * 1000);
  await insertRevokedToken(jti, expiresAt);
}

export function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    preferredLanguage: row.preferred_language,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

export function signAccessToken(user: SafeUser): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    role: user.role,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: '1h',
    issuer: 'palmpulse-api',
    audience: 'palmpulse-client',
  });
}

export async function verifyAccessToken(token: string): Promise<AuthTokenPayload & { exp?: number }> {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: 'palmpulse-api',
      audience: 'palmpulse-client',
    }) as AuthTokenPayload & { exp?: number };

    if (!decoded.sub || !decoded.jti || (await isTokenRevokedInDb(decoded.jti))) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or revoked session');
    }
    return decoded;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired session');
  }
}

export async function registerUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
  preferredLanguage: PreferredLanguage;
}): Promise<{ user: SafeUser; token: string }> {
  const existing = await findUserByEmailOrPhone(input.email, input.phone);
  if (existing) {
    throw new ApiError(409, 'CONFLICT', 'An account with this email or phone already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
  // Public registration always assigns 'farmer' role
  const created = await createUser({
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
    passwordHash,
    role: 'farmer',
    preferredLanguage: input.preferredLanguage,
  });

  const safeUser = toSafeUser(created);
  const token = signAccessToken(safeUser);
  return { user: safeUser, token };
}

export async function loginUser(input: {
  email?: string;
  phone?: string;
  password: string;
}): Promise<{ user: SafeUser; token: string }> {
  const userRow = await findUserByEmailOrPhone(input.email, input.phone);
  if (!userRow) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email/phone or password');
  }

  if (!userRow.is_active) {
    throw new ApiError(403, 'ACCOUNT_DEACTIVATED', 'This account has been deactivated');
  }

  const valid = await bcrypt.compare(input.password, userRow.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email/phone or password');
  }

  const safeUser = toSafeUser(userRow);
  const token = signAccessToken(safeUser);
  return { user: safeUser, token };
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const userRow = await findUserById(userId);
  if (!userRow || !userRow.is_active) {
    throw new ApiError(401, 'UNAUTHORIZED', 'User account not found or inactive');
  }
  return toSafeUser(userRow);
}
