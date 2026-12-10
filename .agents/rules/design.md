# NeoBank Frontend Design System

## Aesthetic Direction
- Modern, trustworthy retail & digital banking aesthetic inspired by **Revolut Metal, Linear, and Mercury Dark**: calm, crisp, high-contrast, and uncluttered.
- **Refined dark-first palette** — deep midnight obsidian surfaces with crisp hairline borders, never neon crypto glows or garish purple/indigo SaaS gradients.
- Keep the chrome plain and quiet; put the visual personality in **one place**: the virtual card art (distinctive subtle geometric/topographic pattern, metallic sheen, and crisp NeoBank mark).

## Color Tokens
- **Canvas background:** `#090D16` (deep midnight obsidian)
- **Elevated surfaces / cards / modals:** `#111827` (and `#161F31` for subtle hover / nested panels) with crisp hairline borders `rgba(255, 255, 255, 0.08)`
- **Primary text:** `#F8FAFC`
- **Secondary / muted text:** `#94A3B8` (stays comfortably above WCAG AA contrast on `#090D16` and `#111827`)
- **Primary buttons & active nav:** Crisp high-contrast light pill/button (`#F8FAFC` background with `#090D16` text, hover `#E2E8F0`)
- **Success / Money in:** Emerald `#10B981` (soft tint `rgba(16, 185, 129, 0.14)`) — reserved **only** for incoming money (`+` amounts), success confirmations, and active/paid status dots, never primary buttons or active nav
- **Semantic status colors (always pair color with a clear text label or icon):**
  - **General lists (`StatusBadge`):** No badge for normal steady states (`ACTIVE`, `COMPLETED`, `CAPTURED`, `PAID`, `SCHEDULED`, `PAID_OFF`) so dense feeds stay calm.
  - **Inline status dots (account selectors, history rows, loans, installments):**
    - `ACTIVE` / `PAID`: Emerald dot (`#10B981`)
    - `FROZEN`: Sky dot (`#38BDF8`) + `Frozen`
    - `DUE`: Amber dot (`#FBBF24`) + `Due` pill
    - `OVERDUE` / `BLOCKED` / `CLOSED` (history/account dots): Rose dot (`#FB7185`) + `Overdue` / `Blocked` / `Closed`
    - `SCHEDULED`: Muted slate dot (`#64748B`) + `Scheduled`
    - `PAID_OFF` (loan header & cards): Emerald checkmark icon + `Paid off`
  - **Attention badges:**
    - `FROZEN`: Sky (`#38BDF8` on `rgba(56, 189, 248, 0.14)`) — temporary, reversible switch
    - `PENDING` / `AUTHORIZED` / `DUE`: Amber (`#FBBF24` on `rgba(251, 191, 36, 0.14)`)
    - `BLOCKED` / `OVERDUE` / Errors: Rose (`#FB7185` on `rgba(251, 113, 133, 0.14)`)
    - `CLOSED` / `INACTIVE` / `RELEASED` / `EXPIRED` / `REVERSED` / `REFUNDED`: Slate (`#CBD5E1` on `rgba(148, 163, 184, 0.14)`) — normal end-of-life or reversed states, not destructive

## Typography, Numbers & Dates
- **Font:** **Plus Jakarta Sans** (single font across the app, loaded via `@fontsource/plus-jakarta-sans`).
- **Hierarchy:**
  - Dashboard per-currency balance strip: 4-column single-row desktop layout (`USD`, `EUR`, `GBP`, `TRY`) with compact `text-2xl xl:text-3xl font-semibold tracking-tight whitespace-nowrap` figures calculated across **all** open accounts — **never** sum balances across different currencies; display one **Available balance** total per currency held, with the **Ledger balance** in smaller muted text underneath when any account in that currency has active Holds.
  - Per-account figures: `text-2xl font-semibold tracking-tight` showing **Available balance** as the primary figure (and **Ledger balance** in small muted text when there are active Holds).
  - Credit card / credit account figures: do not show a deposit-style "balance"; show **amount owed**, **credit balance** (when overpaid), and **Available credit** (`text-2xl font-semibold tracking-tight`).
  - Use uppercase `text-xs` labels sparingly (only for small section/table headers, never whole screens).
