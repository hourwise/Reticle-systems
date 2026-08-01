# Current Build Status

**Assessment date:** 2026-07-12  
**Branch:** `main` (working tree modified — documentation pass in progress)  
**Repository:** Reticle Systems (local working copy, may differ from public GitHub)

---

## Verification Commands Run

| Command | Result | Notes |
|---|---|---|
| `npm run type-check` | PASSED | Zero TypeScript errors |
| `npm run lint` | PASSED (1 warning) | Warning: react-hooks/exhaustive-deps in Intake.tsx; pre-existing |
| `npm run build` | PASSED | Builds successfully; 1 chunk >500 KB advisory (not blocking) |
| `npm run format:check` | NOT RUN | Prettier check not executed in this pass |
| `npm test` | NOT AVAILABLE | No test script defined in package.json |

---

## Feature Status Matrix

Statuses: VERIFIED IMPLEMENTED | IMPLEMENTED BUT UNVERIFIED | PARTIAL | UI SHELL / MOCK | SCAFFOLDED | PLANNED | BLOCKED | DEPRECATED / LEGACY

### Core Platform

| Feature | Status | Evidence |
|---|---|---|
| Public landing/marketing page | UI SHELL / MOCK | `Home.tsx` — HAL-inspired welcome screen with tagline, feature bullets, CTA buttons. No content pages, pricing page, or SEO landing content. |
| Authentication | PARTIAL | Supabase Auth sign-up/sign-in via `authStore.ts`. Auth guard on protected routes. "Skip for now" button bypasses auth entirely for demo. No email verification, password reset, or MFA. |
| Guided intake flow | IMPLEMENTED BUT UNVERIFIED | 10-step question flow in `Intake.tsx`. Collects project name, URL, builder, auth, payments, backend, status, audience. Saves to storage adapter. |
| Project creation and management | PARTIAL | `useProjects.ts` saves via storage adapter. Dashboard lists projects with CRUD. No real backend project management; relies on adapter (Supabase or localStorage). |
| Dashboard | UI SHELL / MOCK | `Dashboard.tsx` shows project cards, professionalisation levels, stats. Data is intake-derived, not scan-derived. Professionalisation levels are computed from intake answers, not real scan evidence. |
| Launch-readiness scoring | PARTIAL | Client-side heuristic scoring in `Report.tsx` (`computeScores`). No backend scoring. Scores are derived from intake answers, not real scanning. |
| Report generation | PARTIAL | Tabbed report UI in `Report.tsx` with score dials, findings cards, repair prompts. Findings are client-side heuristics from intake answers. Can display DB-stored findings from real scans. |
| Free vs paid report | PLANNED | Pricing tiers in `constants.ts` but no enforcement path. No payment integration. |
| Repair prompts and fix verification | PARTIAL | `RepairPromptCard.tsx` and `VerificationStatusBadge.tsx` exist. Prompts are generated from client-side findings. No re-scan verification loop connected to backend. |

### Scanning

| Feature | Status | Evidence |
|---|---|---|
| URL-only scanning | PARTIAL | Supabase Edge Function `scan-url/index.ts` performs real HTTP fetch, HTML parsing, SEO checks, and stores findings in DB. Frontend `useAudit.ts` calls it. Also a Firebase Cloud Function duplicate exists. Works when Supabase is configured. |
| ZIP/code/repository scanning | PLANNED | Types and storage adapter methods exist for file uploads. No scanning implementation. |
| Secret detection (Gitleaks) | PLANNED | Documented intent. No implementation. |
| Static analysis (Semgrep) | PLANNED | Documented intent. No implementation. |
| Dependency audit (npm audit) | PLANNED | Documented intent. No implementation. |
| Lighthouse integration | PLANNED | Documented intent. No implementation. |
| Firebase/Supabase config checks | PLANNED | Heuristic warnings in `Report.tsx` for Firebase/Supabase. No real config scanning. |

### Backend and Integrations

| Feature | Status | Evidence |
|---|---|---|
| Supabase (canonical backend) | PARTIAL | `supabaseClient.ts` configured. Auth, DB writes, Edge Functions active. RLS policies not verified. Full migration exists. |
| Firebase (legacy/experimental) | DEPRECATED / LEGACY | `firebase/` folder has a Cloud Function for URL scanning. No Firebase config files (firebase.json, firestore.rules, storage.rules). `.firebaserc` points to "vibesheild" project. Frontend code has zero Firebase imports. |
| Supabase Edge Functions | PARTIAL | `scan-url` function implemented and functional. No other edge functions. |
| Stripe payment integration | PLANNED | `VITE_ENABLE_PAYMENTS=false`. No Stripe SDK, webhooks, checkout, or credit fulfilment code. Payment types exist in DB schema only. |
| Stripe webhooks | PLANNED | No implementation. |
| Credit system | SCAFFOLDED | DB schema has `credits` and `credit_ledger` tables. No frontend or backend credit logic. |
| OpenAI API integration | PLANNED | `VITE_ENABLE_AI_FEATURES=false`. No OpenAI SDK or API calls anywhere. "Claude" only appears as a builder name in intake, not an API call. |
| GitHub import/export | PLANNED | No GitHub OAuth, repo access, or export code. |
| Storage / file uploads | SCAFFOLDED | `StorageAdapter` interface has `uploadFile`/`getFileUrl`. localStorage adapter throws "not supported". Supabase adapter delegates to Supabase Storage but upload logic is not wired to any UI. B2 env vars in `.env.example` but no B2 adapter exists. |
| Backblaze B2 | PLANNED | `.env.example` has B2 variables. No B2 adapter or implementation. |

