export type UserRole = 'farmer' | 'field_officer' | 'expert' | 'org_admin' | 'system_admin';
export type PreferredLanguage = 'en' | 'ta';

export interface SafeUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  preferredLanguage: PreferredLanguage;
  isActive: boolean;
  createdAt: Date;
}

export interface UserRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  password_hash: string;
  role: UserRole;
  preferred_language: PreferredLanguage;
  is_active: boolean;
  created_at: Date;
}

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
}
