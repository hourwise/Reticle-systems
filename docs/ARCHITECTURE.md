# Architecture — Reticle Systems

**Last updated:** 2026-07-12  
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
│  • PostgreSQL + RLS      │   │    (duplicate, not used by    │
│  • Edge Functions        │   │     frontend)                 │
│    └── scan-url          │   │  • No Firestore rules         │
│  • Storage (configured   │   │  • No Storage rules           │
│    but not wired to UI)  │   │  • Project: "vibesheild"      │
│                          │   │  • Not deployed/active        │
│  Project ID:             │   │                              │
│  clgjsuzpuqhtbhyrfpte    │   │                              │
└──────────────────────────┘   └──────────────────────────────┘
```

### What Does NOT Currently Exist

- No server-side AI calls (OpenAI, Claude, etc.)
- No Stripe integration
- No GitHub OAuth or repo access
- No file upload pipeline
- No secret scanning
- No code analysis (Semgrep, Gitleaks, npm audit)
- No automated tests
- No CI/CD
- No credit/payment enforcement
- No real O.D.I.N. orchestration (multi-model routing, planning, etc.)

### Auth Flow (Current)

```text
User signs up/in via Supabase Auth
        |
        v
authStore.onAuthStateChange updates Zustand
        |
        v
AuthGuard checks user !== null
        |
   ┌────┴────┐
   │  null?  │──Yes──▶ Redirect to /auth
   │         │
   │  user?  │──Yes──▶ Render children
   └─────────┘
        |
   BUT: /auth page has "Skip for now" button
   that navigates to /dashboard without auth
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

1. Remove or archive the `firebase/` directory once the Supabase path is confirmed stable.
2. Update all documentation references from "Firebase" to "Supabase".
3. If Firebase is retained for any specific capability, document the exact responsibility split and create an ADR.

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
| Auth enforcement | Supabase Auth + AuthGuard with bypass | Remove bypass; require email verification |
| Row-Level Security | Policies in migration | Must be tested and verified |
| API key exposure | Supabase anon key only (safe) | Maintain; never add service-role key to frontend |
| AI calls | None | Backend-only; never from browser |
| Payment trust | None | Webhook signature verification required |
| File uploads | Not implemented | Authenticated user paths; scan isolation |
| Report access | No server-side ownership check on report view | Must verify `project.user_id === auth.uid()` |
