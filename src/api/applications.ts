import { apiRequest } from './client';
import type { Schema } from './types';

export type ApplicationResponse = Schema<'ApplicationResponse'>;
export type PagedApplications = Schema<'PagedModelApplicationResponse'>;
export type ApplicationKind = Schema<'ApplicationKind'>;
export type ApplicationStatus = Schema<'ApplicationStatus'>;
export type LoanApplicationRequest = Schema<'LoanApplicationRequest'>;
export type CreditCardApplicationRequest = Schema<'CreditCardApplicationRequest'>;
export type CreditLimitIncreaseRequest = Schema<'CreditLimitIncreaseRequest'>;

export const applicationsApi = {
  list: (query?: {
    kind?: string;
    status?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) =>
    apiRequest<PagedApplications>('/api/applications', {
      method: 'GET',
      query,
    }),

  get: (applicationReference: string) =>
    apiRequest<ApplicationResponse>(
      `/api/applications/${encodeURIComponent(applicationReference)}`,
      { method: 'GET' },
    ),

  submitLoan: (body: LoanApplicationRequest, idempotencyKey: string) =>
    apiRequest<ApplicationResponse>('/api/loan-applications', {
      method: 'POST',
      body,
      idempotencyKey,
    }),

  submitCreditCard: (
    body: CreditCardApplicationRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<ApplicationResponse>('/api/credit-card-applications', {
      method: 'POST',
      body,
      idempotencyKey,
    }),

  submitCreditLimitIncrease: (
    accountNumber: string,
    body: CreditLimitIncreaseRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<ApplicationResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/credit-limit-increases`,
      {
        method: 'POST',
        body,
        idempotencyKey,
      },
    ),

  cancel: (applicationReference: string) =>
    apiRequest<ApplicationResponse>(
      `/api/applications/${encodeURIComponent(applicationReference)}/cancel`,
      { method: 'POST' },
    ),
};
