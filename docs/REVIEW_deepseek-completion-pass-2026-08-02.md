# Review — deepseek/completion-pass-2026-08-02

**Review date:** 2026-08-02
**Branch reviewed:** `deepseek/completion-pass-2026-08-02` @ `73e2e83` (+ review-fix commit)
**Fork point:** `ad953b1` (`origin/main`)
**Scope:** Autonomous completion pass — 8 commits, 82 files, +9,695 / −1,230 lines.
**Reviewer:** AI coding agent (this review was performed against the stated PR review areas).

---

## Verdict

The branch is **NOT yet production-ready**, but no critical regression or security break was found in the reviewed behaviour. The work is broadly consistent with its claims **except** where noted below. The most important outstanding items are **executing the RLS tests** (requires Docker/local Supabase), **deploying + verifying the edge functions**, and **scheduling dependency upgrades**.

## 1. Build and test results (verified from clean checkout)

| Check | Result |
|---|---|
| `npm ci` (clean install from lockfile) | ✅ |
| `npm run type-check` | ✅ 0 errors |
| `npm run lint` | ✅ 0 warnings |
| `npm run format:check` | ✅ |
| `npm run build` | ✅ (advisory: 1 chunk >500 KB) |
| `npm test` (Vitest) | ✅ 24/24 |
| `npm run test:functions` (Deno) | ✅ 32/32 |
| `npm run check:secrets` | ✅ no secrets detected |
| `npm audit` | ⚠️ **10 vulnerabilities (7 high, 3 moderate)** — see §7 |
| RLS pgTAP suite (`supabase db test`) | ⛔ **NOT RUN** (no Docker) |
| Live app / deployed functions | ⛔ NOT RUN (no credentials) |

## 2. Authentication and authorization

- ✅ **"Skip for now" bypass removed** from `Auth.tsx`.
- ✅ **Email verification** implemented: `authStore` exposes `emailVerified` (from `email_confirmed_at`), `resendVerification`, `refreshSession`; `AuthGuard` blocks unauthenticated **and** unverified users; `VerifyEmailNotice` provides resend/continue.
- ✅ No auth-side state is persisted to `localStorage` by app code (Supabase handles its own session persistence).
- ⚠️ **No automated tests** for the auth store/guard/notice — only the manual checklist. Recommend a Vitest component test with a mocked Supabase client.
- ⚠️ **No password-reset flow** (known gap, already documented in `TESTING_AND_VERIFICATION.md`).
- ⚠️ End-to-end verification requires a live Supabase project (documented as "IMPLEMENTED BUT UNVERIFIED" — accurate).

## 3. Edge Function authentication and safety

