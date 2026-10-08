export interface AuthUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  country?: string | null;
  profileImageData?: string | null;
  emailVerified: boolean;
  mustChangePassword: boolean;
  onboardingCompleted: boolean;
  role:
    | 'PLATFORM_ADMIN'
    | 'SUPPORT'
    | 'RANCH_OWNER'
    | 'CO_OWNER'
    | 'VETERINARIAN'
    | 'FIELD_COLLABORATOR'
    | 'PARTNER';
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  /** Propietario con la suscripción vencida: solo ve la pantalla de pago. */
  subscriptionLocked?: boolean;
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
