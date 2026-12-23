import { apiRequest } from './client';
import type { Schema } from './types';
import type { LoginRequest } from './auth';
import type { AccountResponse } from './accounts';
import type {
  CreditAccountResponse,
  CreditStatementResponse,
  PagedCreditAccounts,
  PagedCreditStatements,
} from './creditAccounts';
import type {
  DebitCardRetrieveResponse,
  CreditCardRetrieveResponse,
  PagedDebitCards,
  PagedCreditCards,
} from './cards';
import type {
  LoanResponse,
  PagedLoans,
  PagedInstallments,
} from './loans';
import type { PagedTransactions } from './transactions';
import type { PagedAuditEvents } from './audit';

export type AdminApplicationResponse = Schema<'AdminApplicationResponse'>;
export type PagedAdminApplications = Schema<'PagedModelAdminApplicationResponse'>;
export type ApplicationApprovalRequest = Schema<'ApplicationApprovalRequest'>;
export type ApplicationDeclineRequest = Schema<'ApplicationDeclineRequest'>;
export type AdminCustomerResponse = Schema<'AdminCustomerResponse'>;
export type PagedAdminCustomers = Schema<'PagedModelAdminCustomerResponse'>;
export type CreditHistoryResponse = Schema<'CreditHistoryResponse'>;
export type LoanCreditHistoryResponse = Schema<'LoanCreditHistoryResponse'>;
export type CreditAccountCreditHistoryResponse =
  Schema<'CreditAccountCreditHistoryResponse'>;
export type AccountCashFlowResponse = Schema<'AccountCashFlowResponse'>;
export type MonthlyCashFlowResponse = Schema<'MonthlyCashFlowResponse'>;
export type MoneySummaryResponse = Schema<'MoneySummaryResponse'>;
export type InternalAccountResponse = Schema<'InternalAccountResponse'>;
export type InternalAccountEntryResponse =
  Schema<'InternalAccountEntryResponse'>;
export type PagedInternalAccountEntries =
  Schema<'PagedModelInternalAccountEntryResponse'>;
export type BankTransactionSummaryResponse =
  Schema<'BankTransactionSummaryResponse'>;
export type PagedBankTransactions =
  Schema<'PagedModelBankTransactionSummaryResponse'>;
export type BankTransactionResponse = Schema<'BankTransactionResponse'>;
export type LedgerEntryResponse = Schema<'LedgerEntryResponse'>;
export type OutboxStatusResponse = Schema<'OutboxStatusResponse'>;
export type DeadLettersResponse = Schema<'DeadLettersResponse'>;
export type DeadLettersRetryResponse = Schema<'DeadLettersRetryResponse'>;
export type ScheduledJobResponse = Schema<'ScheduledJobResponse'>;
export type JobRunResponse = Schema<'JobRunResponse'>;
export type PagedJobRuns = Schema<'PagedModelJobRunResponse'>;

export interface ActuatorHealthComponent {
  status?: string;
  details?: Record<string, unknown>;
}

export interface ActuatorHealthResponse {
  status?: string;
  components?: Record<string, ActuatorHealthComponent>;
}

export interface ActuatorInfoResponse {
  build?: {
    artifact?: string;
    name?: string;
    version?: string;
    time?: string;
    group?: string;
  };
  git?: {
    branch?: string;
    commit?: {
      id?: string;
      time?: string;
    };
  };
  [key: string]: unknown;
}

