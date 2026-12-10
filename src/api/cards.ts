import { apiRequest } from './client';
import type { Schema } from './types';

export type DebitCardRetrieveResponse = Schema<'DebitCardRetrieveResponse'>;
export type DebitCardIssueResponse = Schema<'DebitCardIssueResponse'>;
export type PagedDebitCards = Schema<'PagedModelDebitCardRetrieveResponse'>;

export type CreditCardRetrieveResponse = Schema<'CreditCardRetrieveResponse'>;
export type CreditCardIssueRequest = Schema<'CreditCardIssueRequest'>;
export type CreditCardIssueResponse = Schema<'CreditCardIssueResponse'>;
export type CreditCardTermsResponse = Schema<'CreditCardTermsResponse'>;
export type CreditCardCurrencyTermsResponse =
  Schema<'CreditCardCurrencyTermsResponse'>;
export type PagedCreditCards = Schema<'PagedModelCreditCardRetrieveResponse'>;

export type CardSpendingLimitsUpdateRequest = Schema<'CardSpendingLimitsUpdateRequest'>;
export type CreditCardRepaymentRequest = Schema<'CreditCardRepaymentRequest'>;
export type CreditCardRepaymentResponse = Schema<'CreditCardRepaymentResponse'>;
export type CreditCardPayoutRequest = Schema<'CreditCardPayoutRequest'>;
export type CreditCardPayoutResponse = Schema<'CreditCardPayoutResponse'>;
export type PayoffQuoteResponse = Schema<'PayoffQuoteResponse'>;
export type CreditCardClosingRequest = Schema<'CreditCardClosingRequest'>;
export type CreditCardClosingResponse = Schema<'CreditCardClosingResponse'>;

export type CreditStatementResponse = Schema<'CreditStatementResponse'>;
export type PagedCreditStatements = Schema<'PagedModelCreditStatementResponse'>;
export type PagedTransactions = Schema<'PagedModelTransactionHistoryItem'>;

export type CardPurchaseRequest = Schema<'CardPurchaseRequest'>;
export type CardAuthorizationResponse = Schema<'CardAuthorizationResponse'>;
export type CardAuthorizationListItem = Schema<'CardAuthorizationListItem'>;
export type PagedAuthorizations = Schema<'PagedModelCardAuthorizationListItem'>;
export type CardCaptureRequest = Schema<'CardCaptureRequest'>;
export type CardCaptureResponse = Schema<'CardCaptureResponse'>;
export type MerchantCardAuthorizationResponse = Schema<'MerchantCardAuthorizationResponse'>;
export type CardRefundResponse = Schema<'CardRefundResponse'>;

