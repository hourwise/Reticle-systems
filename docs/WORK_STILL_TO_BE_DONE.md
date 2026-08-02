# Work Still To Be Done — Reticle Systems

**Report date:** 2026-08-01
**Author:** AI coding agent session
**Scope:** What remains after this session's autonomous work, with instructions.

---

## 1. What Was Completed This Session

All work was committed to `main` in increments (not pushed). Verification: `type-check` ✅, `lint` ✅ (0 warnings), `format:check` ✅, `build` ✅, Vitest 24 ✅, Deno 32 ✅, `check:secrets` ✅.

| Area | Delivered |
|---|---|
| Auth security | Removed "Skip for now" bypass; added email verification flow (`VerifyEmailNotice.tsx`, `AuthGuard` blocks unverified emails, `authStore` exposes `emailVerified`/resend/refresh) |
| Edge function security | `scan-url` refactored: explicit ownership checks, SSRF guard (`isPublicUrl`), timeout/size caps, batched inserts, shared `_shared/audit.ts` module (18 Deno tests) |
| Secret detection | New `scan-secrets` Edge Function + `_shared/secrets.ts` (14 Deno tests); `secret_scan` audit type (migration 003); "RUN SECRET SCAN" button + SECRETS tab in report |
| Database/RLS | Migration 002: missing RLS policies, server-only table revokes, `updated_at` triggers, private per-user `uploads` bucket + storage policies; pgTAP suite (`supabase/tests/rls_policies_test.sql`); storage adapter namespaces per-user + signed URLs |
| Test infrastructure | Vitest + jsdom + Testing Library (24 tests: scoring, repair prompts, URL utils, report access); `npm test` / `test:functions` / `test:all` scripts |
| Quality | Fixed `Intake.tsx` lint warning; formatted all sources |
| CI | `.github/workflows/ci.yml` (lint, type-check, format, build, Vitest, Deno, secret scan) |
| Secret scanning of repo | `scripts/check-secrets.mjs` + `npm run check:secrets` (passing) |
| Free/paid reports | `src/lib/reportAccess.ts` + tests; redaction + repair-prompt gating wired into report page (inactive until `VITE_ENABLE_PAYMENTS=true`) |
| Firebase | Deprecation documented (`firebase/DEPRECATED.md`) |
| Docs | Updated `CURRENT_BUILD_STATUS.md`, `ROADMAP.md`, `TESTING_AND_VERIFICATION.md`, `ARCHITECTURE.md`, `README.md`, `AI_INDEX.md` |

---

## 2. Blockers Hit (why autonomous work stopped)

1. **No Docker / local Supabase** — cannot run `supabase start` → RLS pgTAP tests and migrations 002/003 cannot be executed locally. *This is the primary blocker.*
2. **No live Supabase credentials in the workspace** — cannot deploy edge functions or verify auth/email verification end-to-end.
3. **No Stripe account/keys** — payment integration (Phase 2) requires real API keys and webhook configuration.
4. **No OpenAI key** — AI report generation (Phase 3) requires a backend key.
5. **No GitHub OAuth app credentials** — repo import (Phase 5) requires app setup.
6. **CI not yet run** — the branch is pushed to GitHub and a PR exists; the workflow (`.github/workflows/ci.yml`) triggers on `pull_request` to `main`, so it will run when the PR is opened/updated. Expect and fix any CI failures (the Deno job needs network access to esm.sh).
7. **No external scanning tools installed** (Semgrep, Gitleaks, Lighthouse) — dependency/static scans need tooling or third-party services.

---

## 3. Work Still To Be Done (with instructions)

### 3.1 Blocker-clearing (do these first — they are prerequisites for everything else)

1. **Install Docker Desktop** and start it, then:
   ```bash
   supabase start            # boots local Postgres + Edge Functions + Studio
   supabase db reset         # applies migrations 001–003 + seed
   supabase db test          # runs supabase/tests/rls_policies_test.sql (pgTAP)
   ```
   Fix any failing RLS assertions before proceeding. This validates the security invariants in `TESTING_AND_VERIFICATION.md`.
