import { pool } from '../../database/pool';
import { PreferredLanguage, UserRow } from '../auth/auth.types';

export async function updateUserProfile(
  userId: string,
  updates: { fullName?: string; preferredLanguage?: PreferredLanguage }
): Promise<UserRow | null> {
  const res = await pool.query<UserRow>(
    `UPDATE users
     SET full_name = COALESCE($1, full_name),
         preferred_language = COALESCE($2, preferred_language)
     WHERE id = $3 AND is_active = TRUE
     RETURNING id, full_name, email, phone, password_hash, role, preferred_language, is_active, created_at`,
    [updates.fullName ?? null, updates.preferredLanguage ?? null, userId]
  );
  return res.rows[0] ?? null;
}
