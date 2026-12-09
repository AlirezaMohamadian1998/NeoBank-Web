# NeoBank Web (`neobank-web`)

React + TypeScript + Vite frontend for the **NeoBank** Spring Boot banking API.

## Prerequisites

- Node.js 20+ and npm 10+
- NeoBank Spring Boot backend running locally at `http://localhost:8080`

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to `http://localhost:8080` so cookie sessions (`NEOBANK_SESSION`) and CSRF cookies (`XSRF-TOKEN`) work same-origin without CORS configuration.

## Scripts

- `npm run dev` — Start the Vite development server on port `5173`
- `npm run build` — Type-check (`tsc -b`) and build the production bundle (`dist/`)
- `npm run preview` — Preview the production build locally
- `npm run api:types` — Regenerate `src/api/schema.d.ts` from `openapi.json`

## Architecture Highlights

- **API client (`src/api/client.ts`):**
  - Uses `credentials: "include"` and fetches `GET /api/auth/csrf` automatically before mutating requests, sending `X-XSRF-TOKEN`.
  - Parses RFC 9457 `ProblemDetail` responses (`title`, `detail`, `errors`) into `ApiError`.
  - Retries `503` with `Retry-After` at most once quietly using the same `Idempotency-Key`; fails immediately on `503` without `Retry-After`; surfaces a visible countdown only on `429`.
  - Clears client state and redirects to `/login` on `401 Unauthorized`.
- **Idempotency (`src/hooks/useIdempotencyKey.ts`):** Generates 32-character lowercase hex keys via `crypto.getRandomValues`, locks the key across uncertain network/`503` retries, and rotates only after a confirmed `2xx` or definitive `4xx` response.
- **Routes:**
  - Public / email-link: `/` (Landing page), `/login`, `/signup`, `/signup/complete?token=...`, `/forgot-password`, `/reset-password?token=...`
  - Authenticated: `/dashboard` (Overview), `/accounts`, `/cards`, `/loans`, `/loans/:loanReference`, `/transactions`, `/security`
