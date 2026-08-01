# AI_INDEX.md — Reticle Systems

> **For coding agents and new contributors.** Start here to understand the project in under two minutes.

---

## Project Summary

**Reticle Systems** is a launch-readiness and product-assurance platform for AI-built applications. Its first commercial wedge is **BuildProof / O.D.I.N. Review** — a guided, non-chat interface that checks AI-built projects for security, structure, SEO, and launch readiness.

**Current maturity:** Supabase auth (bypass removed, email verification required), guided intake, dashboard, URL scanning, and deterministic secret scanning. Automated tests (Vitest + Deno), CI workflow, and hardened RLS are in place but not yet deployed/verified against live Supabase.

---

## Documentation Authority

| Tier | Document | Purpose |
|---|---|---|
| **Binding** | [ADR Index](ADR_INDEX.md) | All accepted architectural decisions. Currently ADR-0035 only. |
| **Binding** | [ADR-0035](ADR-0035-EVIDENCE-GROUNDED-LAUNCH-STUDIO-AND-DYNAMIC-VALIDATION.md) | Launch Studio architecture. Accepted, not implemented. |
| **Canonical** | [Unified Source of Truth Build Plan](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md) | Product scope, architecture, roadmap, feature inventory. **Read this first after the README.** |
| **Operational** | [README](README.md) | Quick start, stack, project structure. |
| **Operational** | [Current Build Status](CURRENT_BUILD_STATUS.md) | What is actually implemented. Inspected 2026-07-12. |
| **Operational** | [Architecture](ARCHITECTURE.md) | Current and target architecture. |
| **Operational** | [Testing & Verification](TESTING_AND_VERIFICATION.md) | Available commands, missing tests, manual checklist. |
| **Operational** | [Roadmap](ROADMAP.md) | Ordered, dependency-aware implementation sequence. |
| **Operational** | [Work Still To Be Done](WORK_STILL_TO_BE_DONE.md) | Outstanding work and blocker-clearing instructions. |
| **Operational** | [Security Policy](SECURITY.md) | Non-negotiable security requirements. |
| **Operational** | [Privacy Policy](PRIVACY.md) | Data handling and retention. |
| **Operational** | [Agent Rules](AGENT_RULES.md) | Rules for AI coding agents. |
| **Operational** | [Docs Hierarchy](docs%20hierarchy.md) | Classification of all documents. |
| **Historical** | Various in `docs/` | See Docs Hierarchy for classification of older documents. |

---

## Directory Map

```text
reticle-systems/
  src/                          # Frontend source (React 18 + TypeScript + Vite)
    App.tsx                     # Route definitions
    main.tsx                    # Entry point
    index.css                   # Global styles + Tailwind
    components/
      AuthGuard.tsx             # Route protection (bypassed by "Skip for now")
      layout/
        Header.tsx              # Navigation header
        Layout.tsx              # Page shell
      ui/                       # Reusable UI components
    hooks/
      useAudit.ts               # Scan orchestration (url + secret scans) + Supabase queries
      useProjects.ts            # Project CRUD via storage adapter
    lib/
      constants.ts              # Builders, pricing tiers, feature flags
      queryClient.ts            # TanStack Query config
      supabaseClient.ts         # Supabase client init
      scoring.ts                # Intake findings + heuristic scoring (unit-tested)
      repairPrompts.ts          # Repair prompt generation (unit-tested)
      url.ts                    # URL normalisation (unit-tested)
      reportAccess.ts           # Free/paid report gating (unit-tested)
      storage/                  # Storage adapter pattern
        index.ts                # Adapter selector (Supabase → localStorage fallback)
        types.ts                # StorageAdapter interface
        localStorageAdapter.ts  # localStorage implementation
        supabaseAdapter.ts      # Supabase PostgreSQL implementation
    pages/
      Home.tsx                  # Landing page
      Auth.tsx                  # Sign in / sign up + email verification prompt
      Intake.tsx                # 10-step guided project intake
      Dashboard.tsx             # Project list + professionalisation levels
      Report.tsx                # Tabbed report (overview/security/secrets/seo/growth/repairs)
    stores/
      authStore.ts              # Zustand auth state + Supabase auth listener
      intakeStore.ts            # Zustand intake wizard state
    types/
      database.ts               # Database entity types
      report.ts                 # Finding, score, verification types
    test/
      setup.ts                  # Vitest setup (@testing-library/jest-dom)
  firebase/                     # Legacy Firebase Cloud Function (DEPRECATED — see firebase/DEPRECATED.md)
  supabase/                     # Canonical backend
    config.toml                 # Local Supabase config
    migrations/
      001_initial_schema.sql    # Full database schema + base RLS
      002_harden_rls_and_storage.sql  # RLS hardening + per-user storage bucket
      003_extend_audit_types.sql      # audit_type includes secret_scan
    tests/
      rls_policies_test.sql     # pgTAP RLS test suite (run with `supabase db test`)
    functions/
      scan-url/index.ts         # Edge Function: URL scanning (ownership + SSRF hardened)
      scan-secrets/index.ts     # Edge Function: deterministic secret scanning
      _shared/audit.ts          # Shared audit logic (Deno-tested)
      _shared/audit_test.ts     # 18 Deno tests
      _shared/secrets.ts        # Shared secret-detection logic (Deno-tested)
      _shared/secrets_test.ts   # 14 Deno tests
  scripts/
    check-secrets.mjs           # Repository secret scanner (`npm run check:secrets`)
  .github/
    workflows/ci.yml            # CI: lint, type-check, format, build, Vitest, Deno, secrets
  docs/                         # All documentation (see hierarchy)
  dist/                         # Build output (generated — do not edit)
  node_modules/                 # Dependencies (generated — do not edit)
```

