import { apiRequest } from './client';
import type { Schema } from './types';

export type CustomerResponse = Schema<'CustomerResponse'>;
export type LoginRequest = Schema<'LoginRequest'>;
export type StartSignupRequest = Schema<'StartSignupRequest'>;
export type CompleteSignupRequest = Schema<'CompleteSignupRequest'>;
export type ForgotPasswordRequest = Schema<'ForgotPasswordRequest'>;
export type ResetPasswordRequest = Schema<'ResetPasswordRequest'>;
export type ChangePasswordRequest = Schema<'ChangePasswordRequest'>;
export type SessionResponse = Schema<'SessionResponse'>;

export const authApi = {
  getMe: () =>
    apiRequest<CustomerResponse>('/api/customers/me', {
      method: 'GET',
      skipUnauthorizedHandler: true,
    }),

  login: (body: LoginRequest) =>
    apiRequest<void>('/api/auth/login', {
      method: 'POST',
      body,
      skipUnauthorizedHandler: true,
    }),

  logout: () =>
    apiRequest<void>('/api/auth/logout', {
      method: 'POST',
      skipUnauthorizedHandler: true,
    }),

  startSignup: (body: StartSignupRequest) =>
    apiRequest<void>('/api/customers', {
      method: 'POST',
      body,
      skipUnauthorizedHandler: true,
    }),

  completeSignup: (body: CompleteSignupRequest) =>
    apiRequest<CustomerResponse>('/api/customers/signup-completion', {
      method: 'POST',
      body,
      skipUnauthorizedHandler: true,
    }),

  requestPasswordReset: (body: ForgotPasswordRequest) =>
    apiRequest<void>('/api/auth/password-reset-requests', {
      method: 'POST',
      body,
      skipUnauthorizedHandler: true,
    }),

  resetPassword: (body: ResetPasswordRequest) =>
    apiRequest<void>('/api/auth/password-reset', {
      method: 'POST',
      body,
      skipUnauthorizedHandler: true,
    }),

  changePassword: (body: ChangePasswordRequest) =>
    apiRequest<void>('/api/customers/me/password', {
      method: 'PUT',
      body,
    }),

  listSessions: () =>
    apiRequest<SessionResponse[]>('/api/auth/sessions', {
      method: 'GET',
    }),

  revokeSession: (id: string) =>
    apiRequest<void>(`/api/auth/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  revokeOtherSessions: () =>
    apiRequest<void>('/api/auth/sessions', {
      method: 'DELETE',
    }),
};
