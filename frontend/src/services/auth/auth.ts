import { apiClient } from '../api/client';

export interface AuthUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
  mustChangePassword: boolean;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
}

interface MessageResponse {
  message: string;
}

export const authApi = {
  async register(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    country?: string;
  }) {
    return (await apiClient.post<MessageResponse>('/auth/register', input)).data;
  },
  async verifyEmail(email: string, code: string) {
    return (await apiClient.post<{ message: string }>('/auth/verify-email', { email, code })).data;
  },
  async resendEmailVerification(email: string) {
    return (
      await apiClient.post<MessageResponse>('/auth/verify-email/resend', { email })
    ).data;
  },
  async login(email: string, password: string) {
    return (
      await apiClient.post<{ accessToken: string; user: AuthUser }>('/auth/login', {
        email,
        password,
      })
    ).data;
  },
  async requestPasswordReset(email: string) {
    return (await apiClient.post<MessageResponse>('/auth/password/forgot', { email })).data;
  },
  async verifyPasswordReset(email: string, code: string) {
    return (await apiClient.post<{ resetToken: string }>('/auth/password/verify', { email, code }))
      .data;
  },
  async resetPassword(resetToken: string, newPassword: string) {
    return (
      await apiClient.post<{ message: string }>('/auth/password/reset', {
        resetToken,
        newPassword,
      })
    ).data;
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return (
      await apiClient.post<{ message: string }>(
        '/auth/password/change',
        { currentPassword, newPassword },
        authenticated(),
      )
    ).data;
  },
  async requestIdentityCode() {
    return (
      await apiClient.post<MessageResponse>('/auth/identity/request', undefined, authenticated())
    ).data;
  },
  async verifyIdentity(code: string) {
    return (
      await apiClient.post<{ message: string; identityVerified: boolean }>(
        '/auth/identity/verify',
        { code },
        authenticated(),
      )
    ).data;
  },
};

function authenticated() {
  const token = sessionStorage.getItem('accessToken');
  return { headers: { Authorization: `Bearer ${token ?? ''}` } };
}