export const cardsApi = {
  // Debit cards
  listDebitCards: (query?: { page?: number; size?: number; status?: string[] }) =>
    apiRequest<PagedDebitCards>('/api/debit-cards', { method: 'GET', query }),

  issueDebitCard: (accountNumber: string, idempotencyKey: string) =>
    apiRequest<DebitCardIssueResponse>(
      `/api/debit-cards/${encodeURIComponent(accountNumber)}`,
      { method: 'POST', idempotencyKey },
    ),

  updateDebitCardStatus: (cardReference: string, status: string) =>
    apiRequest<DebitCardRetrieveResponse>(
      `/api/debit-cards/${encodeURIComponent(cardReference)}/status/${encodeURIComponent(status)}`,
      { method: 'PATCH' },
    ),

  updateDebitCardLimits: (
    cardReference: string,
    body: CardSpendingLimitsUpdateRequest,
  ) =>
    apiRequest<DebitCardRetrieveResponse>(
      `/api/debit-cards/${encodeURIComponent(cardReference)}/spending-limits`,
      { method: 'PUT', body },
    ),

  // Credit cards
  listCreditCards: (query?: { page?: number; size?: number; status?: string[] }) =>
    apiRequest<PagedCreditCards>('/api/credit-cards', { method: 'GET', query }),

  getCreditCardTerms: () =>
    apiRequest<CreditCardTermsResponse>('/api/credit-cards/terms', {
      method: 'GET',
    }),

  getCreditCard: (cardReference: string) =>
    apiRequest<CreditCardRetrieveResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}`,
      { method: 'GET' },
    ),

  listCreditCardTransactions: (
    cardReference: string,
    query?: { page?: number; size?: number; sort?: string },
  ) =>
    apiRequest<PagedTransactions>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/transactions`,
      { method: 'GET', query },
    ),

  issueCreditCard: (body: CreditCardIssueRequest, idempotencyKey: string) =>
    apiRequest<CreditCardIssueResponse>('/api/credit-cards', {
      method: 'POST',
      body,
      idempotencyKey,
    }),

  updateCreditCardStatus: (cardReference: string, status: string) =>
    apiRequest<CreditCardRetrieveResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/status/${encodeURIComponent(status)}`,
      { method: 'PATCH' },
    ),

  updateCreditCardLimits: (
    cardReference: string,
    body: CardSpendingLimitsUpdateRequest,
  ) =>
    apiRequest<CreditCardRetrieveResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/spending-limits`,
      { method: 'PUT', body },
    ),

  repayCreditCard: (
    cardReference: string,
    body: CreditCardRepaymentRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CreditCardRepaymentResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/repayments`,
      { method: 'POST', body, idempotencyKey },
    ),

  payoutCreditCard: (
    cardReference: string,
    body: CreditCardPayoutRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CreditCardPayoutResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/payouts`,
      { method: 'POST', body, idempotencyKey },
    ),

  createCreditCardPayoffQuote: (cardReference: string) =>
    apiRequest<PayoffQuoteResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/payoff-quotes`,
      { method: 'POST' },
    ),

  closeCreditCard: (
    cardReference: string,
    body: CreditCardClosingRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CreditCardClosingResponse>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/close`,
      { method: 'POST', body, idempotencyKey },
    ),

  listCreditStatements: (
    cardReference: string,
    query?: { page?: number; size?: number },
  ) =>
    apiRequest<PagedCreditStatements>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/statements`,
      { method: 'GET', query },
    ),

  listCreditStatementLines: (
    cardReference: string,
    statementReference: string,
    query?: { page?: number; size?: number },
  ) =>
    apiRequest<PagedTransactions>(
      `/api/credit-cards/${encodeURIComponent(cardReference)}/statements/${encodeURIComponent(statementReference)}/lines`,
      { method: 'GET', query },
    ),

  // Payments & authorizations
  createCardPayment: (
    cardReference: string,
    body: CardPurchaseRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CardAuthorizationResponse>(
      `/api/cards/${encodeURIComponent(cardReference)}/payments`,
      { method: 'POST', body, idempotencyKey },
    ),

  listAuthorizations: (query?: Record<string, string | number | undefined>) =>
    apiRequest<PagedAuthorizations>('/api/card-authorizations', {
      method: 'GET',
      query,
    }),

  captureAuthorization: (
    merchantAccountNumber: string,
    authorizationReference: string,
    body: CardCaptureRequest,
    idempotencyKey: string,
  ) =>
    apiRequest<CardCaptureResponse>(
      `/api/accounts/${encodeURIComponent(merchantAccountNumber)}/card-authorizations/${encodeURIComponent(authorizationReference)}/capture`,
      { method: 'POST', body, idempotencyKey },
    ),

  releaseAuthorization: (
    merchantAccountNumber: string,
    authorizationReference: string,
  ) =>
    apiRequest<MerchantCardAuthorizationResponse>(
      `/api/accounts/${encodeURIComponent(merchantAccountNumber)}/card-authorizations/${encodeURIComponent(authorizationReference)}/release`,
      { method: 'POST' },
    ),

  refundCardPurchase: (
    merchantAccountNumber: string,
    purchaseReference: string,
    idempotencyKey: string,
  ) =>
    apiRequest<CardRefundResponse>(
      `/api/accounts/${encodeURIComponent(merchantAccountNumber)}/card-refunds/${encodeURIComponent(purchaseReference)}`,
      { method: 'POST', idempotencyKey },
    ),
};
