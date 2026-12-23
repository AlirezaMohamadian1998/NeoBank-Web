# NeoBank Frontend Design System

## Aesthetic Direction
- Modern, trustworthy retail & digital banking aesthetic inspired by **Revolut Metal, Linear, and Mercury Dark**: calm, crisp, high-contrast, and uncluttered.
- **Refined dark-first palette** — deep midnight obsidian surfaces with crisp hairline borders, never neon crypto glows or garish purple/indigo SaaS gradients.
- Keep the chrome plain and quiet; put the visual personality in **one place**: the virtual card art (distinctive subtle geometric/topographic pattern, metallic sheen, and crisp NeoBank mark).

## Color Tokens
- **Canvas background:** `#090D16` (deep midnight obsidian)
- **Sidebar / elevated chrome:** `#0C1220`
- **Elevated surfaces / cards / modals:** `#111827` (and `#161F31` for subtle hover / nested panels) with crisp hairline borders `rgba(255, 255, 255, 0.08)`
- **Primary text:** `#F8FAFC`
- **Secondary / muted text:** `#94A3B8` (stays comfortably above WCAG AA contrast on `#090D16` and `#111827`)
- **Primary buttons & active nav:** Crisp high-contrast light pill/button (`#F8FAFC` background with `#090D16` text, hover `#E2E8F0`)
- **Success / Money in:** Emerald `#10B981` (soft tint `rgba(16, 185, 129, 0.14)`) — reserved **only** for incoming money (`+` amounts), success confirmations, and active/paid/succeeded status indicators, never primary buttons or active nav
- **Semantic status colors (always pair color with a clear text label or icon):**
  - **General lists (`StatusBadge`):** No badge for normal steady states (`ACTIVE`, `COMPLETED`, `CAPTURED`, `PAID`, `SCHEDULED`, `PAID_OFF`) so dense feeds stay calm.
  - **Inline status dots (account selectors, history rows, loans, installments):**
    - `ACTIVE` / `PAID`: Emerald dot (`#10B981`)
    - `FROZEN`: Sky dot (`#38BDF8`) + `Frozen`
    - `DUE`: Amber dot (`#FBBF24`) + `Due` pill
    - `OVERDUE` / `BLOCKED` / `CLOSED` (history/account dots): Rose dot (`#FB7185`) + `Overdue` / `Blocked` / `Closed`
    - `SCHEDULED`: Muted slate dot (`#64748B`) + `Scheduled`
    - `PAID_OFF` (loan header & cards): Emerald checkmark icon + `Paid off`
  - **Attention & lifecycle badges:**
    - `APPROVED` / `PAID_IN_FULL` / `SUCCEEDED`: Emerald (`#34D399` / `#10B981` on `rgba(16, 185, 129, 0.14)`)
    - `FROZEN` / `RUNNING` / `OPEN` (statement): Sky (`#38BDF8` on `rgba(56, 189, 248, 0.14)`) — temporary/reversible or in-flight state
    - `PENDING` / `AUTHORIZED` / `DUE` / `PARTIALLY_PAID` / `COMPLETED_WITH_FAILURES` / `INTERRUPTED` / `Overdue` (job): Amber (`#FBBF24` on `rgba(251, 191, 36, 0.14)`)
    - `BLOCKED` / `OVERDUE` / `DECLINED` / `MISSED` / `FAILED` / Errors: Rose (`#FB7185` on `rgba(251, 113, 133, 0.14)`)
    - `CLOSED` / `INACTIVE` / `RELEASED` / `EXPIRED` / `REVERSED` / `REFUNDED` / `CANCELLED`: Slate (`#CBD5E1` on `rgba(148, 163, 184, 0.14)`) — normal end-of-life, cancelled, or reversed states

