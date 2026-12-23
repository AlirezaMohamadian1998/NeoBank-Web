import { apiRequest } from './client';
import type { Schema } from './types';

export type LoanSummaryResponse = Schema<'LoanSummaryResponse'>;
export type PagedLoans = Schema<'PagedModelLoanSummaryResponse'>;
export type LoanResponse = Schema<'LoanResponse'>;
export type LoanApplicationRequest = Schema<'LoanApplicationRequest'>;
export type ApplicationResponse = Schema<'ApplicationResponse'>;
export type LoanInstallmentResponse = Schema<'LoanInstallmentResponse'>;
export type PagedInstallments = Schema<'PagedModelLoanInstallmentResponse'>;
export type LoanRepaymentRequest = Schema<'LoanRepaymentRequest'>;
export type LoanRepaymentAccountChangeRequest =
  Schema<'LoanRepaymentAccountChangeRequest'>;
export type LoanPayoffQuoteResponse = Schema<'LoanPayoffQuoteResponse'>;
export type LoanPayoffRequest = Schema<'LoanPayoffRequest'>;
export type LoanTermsResponse = Schema<'LoanTermsResponse'>;
export type LoanCurrencyTermsResponse = Schema<'LoanCurrencyTermsResponse'>;
export type LoanRateBandResponse = Schema<'LoanRateBandResponse'>;
export type LoanPreviewResponse = Schema<'LoanPreviewResponse'>;

export const loansApi = {
  getTerms: () =>
    apiRequest<LoanTermsResponse>('/api/loans/terms', { method: 'GET' }),

  preview: (
    query: { currency: string; principal: number; termMonths: number },
    signal?: AbortSignal,
  ) =>
    apiRequest<LoanPreviewResponse>('/api/loans/preview', {
      method: 'GET',
      query,
      signal,
    }),

  list: (query?: { page?: number; size?: number }) =>
    apiRequest<PagedLoans>('/api/loans', { method: 'GET', query }),

  get: (loanReference: string) =>
    apiRequest<LoanResponse>(`/api/loans/${encodeURIComponent(loanReference)}`, {
      method: 'GET',
    }),

  apply: (body: LoanApplicationRequest, idempotencyKey: string) =>
    apiRequest<ApplicationResponse>('/api/loan-applications', {
      method: 'POST',
      body,
      idempotencyKey,
    }),

  listInstallments: (
    loanReference: string,
    query?: { page?: number; size?: number },
  ) =>
    apiRequest<PagedInstallments>(
      `/api/loans/${encodeURIComponent(loanReference)}/installments`,
      { method: 'GET', query },
    ),

  repay: (
    loanReference: string,
    body: LoanRepaymentRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<LoanResponse>(
      `/api/loans/${encodeURIComponent(loanReference)}/repayments`,
      { method: 'POST', body, idempotencyKey },
    ),

  changeRepaymentAccount: (
    loanReference: string,
    body: LoanRepaymentAccountChangeRequest,
  ) =>
    apiRequest<LoanResponse>(
      `/api/loans/${encodeURIComponent(loanReference)}/repayment-account`,
      { method: 'PUT', body },
    ),

  createPayoffQuote: (loanReference: string) =>
    apiRequest<LoanPayoffQuoteResponse>(
      `/api/loans/${encodeURIComponent(loanReference)}/payoff-quotes`,
      { method: 'POST' },
    ),

  payoff: (
    loanReference: string,
    body: LoanPayoffRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<LoanResponse>(
      `/api/loans/${encodeURIComponent(loanReference)}/payoff`,
      { method: 'POST', body, idempotencyKey },
    ),
};