### O.D.I.N. and AI Features

| Feature | Status | Evidence |
|---|---|---|
| O.D.I.N. branding | UI SHELL / MOCK | Name used throughout UI. No AI orchestration or multi-model routing. |
| O.D.I.N. guided voice/mentorship | PLANNED | Documented in ODIN Voice addendum. No implementation. |
| Idea Miner | PLANNED | Documented intent. No implementation. |
| Idea Architect / project-pack generation | PLANNED | Documented in Idea Architect build plan. No implementation. |

### Monitoring and Operations

| Feature | Status | Evidence |
|---|---|---|
| Monitoring/subscriptions | PLANNED | No implementation. |
| Automated tests | NOT AVAILABLE | No test script, test framework, or test files. |
| CI/CD | NOT AVAILABLE | No CI configuration. |
| Security rules verification | NOT VERIFIED | Supabase RLS policies in migration. Not tested. No Firebase rules files exist. |
| Privacy/retention enforcement | PLANNED | Privacy policy exists as document. No automated enforcement. |

### ADR-0035 Launch Studio

All ADR-0035 features are PLANNED unless evidence proves otherwise.

| Feature | Status | Evidence |
|---|---|---|
| Launch Studio (overall) | PLANNED | ADR-0035 accepted 2026-07-12. No implementation. |
| Store Asset Studio | PLANNED | No implementation. |
| Verified product claims | PLANNED | No implementation. |
| Privacy/secret validation of assets | PLANNED | No implementation. |
| Demo Video Studio | PLANNED | No implementation. |
| Launch Pack Generator | PLANNED | No implementation. |
| Dynamic Browser Validation | PLANNED | No implementation. |
| Agent Skill Scanner | PLANNED | No implementation. |
| Marketing-platform handoff | PLANNED | No implementation. |

---

## Known Blockers

1. **No automated test infrastructure** — required before production deployment per security policy.
2. **Payment integration not started** — blocks paid report tier and credit system.
3. **No CI/CD pipeline** — blocks reliable deployment.
4. **Supabase RLS not verified** — security risk for production data.
5. **Firebase/Supabase dual presence unresolved** — creates confusion for contributors.
6. **"Skip for now" auth bypass** — must be removed before production.
7. **No backend AI integration** — blocks real report generation, Idea Architect, O.D.I.N. guidance.

---

## High-Risk Gaps

1. **Client-side scoring is not trustworthy** — `computeScores` in `Report.tsx` generates scores from intake answers, not real evidence.
2. **No ownership enforcement verified** — Supabase RLS policies exist in migration but have not been tested.
3. **No secret scanning** — the product that promises to find exposed keys has no key-scanning capability.
4. **Auth bypass exists** — the "Skip for now" button lets anyone access the dashboard without authentication.
5. **No report access control** — report page URL uses project ID from URL params without verifying ownership server-side.

---

## Next Safest Implementation Sequence

1. **Remove "Skip for now" auth bypass** and add email verification.
2. **Add automated tests** — at minimum, TypeScript compilation check in CI and basic Supabase RLS policy tests.
3. **Verify and harden Supabase RLS policies** — test every table's ownership enforcement.
4. **Implement real URL scanning pipeline** — connect the existing Edge Function with proper progress tracking and error handling.
5. **Add secret detection** — integrate Gitleaks or a regex-based secret scanner as a backend function (deterministic, cheap, no AI needed).
6. **Implement Stripe checkout and webhooks** — unblock the paid report tier.
7. **Add OpenAI integration** — backend-only, for real AI-generated report summaries.
8. **Build Store Asset Studio (ADR-0035 Phase 1)** — first Launch Studio slice after core scanning is stable.

---

## Statement

This status reflects inspected local code at the assessment date. It is evidence-based, not aspirational. Where behaviour could not be verified (e.g. Supabase RLS, Edge Function runtime), the feature is marked as PARTIAL or IMPLEMENTED BUT UNVERIFIED.
