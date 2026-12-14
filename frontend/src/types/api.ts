export type UserRole = 'farmer' | 'field_officer' | 'expert' | 'org_admin' | 'system_admin';
export type CaseStatus = 'suspected' | 'under_review' | 'confirmed' | 'ruled_out' | 'closed';

export interface SafeUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  preferredLanguage: 'en' | 'ta';
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  error?: { code: string; details?: unknown };
}

export interface Farm {
  id: string;
  name: string;
  village: string | null;
  district: string | null;
  organization_id: string | null;
  area_hectares: string | null;
}

export interface Palm {
  id: string;
  farm_id: string;
  palm_tag: string;
  variety: string | null;
  health_status: string;
}

export interface Observation {
  id: string;
  farm_id: string;
  palm_id: string | null;
  case_id: string | null;
  observation_type: string;
  symptoms: string[];
  notes: string | null;
  observed_at: string;
}

export interface CaseItem {
  id: string;
  farm_id: string;
  palm_id: string | null;
  organization_id: string | null;
  status: CaseStatus;
  priority: string;
  suspected_condition: string | null;
  created_at: string;
}
