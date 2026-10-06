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
  /** Propietario con la suscripción vencida: solo puede usar la pantalla de pago. */
  subscriptionLocked?: boolean;
}

export function homeForRole(user: AuthUser) {
  if (user.role === 'PLATFORM_ADMIN') return '/admin/dashboard';
  if (user.role === 'SUPPORT') return '/soporte/casos';
  if (user.subscriptionLocked) return '/suscripcion-vencida';
  if (user.role !== 'RANCH_OWNER') return '/propietario/dashboard';
  return '/propietario/dashboard';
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
