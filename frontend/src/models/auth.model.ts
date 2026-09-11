export interface AuthUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
  mustChangePassword: boolean;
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
