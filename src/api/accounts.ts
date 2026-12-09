import { apiRequest } from './client';
import type { Schema } from './types';

export type AccountResponse = Schema<'AccountResponse'>;
export type CreateAccountRequest = Schema<'CreateAccountRequest'>;
export type AccountClosingRequest = Schema<'AccountClosingRequest'>;
export type AccountClosingResponse = Schema<'AccountClosingResponse'>;
export type SavingsInterestRateResponse = Schema<'SavingsInterestRateResponse'>;
export type DepositRequest = Schema<'DepositRequest'>;
export type DepositResponse = Schema<'DepositResponse'>;
export type WithdrawalRequest = Schema<'WithdrawalRequest'>;
export type WithdrawalResponse = Schema<'WithdrawalResponse'>;
export type TransferRequest = Schema<'TransferRequest'>;
export type TransferResponse = Schema<'TransferResponse'>;
export type FxRateLockResponse = Schema<'FxRateLockResponse'>;
export type TransactionHistoryItem = Schema<'TransactionHistoryItem'>;
export type PagedTransactions = Schema<'PagedModelTransactionHistoryItem'>;

export const accountsApi = {
  list: () =>
    apiRequest<AccountResponse[]>('/api/accounts', {
      method: 'GET',
    }),

  get: (accountNumber: string) =>
    apiRequest<AccountResponse>(`/api/accounts/${encodeURIComponent(accountNumber)}`, {
      method: 'GET',
    }),

  create: (body: CreateAccountRequest) =>
    apiRequest<AccountResponse>('/api/accounts', {
      method: 'POST',
      body,
    }),

  freeze: (accountNumber: string) =>
    apiRequest<AccountResponse>(
      `/api/accounts/${encodeURIComponent(accountNumber)}/freeze`,
      { method: 'POST' },
    ),

  unfreeze: (accountNumber: string) =>
    apiRequest<AccountResponse>(
      `/api/accounts/${encodeURIComponent(accountNumber)}/unfreeze`,
      { method: 'POST' },
    ),

  close: (
    accountNumber: string,
    body: AccountClosingRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<AccountClosingResponse>(
      `/api/accounts/${encodeURIComponent(accountNumber)}/close`,
      {
        method: 'POST',
        body,
        idempotencyKey,
      },
    ),

  deposit: (
    accountNumber: string,
    body: DepositRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<DepositResponse>(
      `/api/accounts/${encodeURIComponent(accountNumber)}/deposits`,
      {
        method: 'POST',
        body,
        idempotencyKey,
      },
    ),

  withdraw: (
    accountNumber: string,
    body: WithdrawalRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<WithdrawalResponse>(
      `/api/accounts/${encodeURIComponent(accountNumber)}/withdrawals`,
      {
        method: 'POST',
        body,
        idempotencyKey,
      },
    ),

  transfer: (
    sourceAccountNumber: string,
    body: TransferRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<TransferResponse>(
      `/api/accounts/${encodeURIComponent(sourceAccountNumber)}/transfers`,
      {
        method: 'POST',
        body,
        idempotencyKey,
      },
    ),

  listSavingsRates: () =>
    apiRequest<SavingsInterestRateResponse[]>('/api/savings/interest-rates', {
      method: 'GET',
    }),

  createFxRateLock: (base: string) =>
    apiRequest<FxRateLockResponse>('/api/fx/rate-locks', {
      method: 'POST',
      query: { base },
    }),

  listTransactions: (query?: Record<string, string | number | undefined>) =>
    apiRequest<PagedTransactions>('/api/transactions', {
      method: 'GET',
      query,
    }),
};
