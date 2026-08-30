# Testing & Verification — Reticle Systems

**Last updated:** 2026-08-30

---

## Current State (2026-08-30)

The Phoenix C3B guided-definition slice adds deterministic regressions for
unresolved versus delegated answers, rule-suggested criteria provenance, and
canonical colour reference parsing. These are local ProjectSpec/UI checks; no
real-browser acceptance is claimed.

**Automated test infrastructure is now in place.**

- **Frontend unit tests:** Vitest + jsdom + Testing Library. 24 tests across 4 files covering scoring, repair prompts, URL utilities, and report-access redaction.
- **Edge function tests:** Deno (`deno test`) — 32 tests across the shared `audit` and `secrets` modules.
- **RLS tests:** pgTAP suite written at `supabase/tests/rls_policies_test.sql` (18 assertions). Requires local Supabase with Docker (`supabase db test`) — **not yet executed**.
- **Secret scan:** `npm run check:secrets` scans the repository for credential patterns.

Previous state (2026-07-12): no test framework, no test files.

---

## Available Verification Commands

```bash
npm run type-check      # TypeScript --noEmit               → PASSES (0 errors)
npm run lint            # ESLint                           → PASSES (0 warnings)
npm run format:check    # Prettier check                   → PASSES
npm run build           # Production build                 → PASSES
npm test                # Vitest unit tests                → PASSES (24 tests)
npm run test:functions  # Deno tests for edge-function modules → PASSES (32 tests)
npm run test:all        # Both test suites
npm run check:secrets   # Repository secret scan           → PASSES
# RLS tests (requires Docker):
#   supabase start
#   supabase db test
```

---

## Manual Verification Checklist

### Authentication

- [x] AuthGuard redirects unauthenticated users to /auth
- [x] **"Skip for now" bypass REMOVED** (2026-08-01)
- [x] Email verification flow implemented (`VerifyEmailNotice`) — **needs live Supabase to verify end-to-end**
- [ ] User can sign up with email/password (live verification)
- [ ] User can sign in with email/password (live verification)
- [ ] User can sign out (live verification)
- [ ] Password reset flow works (live verification)

### Project Management

- [ ] Authenticated user can create a project via intake (live verification)
- [ ] Project appears in dashboard (live verification)
- [ ] Project card shows correct metadata (live verification)
- [ ] Project can be deleted (live verification)
- [ ] User A cannot see User B's projects (requires RLS execution — pgTAP written)

### URL Scanning

- [x] Ownership checks implemented in `scan-url` (2026-08-01)
- [x] SSRF guard implemented (2026-08-01)
- [ ] Scan can be initiated from report page (live verification)
- [ ] Scan progress is displayed (live verification)
- [ ] Findings are stored in database (live verification)
- [ ] Scan handles unreachable URLs gracefully (live verification)
- [ ] Scan timeout is handled (live verification)

### Secret Scanning

- [x] `scan-secrets` edge function implemented + unit-tested (2026-08-01)
- [ ] Deployed and verified against a live site (requires deploy)
- [ ] Exposed `.env` detection verified live

### Report

- [ ] Report page loads for a valid project (live verification)
- [ ] Score dials render correctly (live verification)
- [ ] Findings are categorised by tab (incl. new SECRETS tab)
- [ ] Repair prompts are generated (gated by report access)
- [ ] Copy prompt button works (live verification)
- [ ] Free-tier redaction works when `VITE_ENABLE_PAYMENTS=true`

### Scoring (currently client-side heuristics, unit-tested)

- [x] Scores update when findings change severity (unit-tested via `computeScores`)
- [x] Scores are clamped to 0–100 (unit-tested)
- [x] Score colours match thresholds (unit-tested)

---

## Required Security Tests

### Ownership Enforcement

- [ ] User cannot view another user's project via direct URL (pgTAP written)
- [ ] User cannot view another user's report (pgTAP written)
- [ ] User cannot consume another user's credits (pgTAP written)
- [ ] User cannot modify another user's project (pgTAP written)
- [ ] User cannot delete another user's project (pgTAP written)

