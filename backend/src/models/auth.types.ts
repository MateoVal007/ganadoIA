export type AuthCodePurpose = 'EMAIL_VERIFICATION' | 'PASSWORD_RESET' | 'IDENTITY_VERIFICATION';

export interface UserRecord {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  must_change_password: number | boolean;
  onboarding_completed: number | boolean;
  country: string | null;
  profile_image_data: string | null;
  email_verified_at: Date | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  deleted_at: Date | null;
}

export interface AuthCodeRecord {
  id: number;
  user_id: number;
  code_hash: string;
  expires_at: Date;
  attempts: number;
  max_attempts: number;
  consumed_at: Date | null;
}
