# NeoBank Web

Dark-mode React + TypeScript web frontend for the **NeoBank** digital banking API. Built as the companion frontend to the [NeoBank Spring Boot backend](https://github.com/your-org/neobank) *(replace with your backend repository URL)*.

## Overview

NeoBank Web is a single-page banking application built against NeoBank's OpenAPI 3 specification (`openapi.json`). It covers the full customer lifecycle — public marketing showcase, email-verified onboarding, session security, multi-currency deposit accounts, virtual debit and credit cards, fixed-rate personal loans, unified transaction history, and a merchant checkout simulator — without hardcoded dashboard figures or client-side financial math shortcuts.

## Features

- **Public Landing Page (`/`)**: Animated dark-theme showcase with a 3D cursor-tilted debit/credit card stage, an interactive no-login product playground (live card freeze & spending limit controls, multi-currency FX preview with ticking lock timer, and animated double-entry ledger flow), cursor-spotlight feature cards, and an engineering proof strip. Respects `prefers-reduced-motion`.
- **Authentication & Session Security**:
  - Email-first signup (`/signup` → verification email → `/signup/complete?token=...`), login (`/login`), and password reset (`/forgot-password` → `/reset-password?token=...`).
  - 15-minute inactivity timeout matching the backend (`server.servlet.session.timeout: 15m`): tracks real API activity and tab visibility with zero background polling, displays a non-dismissible warning dialog with a live countdown at 14 minutes (**Stay signed in** or **Sign out**), and signs out cleanly at 15 minutes.
  - Active session management (`/security`): list active sessions, revoke individual sessions or all other sessions, and change password.
- **Multi-Currency Overview (`/dashboard`)**:
  - Single-row 4-column Available balance strip across `USD`, `EUR`, `GBP`, and `TRY` computed over all open accounts without summing across currencies, displaying Ledger balance whenever active holds exist.
  - Top 3 open accounts, quick Deposit / Withdraw / Transfer actions, and recent transaction feed.
- **Deposit & Credit Accounts (`/accounts`, `/credit-accounts/:cardReference`)**:
  - **Deposit accounts**: Current & Savings accounts (6 per page) with type filters, open/freeze/unfreeze/close flows, an unfiltered per-account transactions drawer triggered by clicking an account number, and a nested Savings Interest Rates sheet showing tiered APY schedules and accrued interest.
  - **Money movement**: Deposit, Withdrawal, and Transfer modals with automatic `POST /api/fx/rate-locks` creation, `expiresAt`-driven countdown pills, and converted amount previews on cross-currency operations.
  - **Credit accounts**: Dedicated tab (4 per page) with **Active**, **Blocked card**, and **Closed** filters, plus a full Credit Account view (`/credit-accounts/:cardReference`) showing amount owed, credit balance, available credit, APR, unfiltered card transactions, monthly statements and statement lines, repayments, surplus payouts, and payoff-quote-backed account closing.
- **Virtual Debit & Credit Cards (`/cards`, `/cards/all`)**:
  - Interactive virtual card artwork with distinct states (`INACTIVE` activation CTA, `FROZEN` blurred background art with crisp Unfreeze switch, `BLOCKED` / `CLOSED` grayscale with destructive confirmation modals).
  - Post-issuance **Activate now** modal and a calm 1-line pending-activation banner when inactive cards exist.
  - Credit card terms preview (`GET /api/credit-cards/terms`) inside the Issue Credit Card modal before submitting.
  - Dedicated **All cards** page (`/cards/all`) with server-side pagination (4 cards per page) and server-backed status sub-filters (`All`, `Active`, `Frozen / Inactive`, `Blocked / Closed`).
  - Underlying credit-account actions (`Repay`, `Payout`, `Statements`, `Close`) remain accessible even when the plastic/virtual card is permanently `BLOCKED`.
- **Personal Loans (`/loans`, `/loans/:loanReference`)**:
  - Paginated loan cards (6 per page) with status indicators (`Active`, `Overdue`, `Paid off`) and principal-repaid progress bars.
  - Apply Loan modal powered by `GET /api/loans/terms` (currency min/max principal, term range, max active loans, APR bands) and debounced `GET /api/loans/preview` (fixed APR, regular monthly installment, last installment when different, total interest, total repaid).
  - Installment schedule table with per-row status indicators (`Paid`, `Due`, `Overdue`, `Scheduled`) and clickable paid installments (when `repaymentTransactionReference` is present) opening the transaction detail drawer.
  - Manual repayment modal showing exact `dueAndOverdueAmount` and `dueOverdueAndCurrentAmount` totals (disabling zero-amount scopes), repayment account switching, and `expiresAt`-driven early payoff quotes.
- **Transactions, Pending Holds & Merchant Console (`/transactions`, `/merchant`)**:
  - Unified, filterable, server-paginated transaction history with open/closed account status dots and a slide-over `TransactionDetailDrawer` covering transfers, FX snapshots, card purchases/refunds, loan installments/payoffs, credit statement charges, and savings interest tiers.
  - Dedicated **Pending holds** tab (`/transactions?tab=holds`) showing read-only cardholder `DEBIT` authorizations with card status indicators and plain-date expiry.
  - Dedicated **Merchant** console (`/merchant`) for simulating card purchases and managing incoming `CREDIT` authorizations (showing each row's `merchantAccountNumber` and open/closed status, with direct `Capture`, `Release`, and `Refund` actions automatically hidden for closed accounts).

## Architecture & Engineering Highlights

- **OpenAPI-driven TypeScript contract**: `openapi.json` is the single source of truth for endpoints, request/response schemas, query parameters, and errors. `npm run api:types` runs `openapi-typescript` to generate `src/api/schema.d.ts`, which all domain API modules (`src/api/*.ts`) consume.
- **Same-origin cookie sessions + CSRF via Vite proxy**: `vite.config.ts` proxies `/api` to `http://localhost:8080`, so `NEOBANK_SESSION` (`HttpOnly`) and `XSRF-TOKEN` cookies work same-origin without CORS workarounds. `src/api/client.ts` sends `credentials: "include"`, ensures `GET /api/auth/csrf` has been fetched before any mutating request, attaches `X-XSRF-TOKEN`, and automatically refreshes a stale CSRF token once on `403` while preserving the `Idempotency-Key`.
- **Idempotency & retry safety**:
  - `useIdempotencyKey` generates a 32-character lowercase hex `Idempotency-Key` via `crypto.getRandomValues`.
  - Network failures and `503` responses with `Retry-After` lock the form to the same key so retrying replays an already-succeeded payment or returns a definitive `4xx` — retries remain enabled even after an FX rate lock or payoff quote expires.
  - `503` **with `Retry-After`** retries at most once quietly (no countdown); `503` **without `Retry-After`** (e.g. FX provider unavailable) fails immediately without locking the form; visible retry countdowns appear only on `429`.
  - RFC 9457 `ProblemDetail` responses (`title`, `detail`, `errors`) map field errors inline under inputs and surface general errors via alerts or Sonner toasts.
  - Multi-account forms require explicit account selection whenever more than one eligible account exists.
- **Formatting & timezone safety**:
  - All monetary figures and numeric columns use `tabular-nums` and `Intl.NumberFormat('en-US', { style: 'currency', currency })`.
  - Date-only fields (`YYYY-MM-DD`, such as statement dates and installment due dates) are split and formatted in `UTC` so they never shift by a day in western timezones; event timestamps render in the browser's local timezone.
  - `ExpiryCountdownPill` formats durations `>= 1h` as `Xh Ym` and `< 1h` as `MM:SS`.

## Tech Stack

- **Core:** React 19, TypeScript 5.8, Vite 7
- **Styling & UI:** Tailwind CSS v4, shadcn/ui (Radix UI primitives), Plus Jakarta Sans (`@fontsource/plus-jakarta-sans`), `lucide-react`, `sonner`
- **Data & Routing:** TanStack Query (`@tanstack/react-query`), React Router v7
- **Motion & Charts:** Framer Motion, Recharts
- **API Types:** `openapi-typescript`

## Project Structure

```text
neobank-web/
├── openapi.json                   # Authoritative OpenAPI 3 contract from NeoBank backend
├── vite.config.ts                 # Vite config with /api -> http://localhost:8080 proxy
├── .agents/rules/design.md        # Visual design system, UX & retry/idempotency rules
└── src/
    ├── api/                       # Typed API client, schema.d.ts, and domain modules
    │   ├── client.ts              # Fetch wrapper (CSRF, 403 refresh, 503/429/401, activity bus)
    │   ├── schema.d.ts            # Generated from openapi.json via npm run api:types
    │   └── auth.ts | accounts.ts | cards.ts | loans.ts | transactions.ts
    ├── auth/                      # AuthContext (session state) & route guards
    ├── hooks/                     # useIdempotencyKey
    ├── lib/                       # Currency/date formatters, enum-to-label maps, cn helper
    ├── components/
    │   ├── accounts/              # Deposit/withdrawal/transfer, open/close, transactions sheet
    │   ├── cards/                 # Virtual card art, panels, activation, limits, merchant modals
    │   ├── landing/               # 3D card stage, interactive playground, spotlight bento, proof
    │   ├── loans/                 # Loan apply/preview, repayment, payoff modals & status indicators
    │   ├── transactions/          # TransactionDetailDrawer (all detail types)
    │   ├── ui/                    # shadcn/ui primitives (dark-theme styled)
    │   └── AppShell.tsx | SessionTimeoutWarning.tsx | ExpiryCountdownPill.tsx | ...
    └── pages/                     # Landing, Auth pages, Dashboard, Accounts, CreditAccount,
                                   # Cards, AllCards, Loans, LoanDetail, Transactions, Merchant, Security
```

## Running Locally

### Prerequisites

- **Node.js 20+** and **npm 10+**
- **NeoBank Spring Boot backend** running locally at `http://localhost:8080` (with its Docker Compose dependencies — PostgreSQL, Redis, and Mailpit for signup/password-reset verification emails)

### 1. Start the backend

From the NeoBank backend repository:

```bash
docker compose up -d
./gradlew bootRun
```

Mailpit captures outgoing verification and password-reset emails locally (typically at `http://localhost:8025`).

### 2. Install dependencies & start the frontend

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api/*` requests directly to `http://localhost:8080`.

### 3. Regenerating API types after backend changes

When the backend OpenAPI contract changes, download the updated spec and regenerate `src/api/schema.d.ts`:

```bash
curl -s http://localhost:8080/v3/api-docs -o openapi.json
npm run api:types
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `5173` with `/api` proxy |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle into `dist/` |
| `npm run preview` | Serve the production `dist/` build locally |
| `npm run api:types` | Regenerate `src/api/schema.d.ts` from `openapi.json` |
