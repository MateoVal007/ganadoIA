import { apiRequest } from '../services/api/client';
import type { AuthUser, MessageResponse, RegisterUserInput } from '../types/auth';

export const authApi = {
  register: (input: RegisterUserInput) =>
    apiRequest<MessageResponse>('/auth/register', { method: 'POST', body: input }),
  verifyEmail: (email: string, code: string) =>
    apiRequest<MessageResponse>('/auth/verify-email', { method: 'POST', body: { email, code } }),
  resendEmailVerification: (email: string) =>
    apiRequest<MessageResponse>('/auth/verify-email/resend', { method: 'POST', body: { email } }),
  login: (email: string, password: string) =>
    apiRequest<{ accessToken: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  requestPasswordReset: (email: string) =>
    apiRequest<MessageResponse>('/auth/password/forgot', { method: 'POST', body: { email } }),
  verifyPasswordReset: (email: string, code: string) =>
    apiRequest<{ resetToken: string }>('/auth/password/verify', {
      method: 'POST',
      body: { email, code },
    }),
  resetPassword: (resetToken: string, newPassword: string) =>
    apiRequest<MessageResponse>('/auth/password/reset', {
      method: 'POST',
      body: { resetToken, newPassword },
    }),
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    apiRequest<MessageResponse>('/auth/password/change', {
      method: 'POST',
      body: { currentPassword, newPassword },
      token,
    }),
  requestIdentityCode: (token: string) =>
    apiRequest<MessageResponse>('/auth/identity/request', { method: 'POST', token }),
  verifyIdentity: (token: string, code: string) =>
    apiRequest<{ message: string; identityVerified: boolean }>('/auth/identity/verify', {
      method: 'POST',
      body: { code },
      token,
    }),
  completeOnboarding: (token: string, input: unknown) =>
    apiRequest<{ message: string; onboardingCompleted: boolean }>('/auth/onboarding/complete', {
      method: 'POST',
      body: input,
      token,
    }),
};
