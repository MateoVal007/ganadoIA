import { apiClient } from '../api/client';

export interface AuthUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
}

interface CodeResponse {
  message: string;
  debugCode?: string;
}

export const authApi = {
  async register(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    country?: string;
    password: string;
  }) {
    return (await apiClient.post<CodeResponse>('/auth/register', input)).data;
  },
  async verifyEmail(email: string, code: string) {
    return (await apiClient.post<{ message: string }>('/auth/verify-email', { email, code })).data;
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
    return (await apiClient.post<CodeResponse>('/auth/password/forgot', { email })).data;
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
      await apiClient.post<CodeResponse>('/auth/identity/request', undefined, authenticated())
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
