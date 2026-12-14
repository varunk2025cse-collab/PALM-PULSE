import { pool } from '../../database/pool';
import { PreferredLanguage, UserRole, UserRow } from './auth.types';

export async function findUserByEmailOrPhone(email?: string, phone?: string): Promise<UserRow | null> {
  if (email) {
    const res = await pool.query<UserRow>(
      `SELECT id, full_name, email, phone, password_hash, role, preferred_language, is_active, created_at
       FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );
    return res.rows[0] ?? null;
  }
  if (phone) {
    const res = await pool.query<UserRow>(
      `SELECT id, full_name, email, phone, password_hash, role, preferred_language, is_active, created_at
       FROM users WHERE phone = $1 LIMIT 1`,
      [phone]
    );
    return res.rows[0] ?? null;
  }
  return null;
}

export async function findUserById(id: string): Promise<UserRow | null> {
  const res = await pool.query<UserRow>(
    `SELECT id, full_name, email, phone, password_hash, role, preferred_language, is_active, created_at
     FROM users WHERE id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ?? null;
}

export async function createUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  preferredLanguage: PreferredLanguage;
}): Promise<UserRow> {
  const res = await pool.query<UserRow>(
    `INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, full_name, email, phone, password_hash, role, preferred_language, is_active, created_at`,
    [
      input.fullName,
      input.email ?? null,
      input.phone ?? null,
      input.passwordHash,
      input.role,
      input.preferredLanguage,
    ]
  );
  return res.rows[0];
}

export async function insertRevokedToken(jti: string, expiresAt: Date): Promise<void> {
  await pool.query(
    `INSERT INTO revoked_tokens (jti, expires_at)
     VALUES ($1, $2)
     ON CONFLICT (jti) DO NOTHING`,
    [jti, expiresAt]
  );
}

export async function isTokenRevokedInDb(jti: string): Promise<boolean> {
  const res = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM revoked_tokens WHERE jti = $1 AND expires_at > NOW()) AS exists`,
    [jti]
  );
  return Boolean(res.rows[0]?.exists);
}