2. **Open/update the pull request to `main`** so CI (`.github/workflows/ci.yml`) runs — the workflow triggers on `pull_request` to `main`. Fix any CI failures (expect the Deno job to need network access to esm.sh).
3. **Create a `.env.local`** from `.env.example` with the real `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (anon key only — never the service-role key).

### 3.2 Deployment & verification (Phase 0/1 completion)

4. **Apply migrations to remote Supabase**:
   ```bash
   supabase link --project-ref <ref>
   supabase db push
   ```
5. **Deploy edge functions**:
   ```bash
   supabase functions deploy scan-url
   supabase functions deploy scan-secrets
   ```
   Set `SUPABASE_SERVICE_ROLE_KEY` (and `SUPABASE_URL`) as function secrets. Verify a scan against a test site.
6. **Verify auth end-to-end**: sign up → confirmation email → sign in → create project → run URL scan → run secret scan → view report incl. SECRETS tab. Update the manual checklist in `TESTING_AND_VERIFICATION.md`.
7. **Add rate limiting** to `scan-url`/`scan-secrets` (e.g. per-user in-memory counters or Supabase rate-limit config) — roadmap Phase 1 item.

### 3.3 Phase 2 — Payments

8. Implement Stripe Checkout session creation (new edge function `stripe-create-checkout`).
9. Implement `stripe-webhook` edge function with signature verification → idempotent credit fulfilment into `credit_ledger`/`credits` (tables exist).
10. Wire `hasPaidEntitlement()` in `src/lib/reportAccess.ts` to the credits system and flip `VITE_ENABLE_PAYMENTS=true` to activate the free/paid gating already built.

### 3.4 Dependency vulnerabilities (review finding, 2026-08-02)

`npm audit` reports **10 vulnerabilities (7 high, 3 moderate)** after the non-breaking `npm audit fix`. All are tooling/dependency upgrades — none block the reviewed behaviour, but they must be scheduled:

- **react-router-dom / react-router (moderate, RUNTIME)** — CVE-2025-68470 (open redirect via backslash) + SSR `deserializeErrors()` constructor injection. Currently `6.30.4`, which is still inside the affected range. Fix = upgrade to **react-router-dom v7.18+** (breaking major; app is a client-side SPA with hardcoded `to` values, so real-world exposure is low, but upgrade before public launch).
- **minimatch ReDoS (high, dev-only)** — via `@typescript-eslint` v6 toolchain. Fix = upgrade **@typescript-eslint to v8** (breaking).
- **esbuild (moderate, dev-only)** — dev-server vulnerability via `vite` 5.4. Fix = upgrade **vite to v8** (breaking; verify build and Vitest config after).
- After any of these, re-run `npm audit`, `npm ci`, and the full verification suite.

Run `npm audit` in CI as a scheduled/maintenance job (not a hard merge gate for dev-only findings).
11. Add payment UI: pricing page, credit balance display, payment history (roadmap Phase 2).

### 3.4 Phase 3 — AI-powered reports

12. Create a backend-only edge function calling OpenAI with **JSON-schema-validated structured output** (per `AGENT_RULES` #13, #6). Never call AI from the browser.
13. Log calls to `ai_usage_logs` (token counts + estimated cost — table exists). Add model-selection and graceful fallback.

### 3.5 Phase 4 — Repair & verification loop

14. Implement "I've fixed it" → re-scan flow using the existing `verification_status` field on `audit_findings` (update policy already added in migration 002). Update `VerificationStatusBadge` wiring.

### 3.6 Phase 5 — Deeper scanning

15. GitHub OAuth + repo import; ZIP upload (storage bucket + policies already prepared); then Gitleaks/Semgrep/npm-audit scanners using the `_shared/` module pattern.

### 3.7 Phase 7–10 — O.D.I.N., Idea Architect, ADR-0035 Launch Studio, Marketing Handoff

16. All remain **planned** (see `ROADMAP.md`). Build Store Asset Studio (Phase 9a) only after core scanning is stable per ADR-0035.

---

## 4. Safety / hygiene reminders

- **Never commit** `.env*`, keys, or service-account files — `.gitignore` covers them; `npm run check:secrets` enforces it in CI.
- **Never add the Supabase service-role key** to `VITE_*` or frontend code.
- Keep the `supabase/functions/_shared/*` Deno tests green when editing edge functions (`npm run test:functions`).
- Keep `docs/CURRENT_BUILD_STATUS.md` evidence-based: only mark features VERIFIED after live verification.

---

## 5. Final completion vision (recap)

The end state (from the [Unified Source of Truth](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md) and [ADR-0035](ADR-0035-EVIDENCE-GROUNDED-LAUNCH-STUDIO-AND-DYNAMIC-VALIDATION.md)):

- **Reticle Systems** platform with **O.D.I.N.** as the orchestration/mentorship layer; **BuildProof** as the first commercial wedge (launch-readiness + security audit).
- Secure, verified core: RLS tested, edge functions deployed, no auth bypass, no secrets exposed.
- Monetised reports (Stripe + credits), AI-assisted summaries (backend-only), repair/verify loop, deeper scanning (repo/ZIP/deps), monitoring, and finally the **Evidence-Grounded Launch Studio** (ADR-0035) that turns verified findings into launch assets without inventing claims.

The current codebase now has the security foundation, scanning engines (URL + secrets), test infrastructure, and CI in place. The remaining work is predominantly deployment, live verification, payments, AI, and the phased feature builds above.