## Typography, Numbers & Dates
- **Font:** **Plus Jakarta Sans** (single font across the app, loaded via `@fontsource/plus-jakarta-sans`).
- **Hierarchy:**
  - Dashboard per-currency balance strip: 4-column single-row desktop layout (`USD`, `EUR`, `GBP`, `TRY`) with compact `text-2xl xl:text-3xl font-semibold tracking-tight whitespace-nowrap` figures calculated across **all** open accounts — **never** sum balances across different currencies; display one **Available balance** total per currency held, with the **Ledger balance** in smaller muted text underneath when any account in that currency has active Holds.
  - Per-account figures: `text-2xl font-semibold tracking-tight` showing **Available balance** as the primary figure (and **Ledger balance** in small muted text when there are active Holds).
  - Credit account figures: do not show a deposit-style "balance"; show **amount owed**, **credit balance** (when overpaid), and **Available credit** (`text-2xl font-semibold tracking-tight`).
  - Use uppercase `text-xs` labels sparingly (only for small section/table headers, never whole screens). Minimum readable typography size across the app is `text-xs` (`12px`) — avoid `text-[10px]` / `text-[11px]` micro text.
- **Monetary values & numeric columns:** ALWAYS apply `tabular-nums` (`font-variant-numeric: tabular-nums`) and format via `Intl.NumberFormat('en-US', { style: 'currency', currency })` for `USD`, `EUR`, `GBP`, and `TRY`.
- **Dates & timezones:** Use `Intl.DateTimeFormat` consistently:
  - Date-only fields (`"2026-12-09"` — statement dates, installment due dates, `paidOn`, notification `dueDate`, interest periods): split into `(year, month, day)` and format with `new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))` — never pass date-only strings directly to `new Date(...)`.
  - Event timestamps (transactions, authorizations, sessions, audit events, job runs, `closedAt`): format in the user's local timezone with `Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })`.

