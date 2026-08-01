# Architecture — Reticle Systems

**Last updated:** 2026-08-01  
**Status:** Current-state and target architecture documented separately.

---

## Current Architecture (as implemented)

### What Runs in the Browser

```
┌─────────────────────────────────────────────────┐
│  Browser (React 18 SPA via Vite)                │
│                                                  │
│  Pages: Home, Auth, Intake, Dashboard, Report    │
│  State: Zustand (authStore, intakeStore)         │
│  Data: TanStack Query (configured, lightly used) │
│  Storage: Adapter pattern                        │
│    ├── Supabase PostgreSQL (preferred)           │
│    └── localStorage (fallback)                   │
│                                                  │
│  Auth: Supabase Auth (email/password)            │
│    └── onAuthStateChange listener                │
│                                                  │
│  Scan: Client calls Supabase Edge Function       │
│    via fetch() with auth token                   │
└─────────────────────────────────────────────────┘
```

### Backend Services

```
┌──────────────────────────┐   ┌──────────────────────────────┐
│  Supabase (canonical)    │   │  Firebase (legacy)            │
│                          │   │                              │
│  • Auth (email/password) │   │  • Cloud Function: scan-url   │
│    + email verification  │   │    (duplicate, not used by    │
│  • PostgreSQL + RLS      │   │     frontend)                 │
│    (migrations 001-003)  │   │  • No Firestore rules         │
│  • Edge Functions        │   │  • No Storage rules           │
│    ├── scan-url          │   │  • Project: "vibesheild"      │
│    └── scan-secrets      │   │  • Deprecated — see           │
│  • Storage (private      │   │    firebase/DEPRECATED.md     │
│    per-user 'uploads')   │   │  • Not deployed/active        │
│                          │   │                              │
│  Project ID:             │   │                              │
│  clgjsuzpuqhtbhyrfpte    │   │                              │
└──────────────────────────┘   └──────────────────────────────┘
```

### What Does NOT Currently Exist

- No server-side AI calls (OpenAI, Claude, etc.)
- No Stripe integration
- No GitHub OAuth or repo access
- No file upload pipeline (storage adapter exists; no UI)
- No code analysis (Semgrep, Gitleaks, npm audit)
- No credit/payment enforcement
- No real O.D.I.N. orchestration (multi-model routing, planning, etc.)

**Added since 2026-07-12:** deterministic secret scanning (`scan-secrets`), automated tests (Vitest + Deno), CI workflow, RLS hardening migration, free/paid report access infrastructure.

### Auth Flow (Current)

```text
User signs up/in via Supabase Auth
        |
        v
authStore.onAuthStateChange updates Zustand
        |
        v
AuthGuard checks user
        |
   ┌────┴──────┐
   │  null?    │──Yes──▶ Redirect to /auth
   │           │
   │  email    │──Yes──▶ Show VerifyEmailNotice
   │  unverified│        (blocked until confirmed)
   │           │
   │  verified?│──Yes──▶ Render children
   └───────────┘

Email confirmation required since 2026-08-01.
The former "Skip for now" bypass has been removed.
```

---

## Target Architecture (as planned)

### Service Boundaries

```
┌──────────────────────────────────────────────────────────┐
│  CDN / Hosting: Vercel                                   │
│  ┌────────────────────────────────────────────────────┐  │
│  │  React SPA (static assets)                         │  │
│  │  • Public pages (landing, marketing)               │  │
│  │  • Auth-gated pages (dashboard, intake, report)    │  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
         │                              │
         ▼                              ▼
┌─────────────────┐          ┌─────────────────────────────┐
│  Supabase       │          │  Backend Workers / Functions │
│  • Auth         │          │  • Scan orchestration        │
│  • PostgreSQL   │          │  • AI call routing           │
│  • Storage      │          │  • Secret scanning           │
│  • RLS + RPC    │          │  • Report generation         │
│  • Edge Funcs   │          │  • Stripe webhook handler    │
└─────────────────┘          │  • Credit management         │
         │                   │  • GitHub repo access        │
         ▼                   │  • ZIP processing            │
┌─────────────────┐          │  • Browser validation        │
│  External APIs  │          │    (ADR-0035, future)        │
│  • OpenAI       │          │  • Skill scanning            │
│  • Stripe       │          │    (ADR-0035, future)        │
│  • GitHub       │          └─────────────────────────────┘
└─────────────────┘
```

### Where Things Must Run

