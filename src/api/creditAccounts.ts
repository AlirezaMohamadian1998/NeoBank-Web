import { apiRequest } from './client';
import type { Schema } from './types';

export type CreditAccountResponse = Schema<'CreditAccountResponse'>;
export type CreditAccountCardResponse = Schema<'CreditAccountCardResponse'>;
export type PagedCreditAccounts = Schema<'PagedModelCreditAccountResponse'>;
export type CreditAccountRepaymentRequest = Schema<'CreditAccountRepaymentRequest'>;
export type CreditAccountRepaymentResponse = Schema<'CreditAccountRepaymentResponse'>;
export type CreditAccountPayoutRequest = Schema<'CreditAccountPayoutRequest'>;
export type CreditAccountPayoutResponse = Schema<'CreditAccountPayoutResponse'>;
export type PayoffQuoteResponse = Schema<'PayoffQuoteResponse'>;
export type CreditAccountClosingRequest = Schema<'CreditAccountClosingRequest'>;
export type CreditAccountClosingResponse = Schema<'CreditAccountClosingResponse'>;
export type CreditLimitReductionRequest = Schema<'CreditLimitReductionRequest'>;
export type CreditStatementResponse = Schema<'CreditStatementResponse'>;
export type PagedCreditStatements = Schema<'PagedModelCreditStatementResponse'>;
export type PagedTransactions = Schema<'PagedModelTransactionHistoryItem'>;

export const creditAccountsApi = {
  list: (query?: { page?: number; size?: number; sort?: string }) =>
    apiRequest<PagedCreditAccounts>('/api/credit-accounts', {
      method: 'GET',
      query,
    }),

  get: (accountNumber: string) =>
    apiRequest<CreditAccountResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}`,
      { method: 'GET' },
    ),

  listTransactions: (
    accountNumber: string,
    query?: {
      type?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: number;
      size?: number;
      sort?: string;
    },
  ) =>
    apiRequest<PagedTransactions>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/transactions`,
      { method: 'GET', query },
    ),

  listStatements: (
    accountNumber: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedCreditStatements>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/statements`,
      { method: 'GET', query },
    ),

  getStatement: (statementReference: string) =>
    apiRequest<CreditStatementResponse>(
      `/api/credit-statements/${encodeURIComponent(statementReference)}`,
      { method: 'GET' },
    ),

  listStatementLines: (
    statementReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedTransactions>(
      `/api/credit-statements/${encodeURIComponent(statementReference)}/lines`,
      { method: 'GET', query },
    ),

  repay: (
    accountNumber: string,
    body: CreditAccountRepaymentRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CreditAccountRepaymentResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/repayments`,
      { method: 'POST', body, idempotencyKey },
    ),

  payout: (
    accountNumber: string,
    body: CreditAccountPayoutRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CreditAccountPayoutResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/payouts`,
      { method: 'POST', body, idempotencyKey },
    ),

  createPayoffQuote: (accountNumber: string) =>
    apiRequest<PayoffQuoteResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/payoff-quotes`,
      { method: 'POST' },
    ),

  close: (
    accountNumber: string,
    body: CreditAccountClosingRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CreditAccountClosingResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/close`,
      { method: 'POST', body, idempotencyKey },
    ),

  lowerCreditLimit: (
    accountNumber: string,
    body: CreditLimitReductionRequest,
  ) =>
    apiRequest<CreditAccountResponse>(
      `/api/credit-accounts/${encodeURIComponent(accountNumber)}/credit-limit`,
      { method: 'PUT', body },
    ),
};
