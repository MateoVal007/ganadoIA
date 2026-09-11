export interface AuthUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  country?: string | null;
  emailVerified: boolean;
  mustChangePassword: boolean;
  onboardingCompleted: boolean;
  role:
    | 'PLATFORM_ADMIN'
    | 'RANCH_OWNER'
    | 'CO_OWNER'
    | 'VETERINARIAN'
    | 'FIELD_COLLABORATOR'
    | 'PARTNER';
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
}

export interface RegisterUserInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
}

export interface MessageResponse {
  message: string;
}