---

## Source vs Generated Files

- **Source:** `src/`, `supabase/`, `firebase/functions/src/`, `docs/`, `index.html`, config files at root
- **Generated:** `dist/`, `node_modules/`, `firebase/functions/lib/`, `supabase/.temp/`
- **Do not casually edit:** `package-lock.json`, `supabase/.temp/`, `firebase/functions/lib/`

---

## Build, Lint, Type-Check, Test Commands

```bash
npm install           # Install dependencies
npm run dev           # Start dev server (Vite, port 5173)
npm run type-check    # TypeScript --noEmit
npm run lint          # ESLint
npm run format:check  # Prettier check
npm run format        # Prettier write
npm run build         # Production build (tsc + vite build)
npm run preview       # Preview production build
npm test              # Vitest unit tests (24 tests)
npm run test:functions # Deno tests for edge-function modules (32 tests)
npm run test:all      # Both test suites
npm run check:secrets # Repository secret scan
```

Edge-function tests require [Deno](https://deno.land) on PATH. RLS tests require local Supabase (Docker): `supabase start && supabase db test`.

---

## Deployment

- **Frontend:** Vercel (see `vercel.json` — SPA rewrite rule)
- **Backend:** Supabase (hosted PostgreSQL + Edge Functions)
- **Legacy:** Firebase project "vibesheild" (not active)

---

## Security-Critical Files

These files enforce or describe security boundaries:

- `supabase/migrations/001_initial_schema.sql` + `002_harden_rls_and_storage.sql` — RLS policies and storage bucket policies
- `supabase/tests/rls_policies_test.sql` — RLS invariant tests (run with `supabase db test`)
- `supabase/functions/_shared/audit.ts` — SSRF guard (`isPublicUrl`) + URL normalisation
- `supabase/functions/scan-url/index.ts` — ownership + SSRF checks before writing findings
- `supabase/functions/scan-secrets/index.ts` — deterministic secret detection
- `src/stores/authStore.ts` — Auth state + email verification
- `src/components/AuthGuard.tsx` — Route protection (blocks unverified emails)
- `src/components/VerifyEmailNotice.tsx` — Email verification prompt
- `src/lib/supabaseClient.ts` — Supabase client (anon key only)
- `src/lib/reportAccess.ts` — Free/paid report gating
- `scripts/check-secrets.mjs` — Repository secret scanner (CI)
- `docs/SECURITY.md` — Security requirements (stronger than current implementation)

---

## Files That Must Not Be Casually Edited

- `supabase/migrations/*.sql` — DB schema; requires migration strategy
- `supabase/tests/rls_policies_test.sql` — RLS invariants
- `supabase/functions/_shared/*` — Shared edge-function logic (must keep Deno tests green)
- `docs/SECURITY.md` — Security requirements are non-negotiable
- `docs/AGENT_RULES.md` — Agent rules are binding
- `package.json` — Scripts and dependencies
- `tsconfig.json` — TypeScript strict mode must stay enabled

---

## Reading Order for New Contributors

1. This file (AI_INDEX.md)
2. [README](README.md)
3. [Unified Source of Truth Build Plan](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md)
4. [Current Build Status](CURRENT_BUILD_STATUS.md)
5. [Architecture](ARCHITECTURE.md)
6. [ADR Index](ADR_INDEX.md)
7. [ADR-0035](ADR-0035-EVIDENCE-GROUNDED-LAUNCH-STUDIO-AND-DYNAMIC-VALIDATION.md)
8. [Security Policy](SECURITY.md)
9. [Agent Rules](AGENT_RULES.md)
10. [Roadmap](ROADMAP.md)
11. [Testing & Verification](TESTING_AND_VERIFICATION.md)
12. Inspect `src/App.tsx` for routes
13. Inspect `supabase/migrations/001_initial_schema.sql` for data model

---

## Key Terminology

- **Reticle Systems** — Parent product platform
- **O.D.I.N.** — Optical Diagnostic & Inspection Network, the AI orchestration layer
- **BuildProof** — First commercial wedge: launch-readiness review
- **Idea Architect** — Future planning/project-pack module (not implemented)
- **Idea Miner** — Future idea-discovery module (not implemented)
- **Launch Studio** — ADR-0035 feature set for evidence-grounded asset generation (planned)