- **Monetary values & numeric columns:** ALWAYS apply `tabular-nums` (`font-variant-numeric: tabular-nums`) and format via `Intl.NumberFormat('en-US', { style: 'currency', currency })` for `USD`, `EUR`, `GBP`, and `TRY`.
- **Dates & timezones:** Use `Intl.DateTimeFormat` consistently:
  - Date-only fields (`"2026-12-09"` — statement dates, installment due dates, interest periods): split into `(year, month, day)` and format with `new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))` — never pass date-only strings directly to `new Date(...)`
  - Event timestamps (transactions, authorizations, sessions): format in the user's local timezone with `Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })`

## Accessibility & Form Controls
- Never convey status by color alone — always pair color with a clear text label (and icon where helpful).
- Every interactive control must have a visible keyboard focus ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]`).
- Keep account `<Select>` triggers strictly single-line (`whitespace-nowrap`, truncated inner value via `min-w-0 truncate`) so named accounts never wrap onto two lines.
- **Explicit account selection:** Whenever more than 1 eligible account exists in a payment, transfer, closing, loan application, or payoff modal, leave the selector empty (`""`) until the user chooses explicitly (only auto-select when exactly 1 eligible account exists).

## Layout, Navigation & Routes
- **Public landing page (`/`):** Animated dark-theme marketing & engineering showcase (sticky glassmorphic navbar, 3D interactive card stage, interactive card/FX/ledger playground, cursor-spotlight bento grid, engineering proof strip) respecting `prefers-reduced-motion`. Does not redirect unauthenticated visitors; shows "Go to Dashboard" when signed in.
- **Auth pages (`/login`, `/signup`, `/signup/complete`, `/forgot-password`, `/reset-password`):** Clean centered card layout on `#090D16` with `#111827` surface, the NeoBank wordmark, inline field validation, and clear helper links.
- **App shell:** Fixed left sidebar (`240px`) on desktop collapsing into a top bar + slide-over drawer on mobile (`< 768px`). Content width centered `max-w-6xl mx-auto` with `p-6` / `gap-6` rhythm.
- **Authenticated routes & sidebar groups:**
  - **Overview (`/dashboard`):** 4-column single-row per-currency Available balance strip, top 3 open accounts (`grid-cols-1 md:grid-cols-3`, with a link to all accounts when > 3), quick actions, and recent transactions.
  - **Accounts (`/accounts` & `/credit-accounts/:cardReference`):** Top-level `Deposit accounts` (6/page, Current/Savings filter, clickable account number opening an unfiltered `AccountTransactionsSheet`, nested `Interest rates` sheet/drawer) and `Credit accounts` (4/page with `Active`, `Blocked card`, and `Closed` filter pills; `?tab=credit` preserved on back navigation from `/credit-accounts/:cardReference`, which displays credit account details, unfiltered Transactions, and Statements).
  - **Cards (`/cards` & `/cards/all`):** Main `/cards` view shows strictly the top 2 `ACTIVE` debit cards and top 2 `ACTIVE` credit cards with smooth exit animations, a calm 1-line "Pending activation" banner when `INACTIVE` cards exist, a dedicated post-issuance activation modal, and a Credit Card Terms preview inside the Issue Credit Card modal. `/cards/all` provides server-side pagination (4/page) under Debit and Credit tabs with server-backed status sub-filters (`All`, `Active`, `Frozen / Inactive`, `Blocked / Closed`). Card panels use a clean two-row action footer and keep credit-account actions (`Repay`, `Payout`, `Statements`, `Close`) accessible on `BLOCKED` credit cards.
  - **Loans (`/loans` & `/loans/:loanReference`):** Server-paged (6/page) loan cards with status indicators and principal-repaid progress bar; Apply Loan modal fetches live `GET /api/loans/terms` and debounced `GET /api/loans/preview`; Loan Repayment modal displays exact `dueAndOverdueAmount` and `dueOverdueAndCurrentAmount` totals (disabling zero-amount scopes); Loan Detail shows the installment schedule with per-row status indicators and clickable paid installments (when `repaymentTransactionReference` is present) opening `TransactionDetailDrawer`.
  - **Transactions (`/transactions`):** Two tabs synced with `?tab=holds` — `Transactions` (server-paged, filterable posted history with account open/closed status dots and `TransactionDetailDrawer`) and `Pending holds` (read-only cardholder `DEBIT` authorizations with card status dots and plain-date expiry).
  - **Merchant (`/merchant`):** Separated below a subtle hairline divider in the sidebar. Displays incoming `CREDIT` authorizations (server-paged 20/page) with each row's `merchantAccountNumber` and open/closed status dot, direct `Capture` / `Release` / `Refund` actions (automatically hidden for closed merchant accounts), and the `Simulate purchase` modal.
  - **Security & Sessions (`/security`):** Active sessions list, revoke individual or all other sessions, and change password.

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
3. **Transaction Rows & Detail Drawer:**
   - **Desktop (`>= 768px`):** Scannable row with directional icon, clean domain label (never raw enum strings), account number with status dot, counterparty/merchant/card summary, timestamp, and right-aligned signed amount (`+` in emerald `#10B981` for credits, `#F8FAFC` for debits).
   - **Mobile (`< 768px`):** Compact two-line row — Line 1: label + right-aligned amount; Line 2: account/counterparty + timestamp.
   - Clicking a row opens `TransactionDetailDrawer` showing the full breakdown (FX snapshot, card info, installment, statement, or savings interest tiers).
