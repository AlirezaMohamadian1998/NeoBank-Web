import { apiRequest } from './client';
import type { Schema } from './types';

export type TransactionHistoryItem = Schema<'TransactionHistoryItem'>;
export type PagedTransactions = Schema<'PagedModelTransactionHistoryItem'>;
export type TransactionDetailResponse = Schema<'TransactionDetailResponse'>;

export interface TransactionFilterParams {
  accountNumber?: string;
  type?: string;
  direction?: string;
  requestedCurrency?: string;
  dateFrom?: string;
  dateTo?: string;
  appliedMin?: number;
  appliedMax?: number;
  page?: number;
  size?: number;
  sort?: string;
}

export const transactionsApi = {
  list: (params: TransactionFilterParams = {}) =>
    apiRequest<PagedTransactions>('/api/transactions', {
      method: 'GET',
      query: params as Record<string, string | number | undefined>,
    }),

  getDetail: (transactionReference: string) =>
    apiRequest<TransactionDetailResponse>(
      `/api/transactions/${encodeURIComponent(transactionReference)}`,
      { method: 'GET' },
    ),
};
