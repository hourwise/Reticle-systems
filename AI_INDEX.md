# AI_INDEX.md — Reticle Systems

> **For coding agents and new contributors.** Start here to understand the project in under two minutes.

---

## Project Summary

**Reticle Systems** is a launch-readiness and product-assurance platform for AI-built applications. Its first commercial wedge is **BuildProof / O.D.I.N. Review** — a guided, non-chat interface that checks AI-built projects for security, structure, SEO, and launch readiness.

**Current maturity:** Early frontend with Supabase authentication, guided intake, dashboard, and basic URL scanning. Not production-ready.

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
      useAudit.ts               # Scan orchestration + Supabase queries
      useProjects.ts            # Project CRUD via storage adapter
    lib/
      constants.ts              # Builders, pricing tiers, feature flags
      queryClient.ts            # TanStack Query config
      supabaseClient.ts         # Supabase client init
      storage/                  # Storage adapter pattern
        index.ts                # Adapter selector (Supabase → localStorage fallback)
        types.ts                # StorageAdapter interface
        localStorageAdapter.ts  # localStorage implementation
        supabaseAdapter.ts      # Supabase PostgreSQL implementation
    pages/
      Home.tsx                  # Landing page
      Auth.tsx                  # Sign in / sign up
      Intake.tsx                # 10-step guided project intake
      Dashboard.tsx             # Project list + professionalisation levels
      Report.tsx                # Tabbed report with findings + repair prompts
    stores/
      authStore.ts              # Zustand auth state + Supabase auth listener
      intakeStore.ts            # Zustand intake wizard state
    types/
      database.ts               # Database entity types
      report.ts                 # Finding, score, verification types
  firebase/                     # Legacy Firebase Cloud Function (NOT used by frontend)
    functions/
      src/index.ts              # URL scanning function (duplicate of Supabase version)
  supabase/                     # Canonical backend
    config.toml                 # Local Supabase config
    migrations/
      001_initial_schema.sql    # Full database schema (profiles, projects, audit_jobs, findings, reports, credits, payments, AI logs, scanner_rules)
    functions/
      scan-url/index.ts         # Supabase Edge Function: URL scanning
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
```

**No test command exists.** `npm test` will fail.

---

## Deployment

- **Frontend:** Vercel (see `vercel.json` — SPA rewrite rule)
- **Backend:** Supabase (hosted PostgreSQL + Edge Functions)
- **Legacy:** Firebase project "vibesheild" (not active)

---

## Security-Critical Files

These files enforce or describe security boundaries:

- `supabase/migrations/001_initial_schema.sql` — RLS policies (not verified)
- `src/stores/authStore.ts` — Auth state management
- `src/components/AuthGuard.tsx` — Route protection (currently has bypass)
- `src/lib/supabaseClient.ts` — Supabase client (anon key only)
- `docs/SECURITY.md` — Security requirements (stronger than current implementation)

---

## Files That Must Not Be Casually Edited

- `supabase/migrations/001_initial_schema.sql` — DB schema; requires migration strategy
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
