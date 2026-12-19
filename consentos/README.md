# ConsentOS — Drop-in Privacy Governance Engine

> **Give. Withdraw. Erase. Prove it.**
> **Guidance Only — Not Legal Certification (`DRAFT — Guidance Only`)**
>
> *System Limitations: Copies already shared with delivery partners or third parties, historical database backups taken prior to erasure, downloaded exports/screenshots, and emails/messages already sent cannot be recalled or erased by this engine.*

## Architecture

Single **Next.js 14 (App Router, TypeScript, Tailwind CSS)** project containing:
- **Seed Shopping App** (`Sunita / user_402`) with 5 middleware-gated outbound actions
- **ConsentOS Middleware APIs** (`/api/*`)
- **ConsentOS Governance Dashboard** (split-view, EN/ಕನ್ನಡ toggle, PII masking, search by `user_id` or SHA-256 `user_key`, 3 tabs)

### Two Distinct Persistent Storage Layers
- **Layer 1 — SQL Database (`data/consentos.db` via `better-sqlite3`):** `users`, `orders`, `consents`, `consent_logs`, `erasure_history`, `access_logs`, `incidents`, `blocked_attempts`
- **Layer 2 — Secondary Profile Store (`data/profile_store.json`):** `location_history`, `preferences`, `device_info`, `marketing_tags` keyed by `user_id`

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The database auto-seeds on first boot with **120 synthetic users (`user_301`–`user_420`)** and **`user_402` ("Sunita Rao")** as the primary demo user.

## API Routes
- `GET /api/state?query=user_402` — Fetch full subject & governance state (by `user_id` or SHA-256 `user_key`)
- `POST /api/seed-action` — Execute any of the 5 consent-gated app actions (`200 OK` vs `403 BLOCKED BY CONSENTOS`)
- `POST /api/consent` — Toggle purpose-specific consent and append SHA-256 hash-chained log
- `GET /api/consent/verify` — Verify hash chain integrity
- `POST /api/consent/verify` — Simulate tampering on a log row to prove detection
- `POST /api/erasure` — Execute two-layer erasure + anonymise orders + issue certificate
- `POST /api/retention` — Show simulated 7-day advance notice + execute +30d retention expiry erasure
- `POST /api/breach/simulate` — Bulk export 120 users, flag incident, generate EN/KN user alert + regulator draft
- `POST /api/reset` — Reset and re-seed Layer 1 & Layer 2 with 120 synthetic users

## Optional: Groq API Alert Polish
Copy `.env.example` to `.env.local` and set `GROQ_API_KEY`. When unset or offline, ConsentOS uses built-in deterministic English & Kannada alert templates.