| Concern | Location | Reason |
|---|---|---|
| Auth UI | Browser | Supabase client SDK |
| Auth verification | Supabase | Managed auth service |
| Database queries | Supabase (via client SDK with RLS) | Row-Level Security enforces ownership |
| Privileged DB writes | Backend functions (Edge Functions or Workers) | Credits, payments, reports must be server-authoritative |
| URL scanning | Supabase Edge Functions (already implemented) | Server-side HTTP fetch + HTML parsing |
| Code/ZIP scanning | Backend workers | Requires filesystem access, external tools |
| AI calls (OpenAI, etc.) | Backend functions | API keys must never reach browser |
| Secret detection | Backend functions | Deterministic, no AI needed |
| Stripe checkout creation | Backend function | Stripe secret key required |
| Stripe webhook handling | Backend function | Signature verification required |
| Credit fulfilment | Backend function (triggered by webhook) | Must not trust frontend |
| Report generation | Backend function | AI calls + DB writes |
| File upload | Supabase Storage (via signed URLs from backend) | Ownership must be enforced server-side |
| Asset generation (ADR-0035) | Backend workers | Rendering, validation, privacy checks |
| Browser validation (ADR-0035) | Isolated backend worker | Sandboxed browser, credential isolation |
| Skill scanning (ADR-0035) | Backend worker | Package inspection, static analysis |

---

## Firebase / Supabase Reconciliation

### Decision

**Supabase is the canonical backend. Firebase is legacy/experimental and should be considered DEPRECATED.**

### Evidence

1. **Frontend uses Supabase exclusively.** All `src/` code imports `@supabase/supabase-js`. Zero Firebase imports exist in the frontend.
2. **Supabase has a complete migration** with tables, indexes, and RLS policies.
3. **Supabase Edge Function exists** (`scan-url`) and is called by the frontend.
4. **Firebase has no configuration files.** No `firebase.json`, no `firestore.rules`, no `storage.rules`. Only a `.firebaserc` pointing to "vibesheild".
5. **Firebase Cloud Function exists** (`firebase/functions/src/index.ts`) but is a near-duplicate of the Supabase Edge Function. It is not called by any frontend code.
6. **Environment variables in `.env` and `.env.example` are Supabase-only** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). No `VITE_FIREBASE_*` variables are set.

### Recommended Actions

1. ~~Remove or archive the `firebase/` directory once the Supabase path is confirmed stable~~ — **2026-08-01:** deprecation documented in `firebase/DEPRECATED.md`; physical removal remains pending production confirmation.
2. Update all documentation references from "Firebase" to "Supabase" — in progress; new docs use Supabase only.
3. If Firebase is retained for any specific capability, document the exact responsibility split and create an ADR — not applicable; no capability is retained on Firebase.

---

## How ADR-0035 Modules Attach (Future)

ADR-0035 modules attach to the existing architecture without contaminating the launch-readiness core:

```text
Existing Core                    ADR-0035 Launch Studio
─────────────                    ──────────────────────
Launch-readiness scan ─────────▶ Store Asset Studio
       │                                │
       ▼                                ▼
Verified findings ─────────────▶ Verified claim records
       │                                │
       ▼                                ▼
Repair prompts                 Claim-anchored asset gen
                                      │
                                      ▼
                               Privacy/secret validation
                                      │
                                      ▼
                               Launch Pack export
                                      │
                                      ▼
                               Marketing handoff (future)
```

**Key principle:** Launch Studio consumes evidence from the core scanner. It does not replace or bypass scanning. The scanner must be stable before Studio modules are built.

---

## Data Model Summary

See `supabase/migrations/001_initial_schema.sql` for the full schema. Key entities:

| Table | Purpose | Ownership |
|---|---|---|
| `profiles` | Synced with `auth.users` | By user ID |
| `projects` | User's audited projects | `user_id` FK to profiles |
| `project_answers` | Intake question responses | `user_id` + `project_id` |
| `audit_jobs` | Scan job tracking | `user_id` + `project_id` |
| `audit_findings` | Individual finding records | `user_id` + `project_id` |
| `reports` | Generated report summaries | `user_id` + `project_id` |
| `credits` | User credit balances | `user_id` |
| `credit_ledger` | Credit transaction history | `user_id` |
| `payments` | Stripe payment records | `user_id` |
| `ai_usage_logs` | AI API call tracking | `user_id` |
| `scanner_rules` | Reusable detection rules | Global (admin-managed) |

---

## Security Boundaries (Current vs Required)

| Boundary | Current State | Required State |
|---|---|---|
| Auth enforcement | Supabase Auth + AuthGuard; **bypass removed; email verification required** (2026-08-01) | Verify end-to-end on live Supabase |
| Row-Level Security | Policies in migrations 001–003; **pgTAP tests written** (2026-08-01) | Execute tests against local/remote Supabase |
| API key exposure | Supabase anon key only (safe); secret scanner in CI (`check:secrets`) | Maintain; never add service-role key to frontend |
| AI calls | None | Backend-only; never from browser |
| Payment trust | None | Webhook signature verification required |
| File uploads | Private per-user `uploads` bucket + RLS policies (migration 002); adapter uses signed URLs | Wire to UI; live verification |
| Report access | Edge functions verify ownership; RLS scopes client reads; free/paid gating infra added | Live verification; free tier enforcement when payments enabled |