4. **Confirmation Modals:**
   - **Destructive (rose confirm button):** **blocking a card (`BLOCKED`)**, **closing a deposit account**, and **closing a credit card**.
   - **High-stakes non-destructive (high-contrast primary `#F8FAFC` button):** **paying off a loan** in full.
5. **Loading, Empty, Error & Session States:**
   - Use skeleton loaders matching final card/table shapes (no raw "Loading..." text).
   - Every empty state has a calm icon, one-sentence explanation, and a direct CTA.
   - **ProblemDetail errors:** Map `errors` inline under form fields; surface `detail` via inline alert or Sonner toast.
   - **CSRF auto-refresh:** On a `403` response to a mutating request, refresh `GET /api/auth/csrf` once automatically and retry with the refreshed `X-XSRF-TOKEN` while preserving the exact `Idempotency-Key`.
   - **`503` vs `429`:** On `503` **with a `Retry-After` header** (transient in-progress lock/conflict), retry **at most once quietly** with the same `Idempotency-Key` (marked uncertain if retry fails) — do not flash a countdown. On `503` **without `Retry-After`** (e.g. FX provider unavailable), treat as definitive (not uncertain) and show the error immediately without retrying or locking the form. Show a visible retry countdown only on `429`.
   - **`401 Unauthorized`:** Clear client query cache before setting auth state to `null` and redirect to `/login`.
   - **Inactivity timeout (`SessionTimeoutWarning`):** Mounted only while authenticated; listens to `onApiActivity` (non-`401` API responses excluding `/api/auth/logout` and `/api/auth/csrf`) and `visibilitychange` with **zero background polling**. Opens a non-dismissible warning modal at **14 minutes** with a live countdown and **"Stay signed in"** (`GET /api/customers/me`) / **"Sign out"** actions; automatically signs out at **15 minutes** with a calm toast.

## Idempotency & Anti-Patterns (Never Do)
- **Idempotency-Key lifecycle:** Generate a 32-character lowercase hex key (`crypto.getRandomValues`) for a submission and **reuse the exact same key** on network or `503` retries. After an uncertain failure (network drop or `503` with `Retry-After`), keep the form locked to the same key and advise the user to check Transactions before starting a different payment — **still allow retrying submission while locked even if an FX rate lock or payoff quote has expired** (the backend checks `Idempotency-Key` first). Only generate a new key after a confirmed response (success or definitive `4xx`) when starting a fresh action. Disable submit while pending.
- Never show raw backend enums (`CARD_PURCHASE`, `LOAN_DISBURSEMENT`, `DUE_OVERDUE_AND_CURRENT`) in user-facing UI — map every enum to clean English labels.
- Never confuse `FROZEN` (temporary, reversible) with `BLOCKED` (permanent, lost/stolen), and never call a Hold a "blocked amount" ("Block" is reserved strictly for cards).
- Never clutter the dashboard with fake/hardcoded data — every number must come from the real API.
