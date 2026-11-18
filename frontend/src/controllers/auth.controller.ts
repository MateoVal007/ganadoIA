import { apiClient } from '../infrastructure/api/client';
import type { AuthUser, MessageResponse, RegisterUserInput } from '../models/auth.model';
import { persistentSession } from '../models/session.model';

export const authApi = {
  async register(input: RegisterUserInput) {
    return (await apiClient.post<MessageResponse>('/auth/register', input)).data;
  },
  async verifyEmail(email: string, code: string) {
    return (await apiClient.post<{ message: string }>('/auth/verify-email', { email, code })).data;
  },
  async resendEmailVerification(email: string) {
    return (await apiClient.post<MessageResponse>('/auth/verify-email/resend', { email })).data;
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
  async completeOnboarding(input: unknown) {
    return (
      await apiClient.post<{ message: string; onboardingCompleted: boolean }>(
        '/auth/onboarding/complete',
        input,
        authenticated(),
      )
    ).data;
  },
  /**
   * Cierra la sesión también en el servidor (el token deja de servir) y luego en este navegador.
   * keepalive: el aviso llega aunque la página cambie enseguida; si falla, igual se cierra aquí.
   */
  logout() {
    const token = persistentSession.token();
    if (token)
      void fetch(`${apiClient.defaults.baseURL}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      }).catch(() => undefined);
    persistentSession.clear();
  },
};

function authenticated() {
  const token = persistentSession.token();
  return { headers: { Authorization: `Bearer ${token ?? ''}` } };
}