export const adminApi = {
  // Auth
  login: (body: LoginRequest) =>
    apiRequest<void>('/api/admin/auth/login', {
      method: 'POST',
      body,
      skipUnauthorizedHandler: true,
    }),

  // Applications
  listApplications: (query?: {
    kind?: string;
    status?: string;
    customerReference?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) =>
    apiRequest<PagedAdminApplications>('/api/admin/applications', {
      method: 'GET',
      query,
    }),

  getApplication: (applicationReference: string) =>
    apiRequest<AdminApplicationResponse>(
      `/api/admin/applications/${encodeURIComponent(applicationReference)}`,
      { method: 'GET' },
    ),

  approveApplication: (
    applicationReference: string,
    body?: ApplicationApprovalRequest,
  ) =>
    apiRequest<AdminApplicationResponse>(
      `/api/admin/applications/${encodeURIComponent(applicationReference)}/approve`,
      { method: 'POST', body: body ?? {} },
    ),

  declineApplication: (
    applicationReference: string,
    body: ApplicationDeclineRequest,
  ) =>
    apiRequest<AdminApplicationResponse>(
      `/api/admin/applications/${encodeURIComponent(applicationReference)}/decline`,
      { method: 'POST', body },
    ),

  // Customers (read-only inspector)
  searchCustomers: (query?: {
    query?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) =>
    apiRequest<PagedAdminCustomers>('/api/admin/customers', {
      method: 'GET',
      query,
    }),

  getCustomer: (customerReference: string) =>
    apiRequest<AdminCustomerResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}`,
      { method: 'GET' },
    ),

  getCustomerAccounts: (customerReference: string) =>
    apiRequest<AccountResponse[]>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/accounts`,
      { method: 'GET' },
    ),

  getCustomerCreditAccounts: (
    customerReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedCreditAccounts>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-accounts`,
      { method: 'GET', query },
    ),

  getCustomerCreditAccountStatements: (
    customerReference: string,
    accountNumber: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedCreditStatements>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-accounts/${encodeURIComponent(accountNumber)}/statements`,
      { method: 'GET', query },
    ),

  getCustomerCreditStatement: (
    customerReference: string,
    statementReference: string,
  ) =>
    apiRequest<CreditStatementResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-statements/${encodeURIComponent(statementReference)}`,
      { method: 'GET' },
    ),

  getCustomerCreditStatementLines: (
    customerReference: string,
    statementReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedTransactions>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-statements/${encodeURIComponent(statementReference)}/lines`,
      { method: 'GET', query },
    ),

  getCustomerDebitCards: (
    customerReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedDebitCards>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/debit-cards`,
      { method: 'GET', query },
    ),

  getCustomerDebitCard: (customerReference: string, cardReference: string) =>
    apiRequest<DebitCardRetrieveResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/debit-cards/${encodeURIComponent(cardReference)}`,
      { method: 'GET' },
    ),

  getCustomerCreditCards: (
    customerReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedCreditCards>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-cards`,
      { method: 'GET', query },
    ),

  getCustomerCreditCard: (customerReference: string, cardReference: string) =>
    apiRequest<CreditCardRetrieveResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-cards/${encodeURIComponent(cardReference)}`,
      { method: 'GET' },
    ),

  getCustomerCreditAccount: (
    customerReference: string,
    accountNumber: string,
  ) =>
    apiRequest<CreditAccountResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-accounts/${encodeURIComponent(accountNumber)}`,
      { method: 'GET' },
    ),

  getCustomerLoans: (
    customerReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedLoans>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/loans`,
      { method: 'GET', query },
    ),

  getCustomerLoan: (customerReference: string, loanReference: string) =>
    apiRequest<LoanResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/loans/${encodeURIComponent(loanReference)}`,
      { method: 'GET' },
    ),

  getCustomerLoanInstallments: (
    customerReference: string,
    loanReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedInstallments>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/loans/${encodeURIComponent(loanReference)}/installments`,
      { method: 'GET', query },
    ),

  getCustomerTransactions: (
    customerReference: string,
    query?: {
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
    },
  ) =>
    apiRequest<PagedTransactions>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/transactions`,
      { method: 'GET', query },
    ),

  getCustomerCreditHistory: (customerReference: string) =>
    apiRequest<CreditHistoryResponse>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/credit-history`,
      { method: 'GET' },
    ),

  getCustomerCashFlow: (customerReference: string) =>
    apiRequest<AccountCashFlowResponse[]>(
      `/api/admin/customers/${encodeURIComponent(customerReference)}/cash-flow`,
      { method: 'GET' },
    ),

  // Finance
  getMoneySummary: (query: { from: string; to: string }) =>
    apiRequest<MoneySummaryResponse[]>('/api/admin/money-summary', {
      method: 'GET',
      query,
    }),

  listInternalAccounts: () =>
    apiRequest<InternalAccountResponse[]>('/api/admin/internal-accounts', {
      method: 'GET',
    }),

  listInternalAccountEntries: (
    purpose: string,
    currency: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedInternalAccountEntries>(
      `/api/admin/internal-accounts/${encodeURIComponent(purpose)}/${encodeURIComponent(currency)}/entries`,
      { method: 'GET', query },
    ),

  listTransactions: (query?: {
    type?: string;
    status?: string;
    requestedCurrency?: string;
    dateFrom?: string;
    dateTo?: string;
    customerReference?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) =>
    apiRequest<PagedBankTransactions>('/api/admin/transactions', {
      method: 'GET',
      query,
    }),

  getTransaction: (transactionReference: string) =>
    apiRequest<BankTransactionResponse>(
      `/api/admin/transactions/${encodeURIComponent(transactionReference)}`,
      { method: 'GET' },
    ),

  // Audit log
  listAuditEvents: (query?: {
    customerReference?: string;
    adminEmail?: string;
    eventType?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) =>
    apiRequest<PagedAuditEvents>('/api/admin/audit-events', {
      method: 'GET',
      query,
    }),

  // Operations (Note: /api/admin/outbox is NOT audit-logged)
  getOutbox: (options?: { skipUnauthorizedHandler?: boolean }) =>
    apiRequest<OutboxStatusResponse>('/api/admin/outbox', {
      method: 'GET',
      skipUnauthorizedHandler: options?.skipUnauthorizedHandler,
    }),

  getDeadLetters: () =>
    apiRequest<DeadLettersResponse>('/api/admin/dead-letters', {
      method: 'GET',
    }),

  retryDeadLetters: () =>
    apiRequest<DeadLettersRetryResponse>('/api/admin/dead-letters/retry', {
      method: 'POST',
    }),

  listJobs: () =>
    apiRequest<ScheduledJobResponse[]>('/api/admin/jobs', {
      method: 'GET',
    }),

  listJobRuns: (
    job: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedJobRuns>(
      `/api/admin/jobs/${encodeURIComponent(job)}/runs`,
      { method: 'GET', query },
    ),

  // Actuator endpoints (proxied via Vite / Vercel)
  getActuatorHealth: async (): Promise<ActuatorHealthResponse> => {
    const res = await fetch('/actuator/health', {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok && res.status !== 503) {
      throw new Error(`Health check returned ${res.status}`);
    }
    return (await res.json()) as ActuatorHealthResponse;
  },

  getActuatorInfo: async (): Promise<ActuatorInfoResponse> => {
    const res = await fetch('/actuator/info', {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Actuator info returned ${res.status}`);
    }
    return (await res.json()) as ActuatorInfoResponse;
  },
};
