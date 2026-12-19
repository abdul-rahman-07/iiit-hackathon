# ConsentOS — Drop-in Privacy Governance Engine

> **Give. Withdraw. Erase. Prove it.**
> **Guidance Only — Not Legal Certification (`DRAFT — Guidance Only`)**
>
> *System Limitations: Copies already shared with delivery partners or third parties, historical database backups taken prior to erasure, downloaded exports/screenshots, and emails/messages already sent cannot be recalled or erased by this engine.*

## Overview

**ConsentOS** is a **Next.js 14 (App Router, TypeScript, Tailwind CSS)** privacy governance workspace featuring a collapsible **3-bar sidebar menu** with **8 dedicated interfaces**:

1. **Overview** — Subject search (by `user_id`, or SHA-256 `user_key` in Developer/Regulator view), collection notice (EN / ಕನ್ನಡ), live KPI cards, profile snapshot, module directory, and the **Test Supabase** connection panel (`connection-test`).
2. **Shopping App** — Seed shopping app (`user_402` Sunita Rao) with 5 middleware-gated outbound actions returning live `200 Allowed`, `403 Blocked`, or `423 Locked` responses plus the linked order ledger.
3. **Consent Controls** — Purpose-specific consent toggles (no bundled consent), EN/KN explanations, adult (`user_402`) / minor (`user_405`) quick switch, and simulated DigiLocker Sandbox OAuth for minor guardian verification.
4. **Hash Audit Log** — Tamper-evident SHA-256 hash-chained log (`consent_logs`), **Verify Chain** check, and **Simulate Tamper** control.
5. **Erasure & Retention** — 3-layer erasure with JSON proof certificates and backup tombstones, data minimization (**Purge Unnecessary Data**), 7-day inactivity sweep, retention policy selector (`7` / `30` / `90` days), and retention expiry simulation.
6. **Data Lineage & Inspector** — Live status of all 3 storage layers, backup tombstones table, and read-only Regulator Raw Database Inspector (behind sandbox 2FA OTP `123456`).
7. **Honeypot & Breach** — Decoy API trap sealing the database with `423 Locked` (unlockable via Regulator 2FA), 120-user bulk leak simulation, scoped AI incident report (zero raw PII sent to AI), EN/KN email and SMS previews, regulator draft JSON, and access/honeypot logs.
8. **Assumptions & Boundaries** — Mandatory Guidance Only disclaimer, limitations notice, and system scope.

The **top bar** includes the 3-bar sidebar toggle, **Sign In / Sign Out** (Supabase Auth, in-memory session token), and **Reset Seed Data**. The **sidebar footer** holds Role switching (`User` / `Dev` / `Regulator`), Language toggle (`EN` / `ಕನ್ನಡ`), and PII masking toggle (unmask requires sandbox OTP `123456`).

## Storage Architecture

- **Layer 1 (In-Memory Store, `src/lib/db/sql.ts`):** SQLite-compatible in-memory store replacing native `better-sqlite3` for Linux-slim/ephemeral runtimes (`users`, `orders`, `consents`, `consent_logs`, `erasure_history`, `backup_tombstones`, `access_logs`, `incidents`, `system_security`, `blocked_attempts`). Resets on server restart.
- **Layer 2 (`data/profile_store.json`):** Secondary tracking profile (`location_history`, `preferences`, `device_info`, `marketing_tags`) keyed by `user_id`.
- **Layer 3 (`data/session_cache.json`):** Cached email, phone, and recommendations keyed by `user_id`.
- **Supabase (`@supabase/supabase-js`):** Server-side client used for live **Connection Test** (`connection-test` table) and **Sign In / Create Account / Sign Out** (Supabase Auth).

## Environment Variables (Secrets)

Configure these in **Settings → Secrets** (or `.env.local` for local runs):

```env
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
GROQ_API_KEY=
GROQ_MODEL=qwen/qwen3-14b
```

- The Supabase server helper also checks `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- When `GROQ_API_KEY` is unset or offline, breach reports use built-in deterministic EN/KN templates.

## Run Locally

From the workspace root:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The store auto-seeds on first request with **120 synthetic users (`user_301`–`user_420`)**, primary demo user **`user_402` ("Sunita Rao")**, and minor demo user **`user_405` ("Aarav Rao", age 14)**.

## API Routes

### Governance & Simulation
- `GET /api/state?query=user_402&role=user` — Fetch subject & governance state
- `POST /api/middleware/access-check` (and `/api/seed-action`) — Execute a consent-gated outbound action (`200` / `403` / `423`)
- `POST /api/consent` — Toggle purpose-specific consent and append SHA-256 hash-chained log
- `GET /api/consent/verify` — Verify hash chain integrity
- `POST /api/consent/verify` — Simulate tampering on a log row
- `POST /api/guardian/oauth` & `POST /api/guardian/verify` — Simulated DigiLocker minor guardian OAuth
- `POST /api/erasure` — Execute 3-layer erasure + anonymise orders + issue certificate & tombstone
- `POST /api/erasure/minimize` — Strip optional tracking fields for withdrawn users
- `POST /api/erasure/opera-sweep` — Purge stale session caches and trim profiles inactive ≥ 7 days
- `POST /api/retention` — Update retention days (`7` / `30` / `90`) or simulate retention expiry
- `GET /api/storage/inspect?role=regulator&otp=123456&userId=user_402` — Regulator-only read-only raw storage inspector
- `POST /api/breach/simulate` — Simulate 120-user bulk leak and generate scoped incident report + EN/KN alerts + draft regulator JSON
- `GET /api/v1/internal/users-dump-fake` — Honeypot decoy endpoint (locks database with `423`)
- `POST /api/security/unlock` — Unlock honeypot-sealed database with Regulator role + sandbox OTP `123456`
- `POST /api/reset` — Reset and re-seed all 3 layers with 120 synthetic users

### Supabase Integration & Auth
- `GET /api/supabase-test` — List rows from `connection-test` (or report missing Secrets safely)
- `POST /api/supabase-test` — Insert a test row into `connection-test` and return updated rows
- `POST /api/auth/signin` — Email/password sign-in via Supabase Auth
- `POST /api/auth/signup` — Create account via Supabase Auth
- `POST /api/auth/signout` — Local sign-out scoped to the caller bearer token

## Sandbox Demo Codes
- **2FA OTP (Unmask PII, Raw Inspector, Unlock DB):** `123456`
- **DigiLocker Sandbox OAuth:** No Aadhaar or Govt ID inputs; simulated token redirect only.
