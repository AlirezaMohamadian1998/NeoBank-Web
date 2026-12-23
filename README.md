# NeoBank Web

Dark-mode React + TypeScript web frontend for the **NeoBank** core-banking API, built as a full-stack systems-engineering portfolio project alongside the [NeoBank Spring Boot backend](https://github.com/AlirezaMohamadian1998/NeoBank). All funds, cards, accounts, and transactions are simulated.

## Overview

NeoBank Web is a single-page application driven by NeoBank's OpenAPI 3 specification (`openapi.json` — 111 endpoints). It serves three cohesive experiences from one codebase:

1. **Portfolio & Architecture Showcase (`/`)** — Interactive overview of the system's architecture, live product playground, and guided entry points into both portals.
2. **Customer Portal (`/dashboard`, `/accounts`, `/cards`, `/applications`, `/loans`, `/transactions`, `/inbox`, `/merchant`, `/security`)** — Full retail banking lifecycle with multi-currency deposit accounts, separate credit accounts and cards, underwriting-backed applications, fixed-schedule loans, in-app notifications, a merchant checkout simulator, and a personal audit trail.
3. **Admin Console (`/admin/*`)** — Role-separated operations and underwriting portal for reviewing applications with credit history and per-account cash flow (last 12 months plus the current month, or since opening), inspecting customers read-only, reviewing bank finance and double-entry ledger postings, auditing events, and monitoring Actuator health, outbox lag, Kafka dead letters, and scheduled jobs.

## Features

### Public Portfolio & Landing Page (`/`)
- Portfolio framing by Alireza Mohamadian with an explicit simulated-money notice and direct links to the **Customer Portal**, **Admin Console**, and both GitHub repositories ([NeoBank](https://github.com/AlirezaMohamadian1998/NeoBank) and [NeoBank-Web](https://github.com/AlirezaMohamadian1998/NeoBank-Web)).
- 3D cursor-tilted debit/credit card stage (`HeroCardStage`), no-login interactive playground (`InteractivePlayground`: live card freeze & spending limit controls, multi-currency FX preview with ticking lock timer, animated double-entry ledger flow), system topology & engineering spotlight (`ArchitectureShowcase`), cursor-spotlight feature grid (`SpotlightBento`), verified engineering metrics (`EngineeringProof`: 111 OpenAPI endpoints, 15 ADRs, 11 ShedLock scheduled jobs, 4 native currencies, 0 unbalanced postings), and a Customer vs. Admin exploration guide. Respects `prefers-reduced-motion`.

### Authentication, Role Separation & Security
- **Customer onboarding & auth:** Email-first signup (`/signup` → verification email → `/signup/complete?token=...` with backend-aligned `fullName` validation), login (`/login`), and password reset (`/forgot-password` → `/reset-password?token=...`), all with accessible show/hide password toggles that start hidden and reset to hidden on submit.
- **Strict Customer vs. Admin role separation & origin isolation:** Admin sessions authenticate at `/admin/login` (`POST /api/admin/auth/login`). Optional `VITE_ADMIN_ORIGIN` and `VITE_CUSTOMER_ORIGIN` environment variables isolate the Customer Portal and Admin Console onto separate origins (e.g. `http://localhost:5173` and `http://127.0.0.1:5173` locally) so both roles can stay signed in simultaneously in the same browser with isolated cookies. When unset, both portals fall back to running on the same origin. Startup probing uses `GET /api/admin/outbox` on the Admin origin (or after a `403` from `GET /api/customers/me` on a shared origin) so session checks never pollute the Audit Log.
- **Outage resilience on session checks:** If the startup session check fails due to a network error or `5xx` outage, protected customer and admin routes stay on the current URL and display a `"Can't reach the server"` screen with a **Try again** button instead of redirecting to login. Only genuine unauthenticated responses redirect to login, while public landing, login, and signup routes remain accessible during an outage.
- **Cross-tab 15-minute inactivity timeout (`SessionTimeoutWarning`):** Tracks real API activity and tab `visibilitychange` with zero background polling, syncing the last activity timestamp across tabs via `localStorage` and `storage` events (falling back to per-tab tracking when unavailable) so an idle tab never signs out an active tab. Re-checks the shared timestamp right before warning at 14 minutes and before signing out at 15 minutes; activity in any tab clears warnings in other tabs. **Stay signed in** calls `GET /api/customers/me` for customers or `GET /api/admin/outbox` for admins; **Sign out** calls `POST /api/auth/logout`.
- **Security & Audit Log (`/security`):** Manage active sessions (revoke one or all other sessions), change password, and review the paginated personal **Activity & Audit Log** (`GET /api/customers/me/audit-events`) with human-readable labels, IP/user-agent metadata, and structured `from → to` change details.

### Multi-Currency Overview & Deposit / Credit Accounts
- **Overview (`/dashboard`):** Single-row 4-column Available balance strip (`USD`, `EUR`, `GBP`, `TRY`) aggregated across all open accounts without summing across currencies (displaying Ledger balance whenever active holds exist), top 3 open accounts (active first, then newest by `createdAt`), quick Deposit / Withdraw / Transfer actions, and recent transactions.
- **Deposit accounts (`/accounts`):** Current & Savings accounts (6 per page) with type filters, `closedAt` display on closed accounts, open/freeze/unfreeze/close flows (automatically including accrued savings interest in payout copy and cross-currency FX rate-lock checks even when the posted balance is zero), an unfiltered per-account transactions drawer (`AccountTransactionsSheet`), and a nested **Interest rates** sheet showing tiered APY schedules and accrued interest.
- **Money movement:** Deposit, Withdrawal, and Transfer modals with explicit account selection when multiple eligible accounts exist, automatic `POST /api/fx/rate-locks`, `expiresAt`-driven countdown pills, and converted previews on cross-currency transfers.
- **Credit accounts (`/accounts?tab=credit`, `/credit-accounts/:accountNumber`):** Separate from plastic/virtual cards (`GET /api/credit-accounts` and `GET /api/credit-accounts/{accountNumber}`). Shows amount owed, credit balance, available credit, credit limit, APR, next statement date, a unified **Change my limit** form (lowering applies immediately via `PUT /api/credit-accounts/{accountNumber}/credit-limit`; increasing submits a pending Application via `POST /api/credit-accounts/{accountNumber}/credit-limit-increases`), repayments, surplus payouts, payoff-quote-backed closing, unfiltered transactions, and monthly statements (`paymentsTowardStatement`, `paymentOutcome` badges, and expandable statement lines).

### Virtual Debit & Credit Cards (`/cards`, `/cards/all`)
- Top 2 `ACTIVE` debit and credit cards on `/cards` with smooth Framer Motion exit animations, a pending-activation banner when `INACTIVE` cards exist, and a dedicated post-issuance activation modal.
- Debit card issuance (`POST /api/accounts/{accountNumber}/debit-cards`), Credit Card application (`POST /api/credit-card-applications`) with live `GET /api/credit-cards/terms` preview, and **Replace card** (`POST /api/credit-cards/{cardReference}/replacement`) for `BLOCKED`/`CLOSED` cards on an open credit account.
- Dedicated **All cards** page (`/cards/all`) with server-side pagination (4/page) and status sub-filters (`All`, `Active`, `Frozen / Inactive`, `Blocked / Closed`).

### Customer Applications (`/applications`)
- Paginated list (`GET /api/applications`) filterable by kind (`Loan`, `Credit card`, `Credit limit increase`) and status (`Pending`, `Approved`, `Declined`, `Cancelled`, `Expired`).
- Displays requested terms, currency, expiry date, decline reasons, deep links to approved loans/credit accounts, and a confirmed **Cancel** action for `PENDING` applications.

### Personal Loans (`/loans`, `/loans/:loanReference`)
- Server-paged loan cards (6/page) with status indicators (`Active`, `Overdue`, `Paid off`) and principal-repaid progress bars.
- Apply modal submits `POST /api/loan-applications` backed by `GET /api/loans/terms` and debounced `GET /api/loans/preview` (fixed APR, regular/final installment, total interest, total repaid).
- Installment schedule displays responsive layouts (full table on desktop, stacked two-line rows on phones) with status indicators (`Paid`, `Due`, `Overdue`, `Scheduled`), `paidOn`, `daysLate`, and clickable paid installments (when `repaymentTransactionReference` is present) opening `TransactionDetailDrawer`.
- Manual repayment modal displays exact `dueAndOverdueAmount` and `dueOverdueAndCurrentAmount` totals, plus repayment account switching and `expiresAt`-driven early payoff quotes.

### Transactions, Card Authorizations, In-App Inbox & Merchant Console
- **Transactions & Card Authorizations (`/transactions`):** Filterable, server-paginated transaction history (with a collapsible **Filters** toggle and active-count badge on mobile, open/closed account status dots, and `TransactionDetailDrawer`), paired with a server-paginated **Card authorizations** tab (`?tab=holds`, 20 per page) showing cardholder `DEBIT` authorizations, card status dots, `purchaseRefunded` badges, muted unsigned `RELEASED`/`EXPIRED` amounts, plain-date expiry, and keyboard-accessible rows opening `AuthorizationDetailDrawer` (with clickable purchase links into `TransactionDetailDrawer`).
- **In-App Notifications & Inbox (`/inbox`):** Desktop bell button at the right end of the sidebar logo row (with a consistent `1–99` / `99+` unread badge, zero background polling) opening a click-only `@radix-ui/react-popover` panel with the latest 5 notifications, **Mark all read**, **See all** (`/inbox`), and keyboard-accessible in-place detail drawers (`TransactionDetailDrawer`, `AuthorizationDetailDrawer`, `StatementDetailDrawer`) or `/loans/:loanReference` deep links. On phones (`< md`), the top-bar bell links directly to `/inbox` with no popover panel, while `/inbox` provides full pagination, `All` / `Unread` filtering, per-item mark read, **Mark all read**, and UTC `dueDate` display.
- **Merchant Console (`/merchant`):** Incoming `CREDIT` authorizations (20/page) showing each row's `merchantAccountNumber` and open/closed status, muted unsigned `RELEASED`/`EXPIRED` amounts, a `purchaseRefunded` filter for captured sales, direct `Capture` / `Release` / `Refund` actions (hidden on closed accounts), and the **Simulate purchase** modal.

### Admin Console (`/admin/*`)
- **Applications Queue & Underwriting (`/admin/applications`, `/admin/applications/:applicationReference`):** Oldest-first `PENDING` queue with filters, side-by-side **Credit History** (with lazy-loaded installment/statement inspection drawers on late/overdue/missed counts) and **Cash flow, last 12 months** (lazy-loaded Recharts bar charts per currency + table covering 1–13 months from account opening with an `"Opened in ..."` note when fewer than 13 months and UTC month drilldowns to the customer's Transactions tab), Approve flow (with credit limit validation, suggested default limit hints, and `declinedAutomatically` handling), Decline flow with required customer-visible reason, and `409 Conflict` handling.
- **Customer Search & Read-Only Inspector (`/admin/customers`, `/admin/customers/:customerReference`):** Search customers and inspect Accounts, Cards, Loans (with schedules), Transactions (explicit Apply-gated filters synced to URL, opening `BankTransactionDrawer`), and Credit History & Cash Flow. Tab queries load strictly lazily so Audit Log entries reflect intentional admin reads.
- **Bank Finance (`/admin/finance`):** Three lazy tabs — **Money Summary** (date-filtered per-currency inflows, outflows, interest/fee income, interest paid, and net), **Internal Accounts** (settlement, FX clearing, income, and expense accounts with slide-over entry ledger), and **All Transactions** (filterable across all customers, clicking opens `BankTransactionDrawer` with every double-entry debit/credit ledger posting).
- **Global Audit Log (`/admin/audit-log`):** Paginated audit trail filterable by customer, admin email, event type, and date range, with expandable structured details.
- **Operations (`/admin/operations`):** Manual-refresh (zero polling) operational dashboard displaying `/actuator/health` (`db`, `redis`, `kafka`) and `/actuator/info` (degrading gracefully if unreachable), Outbox pending count & oldest-event lag warning (`> 1m`), Kafka dead-letter counts with confirmed retry (handling `503` when Kafka is down), and all 11 ShedLock scheduled jobs with run-history drawers and a lazy-loaded duration & outcome trend chart (`JobRunHistoryChart`).

## Architecture & Engineering Highlights

- **Code splitting & bundle hygiene:** All Admin routes (`AdminShell` and `/admin/*` pages) and Recharts visualizations (`CashFlowBarChart`, `JobRunHistoryChart`) are dynamically imported via `React.lazy` + `Suspense`, keeping the initial customer and landing bundle lean.
- **OpenAPI-driven TypeScript contract:** `openapi.json` is the authoritative source of truth. `npm run api:types` runs `openapi-typescript` to generate `src/api/schema.d.ts`, consumed by all domain API modules in `src/api/`.
- **Same-origin cookie sessions + CSRF + Actuator proxy:** Both `vite.config.ts` (local dev) and `vercel.json` (production) proxy/rewrite `/api` and `/actuator` to the backend. `src/api/client.ts` sends `credentials: "include"`, fetches `GET /api/auth/csrf` before mutating requests, attaches `X-XSRF-TOKEN`, and automatically refreshes a stale CSRF token once on `403` while preserving `Idempotency-Key`.
- **Idempotency & retry safety:**
  - `useIdempotencyKey` generates a 32-character lowercase hex `Idempotency-Key` via `crypto.getRandomValues` and keeps object identity stable across renders.
  - Network failures and all `5xx` responses lock payment forms to the same `Idempotency-Key` (retrying `503` with `Retry-After` at most once quietly) with plain-language error copy (replacing raw HTTP status text like `"Bad Gateway"`) and advise checking Transactions before starting a new payment. Locked forms allow retrying submission even after an FX rate lock or payoff quote expires while disabling rate/quote refresh buttons so the original `lockId`/`quoteId` stays paired with the `Idempotency-Key`. Failed or expired rate-lock and payoff-quote fetches can be retried inline without reopening the modal. Visible countdowns appear only on `429`.
  - RFC 9457 `ProblemDetail` (`title`, `detail`, `errors`) maps field errors inline under inputs and surfaces general errors via alerts or Sonner toasts. Dialog mutation errors reset cleanly on close, and failed read-only pages, lists, and drawers provide a **Try again** button.
  - Multi-account forms require explicit account selection whenever more than one eligible account exists.
- **Formatting & timezone safety:**
  - All monetary values and numeric columns use `tabular-nums` and `Intl.NumberFormat('en-US', { style: 'currency', currency })`.
  - Date-only fields (`YYYY-MM-DD`) are split and formatted in `UTC` so they never shift by a day across timezones; timestamps render in the browser's local timezone.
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
├── openapi.json                     # Authoritative OpenAPI 3 contract from NeoBank backend
├── vite.config.ts                   # Vite config proxying /api and /actuator to localhost:8080
├── vercel.json                      # Production rewrites for /api, /actuator, and SPA routes
├── .agents/rules/design.md          # Visual design system, UX & retry/idempotency rules
└── src/
    ├── api/                         # Typed API client, schema.d.ts, and domain modules
    │   ├── client.ts                # Fetch wrapper (CSRF, 403 refresh, 503/429/401, activity bus)
    │   ├── schema.d.ts              # Generated from openapi.json via npm run api:types
    │   ├── auth.ts | accounts.ts | creditAccounts.ts | cards.ts | loans.ts
    │   └── applications.ts | inbox.ts | audit.ts | transactions.ts | admin.ts
    ├── auth/                        # Role-aware AuthContext (customer/admin) & RouteGuards
    ├── hooks/                       # useIdempotencyKey
    ├── lib/                         # Currency/date formatters, enum labels, origin helpers, cn
    ├── components/
    │   ├── accounts/                # Deposit/withdrawal/transfer, open/close, transactions sheet
    │   ├── admin/                   # AdminShell, UnderwritingPanels, CashFlowBarChart,
    │   │                            # JobRunHistoryChart, BankTransactionDrawer
    │   ├── cards/                   # Virtual card art, panels, modals, auth & statement drawers
    │   ├── inbox/                   # Shared notification helpers/drawers & desktop popover panel
    │   ├── landing/                 # HeroCardStage, InteractivePlayground, ArchitectureShowcase,
    │   │                            # SpotlightBento, EngineeringProof
    │   ├── loans/                   # Loan apply/preview, repayment, payoff modals & indicators
    │   ├── transactions/            # TransactionDetailDrawer
    │   ├── ui/                      # shadcn/ui dark-theme primitives
    │   └── AppShell.tsx | SessionTimeoutWarning.tsx | ExpiryCountdownPill.tsx | ...
    └── pages/
        ├── auth/                    # Login, Signup, CompleteSignup, ForgotPassword, ResetPassword
        ├── admin/                   # AdminLogin, AdminApplications, AdminApplicationDetail,
        │                            # AdminCustomers, AdminCustomerDetail, AdminFinance,
        │                            # AdminAuditLog, AdminOperations
        └── Landing, Dashboard, Accounts, CreditAccount, Cards, AllCards, Applications,
            Loans, LoanDetail, Transactions, Inbox, Merchant, Security
```

## Running Locally

### Prerequisites

- **Node.js 20+** and **npm 10+**
- **NeoBank Spring Boot backend** running locally at `http://localhost:8080` (with its Docker Compose dependencies — PostgreSQL, Redis, Kafka, and Mailpit for signup/password-reset emails)

### 1. Start the backend

From the [NeoBank backend](https://github.com/AlirezaMohamadian1998/NeoBank) repository:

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

Open [http://localhost:5173](http://localhost:5173). Vite binds with `server.host: true` and proxies `/api/*` and `/actuator/*` requests directly to `http://localhost:8080`.

### 3. Origin-isolated Customer & Admin sessions (optional)

Because browsers scope `NEOBANK_SESSION` and `XSRF-TOKEN` cookies per host, you can stay signed in as a Customer and an Admin at the same time in the same browser by configuring `.env.local` (git-ignored):

```bash
VITE_CUSTOMER_ORIGIN=http://localhost:5173
VITE_ADMIN_ORIGIN=http://127.0.0.1:5173
```

When `VITE_ADMIN_ORIGIN` is set:
- On the **Customer origin** (`http://localhost:5173`), clicking **Admin Console** on `/` opens `http://127.0.0.1:5173/admin/login` in a new tab, and navigating directly to `/admin/*` redirects to the Admin origin.
- On the **Admin origin** (`http://127.0.0.1:5173`), `/` redirects directly to `/admin/applications` (or `/admin/login` when signed out), customer-only routes redirect to `VITE_CUSTOMER_ORIGIN`, and the Admin sidebar provides a link back to the Customer site.
- When `VITE_ADMIN_ORIGIN` is omitted, both Customer and Admin routes work on the same origin.

### 4. Regenerating API types after backend changes

When the backend OpenAPI contract changes, download the updated spec and regenerate `src/api/schema.d.ts`:

```bash
curl -s http://localhost:8080/v3/api-docs -o openapi.json
npm run api:types
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `5173` with `/api` and `/actuator` proxies |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle into `dist/` |
| `npm run preview` | Serve the production `dist/` build locally |
| `npm run api:types` | Regenerate `src/api/schema.d.ts` from `openapi.json` |