## Accessibility & Form Controls
- Never convey status by color alone — always pair color with a clear text label (and icon where helpful).
- Every interactive control must have a visible keyboard focus ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]`).
- Keep account `<Select>` triggers strictly single-line (`min-w-0 whitespace-nowrap`, truncated inner value via `min-w-0 truncate`) and ensure `DialogContent` applies `[&>*]:min-w-0 overflow-x-hidden` so narrow viewports (`360px`/`390px`) never scroll horizontally when account names are long.
- Every filter `<Select>` and standalone `<Input>` must have an accessible name (`<Label>` or `aria-label`), and every route sets a clear document `<title>` via `DocumentTitle` alongside the SVG favicon (`public/favicon.svg`).
- **Explicit account selection:** Whenever more than 1 eligible account exists in a deposit, withdrawal, transfer, payment, closing, loan application, or payoff modal (unless a `defaultAccountNumber` is passed), leave the selector empty (`""`) until the user chooses explicitly (only auto-select when exactly 1 eligible account exists).

## Layout, Navigation & Routes
- **Public portfolio & architecture showcase (`/`):** Animated dark-theme engineering portfolio page (sticky glassmorphic navbar with Customer Portal, Admin Console, and GitHub links; simulated-money notice; 3D interactive card stage; interactive card/FX/ledger playground; system architecture topology & spotlight cards; cursor-spotlight bento grid; verified engineering proof strip; and Customer vs. Admin exploration guide) respecting `prefers-reduced-motion`. Does not redirect unauthenticated visitors; shows role-aware **Go to Dashboard** or **Go to Admin Console** when signed in.
- **Auth pages (`/login`, `/signup`, `/signup/complete`, `/forgot-password`, `/reset-password`, `/admin/login`):** Clean centered card layout on `#090D16` with `#111827` surface, the NeoBank wordmark, inline field validation (including backend-aligned `fullName` validation on `/signup/complete`), and clear helper links.
- **Customer App Shell (`AppShell`):** Fixed `#0C1220` left sidebar (`240px`) on desktop collapsing into a top bar + slide-over drawer on mobile (`< 768px`). Content width centered `max-w-6xl mx-auto` with `p-6` / `gap-6` rhythm.
  - **Overview (`/dashboard`):** 4-column single-row per-currency Available balance strip, top 3 open accounts sorted active-first then newest by `createdAt` descending (never by raw numeric balance across currencies, `grid-cols-1 md:grid-cols-3`, with a link to all accounts when > 3), quick actions, and recent transactions.
  - **Accounts (`/accounts` & `/credit-accounts/:accountNumber`):** Top-level `Deposit accounts` (6/page, Current/Savings filter, `closedAt` display on closed accounts, clickable account number opening unfiltered `AccountTransactionsSheet`, nested `Interest rates` sheet) and `Credit accounts` (4/page backed by `GET /api/credit-accounts` with `Active`, `Blocked card`, and `Closed` filters; `?tab=credit` preserved on back navigation from `/credit-accounts/:accountNumber`). `/credit-accounts/:accountNumber` separates the credit account from individual cards and provides a unified **Change my limit** form (immediate reduction via `PUT /api/credit-accounts/{accountNumber}/credit-limit` when lower, Admin-reviewed application via `POST /api/credit-accounts/{accountNumber}/credit-limit-increases` when higher), `Repay`, `Payout`, `Close credit account`, unfiltered Transactions, monthly Statements (with `paymentsTowardStatement`, `paymentOutcome`, and statement lines), and `Replace card` for `BLOCKED`/`CLOSED` cards on open credit accounts.
  - **Cards (`/cards` & `/cards/all`):** Main `/cards` view shows strictly the top 2 `ACTIVE` debit cards and top 2 `ACTIVE` credit cards with smooth exit animations, a calm 1-line "Pending activation" banner when `INACTIVE` cards exist, a dedicated post-issuance activation modal, Debit issuance via `POST /api/accounts/{accountNumber}/debit-cards`, Credit Card application via `POST /api/credit-card-applications` with `GET /api/credit-cards/terms` preview, and card replacement. `/cards/all` provides server-side pagination (4/page) with status sub-filters (`All`, `Active`, `Frozen / Inactive`, `Blocked / Closed`). Card panels use a two-row action footer and keep credit-account actions accessible on `BLOCKED` credit cards.
  - **Applications (`/applications`):** Server-paged customer applications (`GET /api/applications`) filterable by kind (`Loan`, `Credit card`, `Credit limit increase`) and status (`Pending`, `Approved`, `Declined`, `Cancelled`, `Expired`), showing terms, expiry, decline reasons, approved links, and a confirmed **Cancel** action on `PENDING` applications.
  - **Loans (`/loans` & `/loans/:loanReference`):** Server-paged (6/page) loan cards with status indicators and principal-repaid progress bars; Apply Loan modal submits `POST /api/loan-applications` using `GET /api/loans/terms` and debounced `GET /api/loans/preview`; Loan Repayment modal shows exact `dueAndOverdueAmount` and `dueOverdueAndCurrentAmount` totals; Loan Detail shows a responsive installment schedule (full table on desktop, compact stacked rows on mobile `< md`) with per-row status indicators, `paidOn`, `daysLate`, and clickable paid installments (when `repaymentTransactionReference` is present) opening `TransactionDetailDrawer`.
  - **Transactions (`/transactions`):** Two tabs synced with `?tab=holds` — `Transactions` (server-paged, filterable posted history with a collapsible mobile **Filters** toggle and active-count badge `< md`, account open/closed status dots, and `TransactionDetailDrawer`) and `Card authorizations` (read-only cardholder `DEBIT` authorizations with card status dots, `purchaseRefunded` badge, muted unsigned `RELEASED` amounts, and plain-date expiry).
  - **Inbox (`/inbox`):** In-app notifications inbox with an unread badge in the sidebar and mobile header (fetched via TanStack Query with zero background polling; invalidated on route navigation and mark-read). Uses a semantic `All` / `Unread` filter button group, per-item mark read, **Mark all read**, UTC `dueDate`, and deep links into `TransactionDetailDrawer`, `AuthorizationDetailDrawer` (with capture wording and clickable `purchaseReference` opening `TransactionDetailDrawer`), `StatementDetailDrawer`, or `/loans/:loanReference`.
  - **Merchant (`/merchant`):** Separated below a subtle hairline divider in the sidebar. Displays incoming `CREDIT` authorizations (20/page) with each row's `merchantAccountNumber` and open/closed status dot, muted unsigned `RELEASED` amounts, a `purchaseRefunded` filter, direct `Capture` / `Release` / `Refund` actions (hidden for closed accounts), and the `Simulate purchase` modal.
  - **Security & Sessions (`/security`):** Active sessions list, revoke individual or all other sessions, change password, and a paginated **Activity & Audit Log** (`GET /api/customers/me/audit-events`) showing human-readable labels, timestamps, IP/user agent, and structured `from → to` details.
