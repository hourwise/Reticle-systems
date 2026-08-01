# Testing & Verification — Reticle Systems

**Last updated:** 2026-07-12

---

## Current State

**No automated test infrastructure exists.** The `package.json` has no `test` script. No test framework (Jest, Vitest, Playwright, Cypress) is installed. No test files exist anywhere in the repository.

---

## Available Verification Commands

```bash
npm run type-check    # TypeScript --noEmit        → PASSES (0 errors)
npm run lint          # ESLint                      → PASSES (1 pre-existing warning)
npm run format:check  # Prettier check              → NOT YET RUN
npm run build         # Production build            → PASSES
```

---

## Manual Verification Checklist

### Authentication

- [ ] User can sign up with email/password
- [ ] User can sign in with email/password
- [ ] User can sign out
- [ ] AuthGuard redirects unauthenticated users to /auth
- [ ] **REMOVE "Skip for now" bypass before production**
- [ ] Password reset flow works
- [ ] Email verification works

### Project Management

- [ ] Authenticated user can create a project via intake
- [ ] Project appears in dashboard
- [ ] Project card shows correct metadata
- [ ] Project can be deleted
- [ ] User A cannot see User B's projects (requires RLS verification)

### URL Scanning

- [ ] Scan can be initiated from report page
- [ ] Scan progress is displayed
- [ ] Findings are stored in database
- [ ] Findings appear in report after scan
- [ ] Scan handles unreachable URLs gracefully
- [ ] Scan handles non-HTML responses gracefully
- [ ] Scan timeout is handled

### Report

- [ ] Report page loads for a valid project
- [ ] Score dials render correctly
- [ ] Findings are categorised by tab
- [ ] Repair prompts are generated
- [ ] Copy prompt button works
- [ ] Report shows appropriate message for project with no findings

### Scoring (Note: currently client-side heuristics)

- [ ] Scores update when findings change severity
- [ ] Scores are clamped to 0–100
- [ ] Score colours match thresholds

---

## Required Security Tests (Not Yet Implemented)

### Ownership Enforcement

- [ ] User cannot view another user's project via direct URL
- [ ] User cannot view another user's report
- [ ] User cannot consume another user's credits
- [ ] User cannot modify another user's project
- [ ] User cannot delete another user's project

### API Key Protection

- [ ] Supabase service-role key never appears in frontend bundle
- [ ] OpenAI key never appears in frontend bundle
- [ ] Stripe secret key never appears in frontend bundle
- [ ] No `.env` or `.env.local` files in build output

### Database Security (RLS)

- [ ] Unauthenticated requests cannot read any table
- [ ] Authenticated user can only read their own rows
- [ ] Authenticated user can only write rows with their own `user_id`
- [ ] `credits` table is not directly writable by clients
- [ ] `credit_ledger` table is not directly writable by clients
- [ ] `payments` table is not directly writable by clients

### Edge Function Security

- [ ] `scan-url` function rejects unauthenticated requests
- [ ] `scan-url` function verifies project ownership before writing findings
- [ ] `scan-url` function handles malformed URLs safely
- [ ] `scan-url` function does not expose internal error details

---

## Future Test Requirements

### Scanner Tests

- [ ] URL scanner correctly identifies missing HTTPS
- [ ] URL scanner correctly identifies missing title
- [ ] URL scanner correctly identifies missing meta description
- [ ] URL scanner correctly identifies missing OG tags
- [ ] URL scanner correctly counts H1/H2 headings
- [ ] URL scanner correctly checks robots.txt existence
- [ ] URL scanner correctly checks sitemap.xml existence
- [ ] Secret scanner detects common API key patterns
- [ ] Secret scanner detects `.env` file exposure
- [ ] Secret scanner does not false-positive on benign strings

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

For when testing is implemented:

- **Unit/Integration:** Vitest (native Vite integration, fast)
- **Component:** React Testing Library + Vitest
- **E2E:** Playwright (browser automation, also needed for ADR-0035 dynamic validation)
- **API/Edge Function:** Supabase local development + Vitest
- **Security Rules:** Supabase local development + custom RLS test scripts
- **CI:** GitHub Actions (not yet configured)

---

## What Blocks Production Release

1. No automated tests of any kind.
2. Auth bypass ("Skip for now") still present.
3. Supabase RLS policies not verified.
4. No backend ownership checks for privileged operations.
5. No Stripe webhook verification.
6. No secret scanning capability (contradicts product promise).

---

## Statement

This document describes the testing posture as inspected. Where tests are listed as "not yet implemented", they do not exist in the repository. Do not claim tests exist if you have not written them.