### API Key Protection

- [ ] Supabase service-role key never appears in frontend bundle (secret scan covers repo)
- [ ] OpenAI key never appears in frontend bundle
- [ ] Stripe secret key never appears in frontend bundle
- [ ] No `.env` or `.env.local` files in build output

### Database Security (RLS) — `supabase/tests/rls_policies_test.sql`

- [ ] Unauthenticated requests cannot read any table (pgTAP written)
- [ ] Authenticated user can only read their own rows (pgTAP written)
- [ ] Authenticated user can only write rows with their own `user_id` (pgTAP written)
- [ ] `credits` table is not directly writable by clients (pgTAP written)
- [ ] `credit_ledger` / `payments` / `ai_usage_logs` not directly writable (pgTAP written)
- [ ] Storage policies restrict uploads to the owner's folder (pgTAP written)

### Edge Function Security

- [x] `scan-url` / `scan-secrets` reject unauthenticated requests (implemented)
- [x] `scan-url` / `scan-secrets` verify project ownership before writing (implemented)
- [x] `scan-url` / `scan-secrets` reject non-public (SSRF) targets (implemented)
- [x] Edge functions do not expose internal error details (implemented)
- [ ] Live verification after deploy

---

## Future Test Requirements

### Scanner Tests

- [x] URL scanner checks HTTPS / title / meta / OG / H1/H2 / robots / sitemap (Deno tests)
- [x] Secret scanner detects common API key patterns (Deno tests)
- [x] Secret scanner detects `.env` file exposure (helper + edge function)
- [x] Secret scanner does not false-positive on placeholder strings (Deno tests)
- [ ] Dependency audit scanner tests (future)

### Payment Tests

- [ ] Stripe checkout session can be created
- [ ] Stripe webhook with valid signature adds credits
- [ ] Stripe webhook with invalid signature is rejected
- [ ] Duplicate webhook events are handled idempotently
- [ ] Credits are not added before webhook confirmation
- [ ] Free scan limit is enforced

### AI Integration Tests

- [ ] AI call logs are written with token counts
- [ ] AI responses are validated against JSON schema
- [ ] AI errors are handled gracefully
- [ ] AI costs are tracked per call

### ADR-0035 Launch Studio Tests (Future)

- [ ] Asset manifest is reproducible from same inputs
- [ ] Claims reference valid evidence
- [ ] Unverified claims are flagged
- [ ] Contradicted claims are blocked from export
- [ ] Privacy detection flags email addresses in screenshots
- [ ] Privacy detection flags API keys in screenshots
- [ ] Browser validation actions are classified by risk
- [ ] Destructive browser actions require approval
- [ ] Browser session credentials are cleared after test
- [ ] Skill scanner detects install hooks
- [ ] Skill scanner detects remote script execution

---

## Recommended Test Infrastructure

- **Unit/Integration:** Vitest ✅ installed (`npm test`)
- **Component:** React Testing Library ✅ installed (setup at `src/test/setup.ts`)
- **Edge Function:** Deno ✅ (`deno test`, shared modules under `supabase/functions/_shared/`)
- **Security Rules:** pgTAP suite written — run with `supabase db test` (requires Docker)
- **E2E:** Playwright — **not yet installed**
- **CI:** GitHub Actions workflow added (`.github/workflows/ci.yml`)

---

## What Blocks Production Release

1. RLS pgTAP tests not executed (requires Docker/local Supabase).
2. Edge functions not deployed to remote Supabase.
3. Live auth/email verification not performed.
4. No Stripe webhook verification.
5. No rate limiting on public endpoints.
6. No E2E tests (Playwright).
7. CI not run on GitHub (not pushed).

---

## Statement

This document describes the testing posture as inspected. Where tests are listed as "written" they exist in the repository; where they are marked live-verification they require a deployed backend. Do not claim tests pass if they have not been run.