- **Admin Console (`AdminShell`, lazy-loaded via `React.lazy`):** Matching `#0C1220` 240px sidebar with a subtle `Admin` badge, optional origin isolation (`VITE_ADMIN_ORIGIN` / `VITE_CUSTOMER_ORIGIN`), and strict role separation from the Customer Portal. On narrow viewports, only `<TabsList>` scrolls horizontally — never the page.
  - **Applications (`/admin/applications` & `/admin/applications/:applicationReference`):** Pending underwriting queue (oldest first) with status/kind/customer filters; detail view embeds **Credit History** (with lazy-loaded installment/statement inspection sheets on `late`, `overdue`, and `missed` counts) and **12-Month Cash Flow** (lazy-loaded Recharts bar chart + monthly table with UTC month drilldowns to the customer's Transactions tab) side-by-side, with Approve (credit limit validation + `declinedAutomatically` banner), Decline (required reason), and `409 Conflict` handling.
  - **Customers (`/admin/customers` & `/admin/customers/:customerReference`):** Customer search and read-only tabbed inspector (Accounts, Cards, Loans, Transactions with explicit Apply-gated filters synced to the URL, and Credit History & Cash Flow). Queries run **only when a tab is active** (and transaction filters only on Apply) because every Admin read is audit-logged.
  - **Finance (`/admin/finance`):** Lazy-loaded tabs for **Money Summary** (date-filtered per-currency totals, never summed across currencies), **Internal Accounts** (balances + slide-over entry ledger), and **All Transactions** (clicking opens `BankTransactionDrawer` with every double-entry debit/credit posting).
  - **Audit Log (`/admin/audit-log`):** Filterable global audit log (`customerReference`, `adminEmail`, `eventType`, `dateFrom`, `dateTo`) with expandable structured `JsonNode` details.
  - **Operations (`/admin/operations`):** Manual-refresh (zero polling) ops dashboard displaying `/actuator/health` and `/actuator/info` (gracefully degraded if unreachable), Outbox pending count & oldest-event lag alert (`> 1m`), Kafka dead letters with confirmed retry (`503` handled cleanly), and all 11 ShedLock Scheduled Jobs with run-history drawers containing a lazy-loaded per-job duration & outcome trend chart (`JobRunHistoryChart`).

## Signature Fintech Components
1. **Virtual Debit & Credit Card Visual:**
   - Credit-card aspect ratio (`aspect-[1.586/1]`), distinctive subtle geometric pattern, NeoBank mark, masked number `•••• •••• •••• {lastFourDigits}`, expiry `expirationYearMonth` (`MM/YY`), and currency badge. Deep slate-emerald art for debit cards; brushed obsidian/graphite art for credit cards.
   - `INACTIVE`: clear "Inactive" badge + prominent **Activate** CTA.
   - `FROZEN`: blur **only the background card art** — keep the text, sky "Frozen" badge, and 1-click **Unfreeze** control at full contrast and full opacity.
   - `BLOCKED` / `CLOSED`: desaturated grayscale state, clear status badge, spending-limit controls disabled.
2. **Expiry Countdown Pill (`ExpiryCountdownPill` driven by `expiresAt`):**
   - Drives a live ticking countdown from the response's `expiresAt` timestamp (never hardcode durations) for **FX rate locks**, **credit card payoff quotes**, and **loan payoff quotes**.
   - Formats remaining time `>= 1 hour` as `Xh Ym` (e.g. `12h 29m`) and `< 1 hour` as `MM:SS` (e.g. `04:58`).
   - For **card authorizations** (holds lasting days), display `expiresAt` as a plain date (e.g. `"Authorization expires Dec 12"`) rather than a ticking pill.
3. **Transaction Rows & Detail Drawers (`TransactionDetailDrawer`, `AuthorizationDetailDrawer`, `StatementDetailDrawer`, `BankTransactionDrawer`):**
   - **Desktop (`>= 768px`):** Scannable row with directional icon, clean domain label (never raw enum strings), account number with status dot, counterparty/merchant/card summary, timestamp, and right-aligned signed amount (`+` in emerald `#10B981` for credits, `#F8FAFC` for debits).
   - **Mobile (`< 768px`):** Compact two-line row — Line 1: label + right-aligned amount; Line 2: account/counterparty + timestamp.
   - Clicking a row or notification opens the matching detail drawer (customer breakdown, authorization details, credit statement lines, or full double-entry bank ledger postings in Admin).
4. **Confirmation Modals:**
   - **Destructive (rose confirm button):** **blocking a card (`BLOCKED`)**, **closing a deposit account**, **closing a credit account**, and **cancelling an application** or **declining an application**.
   - **High-stakes non-destructive (high-contrast primary `#F8FAFC` button):** **paying off a loan** in full and **retrying Kafka dead letters**.
5. **Loading, Empty, Error & Session States:**
   - Use skeleton loaders matching final card/table shapes (no raw "Loading..." text).
   - Every empty state has a calm icon, one-sentence explanation, and a direct CTA.
   - **ProblemDetail errors:** Map `errors` inline under form fields; surface `detail` via inline alert or Sonner toast.
   - **CSRF auto-refresh:** On a `403` response to a mutating request, refresh `GET /api/auth/csrf` once automatically and retry with the refreshed `X-XSRF-TOKEN` while preserving the exact `Idempotency-Key`.
   - **`503` vs `429`:** On `503` **with a `Retry-After` header** (transient in-progress lock/conflict), retry **at most once quietly** with the same `Idempotency-Key` (marked uncertain if retry fails) — do not flash a countdown. On `503` **without `Retry-After`** (e.g. FX provider or Kafka unavailable), treat as definitive (not uncertain) and show the error immediately without retrying or locking the form. Show a visible retry countdown only on `429`.
   - **`401 Unauthorized`:** Clear client query cache before setting auth state to `null`, then redirect to `/admin/login` when on `/admin/*` routes or `/login` otherwise.
   - **Role-aware inactivity timeout (`SessionTimeoutWarning`):** Mounted only while authenticated; listens to `onApiActivity` (non-`401` API responses excluding `/api/auth/logout` and `/api/auth/csrf`) and `visibilitychange` with **zero background polling**. Opens a non-dismissible warning modal at **14 minutes** with a live countdown and **"Stay signed in"** (`GET /api/customers/me` for Customer, `GET /api/admin/outbox` for Admin so keep-alives never pollute the Audit Log) / **"Sign out"** actions; automatically signs out at **15 minutes** with a calm toast.

## Idempotency & Anti-Patterns (Never Do)
- **Idempotency-Key lifecycle:** Generate a 32-character lowercase hex key (`crypto.getRandomValues`) for a submission and **reuse the exact same key** on network or `503` retries. After an uncertain failure (network drop or `503` with `Retry-After`), keep the form locked to the same key and advise the user to check Transactions before starting a different payment — **still allow retrying submission while locked even if an FX rate lock or payoff quote has expired** (the backend checks `Idempotency-Key` first). Only generate a new key after a confirmed response (success or definitive `4xx`) when starting a fresh action. Disable submit while pending.
- Never show raw backend enums (`CARD_PURCHASE`, `LOAN_DISBURSEMENT`, `DUE_OVERDUE_AND_CURRENT`, `COMPLETED_WITH_FAILURES`) in user-facing UI — map every enum to clean English labels.
- Never confuse `FROZEN` (temporary, reversible) with `BLOCKED` (permanent, lost/stolen), and never call a Hold a "blocked amount" ("Block" is reserved strictly for cards).
- Never poll endpoints in the background, and never eagerly fetch Admin inspector tabs before the admin opens them (to avoid polluting the Audit Log).
- Never clutter the dashboard or admin console with fake/hardcoded data — every number must come from the real API (the landing page's interactive playground is explicitly framed as a no-login product demo).