- ✅ `scan-url` and `scan-secrets` both: authenticate via `Authorization: Bearer` + `supabase.auth.getUser`.
- ✅ **Ownership enforced server-side** on both the audit job and the project (job must belong to the caller and `audit_job.project_id === projectId`). This is correct because the functions use the service-role client, which bypasses RLS.
- ✅ **SSRF guard** (`isPublicUrl`) blocks private/local hosts, IP literals, credentials in URLs, and non-http schemes; page fetches have a timeout and 5 MB cap.
- ✅ Errors are redacted (no internal detail leaked) and jobs are marked `failed` with the message.
- ⚠️ **No rate limiting** on public endpoints (AGENT_RULES #26). Documented as follow-up; add before public exposure.
- ⚠️ **Idempotency**: each client call creates a fresh `audit_job`; there is no idempotency key. A retry after a timeout can produce duplicate scans and duplicate `reports` rows. Acceptable today (each job is a distinct scan), but plan a dedup strategy when automating re-scans.

## 4. Supabase RLS correctness

- ✅ Migration `002` adds the missing update/delete policies, revokes client grants on server-only tables (`credits`, `credit_ledger`, `payments`, `ai_usage_logs`), adds `updated_at` triggers, and creates a **private per-user `uploads` bucket** with path-scoped policies.
- ✅ Migration `003` extends `audit_type` with `secret_scan`.
- ✅ pgTAP suite (`supabase/tests/rls_policies_test.sql`, 17 assertions) covers anon denial, ownership, server-only tables, and storage paths. **Fixed 2026-08-02**: the original version used `set_config('role', …)` which does not switch the SQL role (tests would have run as superuser, bypassing RLS) and manually inserted `profiles` rows that collide with the `on_auth_user_created` trigger. Now uses `set local role` / `set local request.jwt.claims` and relies on the trigger.
- ⛔ **RLS has still NOT been executed or verified** — requires `supabase start` + `supabase db test` (Docker daemon unavailable in this environment). This is the single most important outstanding verification and **must run before merge** per the merge gate. The pgTAP fixture inserts directly into `auth.users`; validate it still matches the installed Supabase version.

## 5. Stripe / payments / report-access enforcement

- ✅ No payment code exists that could be incorrect (nothing implemented).
- ⚠️ **Report access control is client-side presentation gating only.** `redactFindingsForFree` hides details in the UI, but the full findings are fetched from Supabase and remain readable via the API. This is **not a security boundary** and must not be presented as enforcement. Corrected in `src/lib/reportAccess.ts` doc note and in `WORK_STILL_TO_BE_DONE.md`; server-side redaction is required before paid enforcement goes live (consistent with AGENT_RULES #9).
- ✅ `hasPaidEntitlement()` is an explicit, documented Phase 2 placeholder.

## 6. Secret handling, environment, browser exposure

- ✅ Frontend uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (+ feature-flag env). **No service-role, Stripe, OpenAI, or GitHub keys in `src/`** (verified by grep).
- ✅ `.env.example` contains placeholders only; `SUPABASE_SERVICE_ROLE_KEY` documented as backend-only.
- ✅ No `.env*`, `.pem`, or service-account files tracked; `.gitignore` covers them.
- ✅ `scripts/check-secrets.mjs` passes and runs in CI; full branch history scanned for key patterns — only test fixtures/documentation matches found.
- ✅ Edge functions read secrets from `Deno.env` (never bundled).
- ℹ️ `firebase/functions/lib/index.js` (generated) is tracked — pre-existing; the whole folder is deprecated, so treat removal as a Phase 0 cleanup task.

## 7. Dependency vulnerabilities (`npm audit` — 10 remaining)

Non-breaking `npm audit fix` was applied (11 → 10; react-router-dom moved 6.20 → 6.30.4). Remaining:

| Package | Sev | Type | Fix |
|---|---|---|---|
| `react-router-dom`/`react-router` 6.30.4 | Moderate | **Runtime (shipped)** | Upgrade to v7.18+ (breaking). Low real-world exposure: client-side SPA, hardcoded `to` values; SSR vector not applicable. Upgrade before public launch. |
| `minimatch` 9.0.x (ReDoS) | High | Dev-only (`@typescript-eslint` v6) | Upgrade `@typescript-eslint` to v8 (breaking). |
| `esbuild` 0.21.x | Moderate | Dev-only (`vite` 5.4) | Upgrade `vite` to v8 (breaking; re-verify build + Vitest). |

All three require breaking upgrades with regression risk, so they were **documented as follow-up** (§3.4 of `WORK_STILL_TO_BE_DONE.md`) rather than force-applied. Dev-only findings do not ship to production; the react-router runtime item should be scheduled.

## 8. Upload limits and scanning limits

- ✅ Edge-function page fetches capped (timeout + 5 MB).
- ⚠️ **No file type/size/content validation** in the upload path (AGENT_RULES #21). Not wired to any UI yet, so low current risk — must be added before the ZIP-scan feature. Storage bucket policies (per-user paths) are in place in migration 002.

## 9. Retry and idempotency

- ⚠️ No idempotency keys on scans (see §3). Reports accumulate per scan; no uniqueness constraint. Fine for now, plan dedup for automated re-scans.

## 10. Mocks / placeholders vs real implementations

- ⚠️ **`Report.tsx` scan progress was misleading** — a simulated progress animation claimed "Checking for exposed secrets…", "Evaluating performance metrics…", "Assessing accessibility…", none of which `scan-url` performs. **Fixed in this review**: phases now only describe actual `scan-url` checks.
- ✅ `hasPaidEntitlement()` placeholder — explicit and documented.
- ✅ Firebase is deprecated, not a mock.
- ✅ No other mocks found; scoring/repair/secret logic is real and unit-tested.

## 11. Documentation claims vs code

- ✅ `CURRENT_BUILD_STATUS.md` uses "IMPLEMENTED BUT UNVERIFIED" accurately for auth, scanning, and RLS.
- ✅ Test counts in docs match reality (24 Vitest, 32 Deno).
- ⚠️ `WORK_STILL_TO_BE_DONE.md` claimed "repo is not pushed" — **stale**; corrected (branch is pushed, PR exists, CI will run on `pull_request` to `main`).
- ⚠️ Free/paid gating was not explicitly flagged as client-side-only — corrected (see §5).

## 12. Unintended / unrelated changes

- ℹ️ **The branch diff includes substantial pre-existing frontend work** (new UI component library, `Header`/`Layout`, `Dashboard` + `Report` rewrites, storage-adapter rewrite) bundled into the baseline commit `e8e0db4`. This is the previously uncommitted working tree, not new work in this pass, but it is **beyond the PR's stated scope list** and should be acknowledged/reviewed explicitly (or split out).
- ℹ️ `package-lock.json` change is from adding test dev-dependencies (intended).
- ℹ️ Pre-existing TS config warnings (`baseUrl` deprecation for TS7; `firebase/functions` `rootDir`) — low priority.

---

## Required before merge (merge gate)

1. **Run the RLS pgTAP suite** (`supabase start` + `supabase db test`) and fix any failures. — *blocked on Docker, cannot be done in this session.*
2. **Run CI on the PR** and fix failures.
3. **Deploy `scan-url` + `scan-secrets`** and complete live verification of auth, email verification, scans, and report rendering (update `TESTING_AND_VERIFICATION.md` checklist).
4. **Add auth component tests** (store/guard/notice).
5. **Schedule dependency upgrades** (react-router v7; `@typescript-eslint` v8; `vite` v8) — §3.4 of `WORK_STILL_TO_BE_DONE.md`.
6. **Add rate limiting and idempotency** before public exposure of the edge functions.
7. **Implement server-side report redaction** before enabling paid enforcement.
8. **Add upload validation** before any ZIP/repo upload feature ships.
9. **Decide disposition of the pre-existing frontend work** bundled in `e8e0db4` (keep-and-review vs split out).

## Resolved during this review

- ✅ Misleading scan-progress phase text corrected in `Report.tsx`.
- ✅ Client-side-only enforcement limitation documented in `reportAccess.ts`.
- ✅ Stale "not pushed" claim corrected and dependency-upgrade follow-up added in `WORK_STILL_TO_BE_DONE.md`.
- ✅ Non-breaking `npm audit fix` applied (lockfile updated).

See `docs/WORK_STILL_TO_BE_DONE.md` for the full outstanding-work list with instructions.

---

## Gate progress (2026-08-02)

### Gate 1 — CI

- **Status: not yet executed on GitHub.** The repo is public (`hourwise/Reticle-systems`) but there is **no open PR and 0 workflow runs** — CI has never run. The workflow only triggers on `push` to `main` or `pull_request` to `main`, and creating a PR requires GitHub credentials not available to this session.
- **Fix applied (commit `7207858`):** CI and `npm run test:functions` previously ran only `audit_test.ts` (18 tests); the `secrets_test.ts` suite (14 tests) was silently excluded. Both now run the whole `supabase/functions/_shared/` directory (32 tests).
- **Local simulation of every CI step passes:** `npm ci` → lint → type-check → format:check → build → Vitest 24/24 → `check:secrets` → Deno 32/32.
- **To trigger:** open a PR from `deepseek/completion-pass-2026-08-02` → `main` (or push to `main`). Then re-check Actions. No checks were weakened to make CI green.

### Gate 2 — Supabase RLS suite

- **Status: blocked by environment.** `supabase start` / `db reset` / `db test` require a Docker daemon. This machine has **no Docker daemon, no Docker Desktop, and no WSL distribution installed**, so the suite cannot be executed here (Supabase CLI 2.75.0 is installed and `supabase login` succeeded).
- **Fix applied (commit `3c3f5c6`):** corrected the pgTAP suite (role switching + profiles trigger collision; see §4).
- **To run (on a machine with Docker):**
  ```bash
  supabase start
  supabase db reset
  supabase db test
  ```
  Expected: 17 passing assertions. If `auth.users` fixture inserts fail on a newer Supabase version, complete the inserted columns to match that version's schema.

**Remaining hard gates for merge:** actual CI run on the PR, and execution of the RLS suite. Both require infrastructure (GitHub PR + Docker) outside this session's reach.
