# Reticle Systems

> Build fast. Launch safely.

**AI Assistant: O.D.I.N. (Optical Diagnostic & Inspection Network)**

Launch readiness and security audit platform for AI-built applications.

Reticle Systems helps non-technical founders and AI-assisted builders check whether their project is safe, structured, visible, and ready to launch.

**Current maturity:** The legacy audit flow remains available, and the Phoenix refocus now has a provider-independent ProjectSpec core, schema-driven Website/Game questions, deterministic technology rules, readiness checks, and compiler exports. Supabase auth, dashboard, URL scanning, and deterministic secret scanning remain available on the legacy surface. See [Reticle Phoenix Source of Truth](RETICLE_SOURCE_OF_TRUTH.md) and [Current Build Status](CURRENT_BUILD_STATUS.md).

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Supabase project (for backend)
- Stripe account (future, for payments)
- OpenAI API key (future, for AI reports)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd reticle-systems

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local
```

Edit `.env.local` with your Supabase project URL and anon key. Only `VITE_SUPABASE_*` values are exposed to the browser. Keep Stripe secrets, OpenAI keys, and service-role keys backend-only.

### Development

```bash
npm run dev          # Start Vite dev server (port 5173)
npm run type-check   # TypeScript --noEmit
npm run lint         # ESLint
npm run format       # Prettier write
npm run format:check # Prettier check
npm test             # Vitest unit tests
npm run test:functions  # Deno tests for edge-function modules
npm run check:secrets   # Repository secret scan
```

### Build

```bash
npm run build     # tsc && vite build
npm run preview   # Preview production build
```

## Project Structure

```text
reticle-systems/
  src/
    components/
      AuthGuard.tsx
      layout/
        Header.tsx
        Layout.tsx
      ui/
        FindingCard.tsx
        GuidedSetupChecklist.tsx
        ProfessionalisationLevelCard.tsx
        ProgressScanner.tsx
        RepairPromptCard.tsx
        ScoreDial.tsx
        TypewriterText.tsx
        VerificationStatusBadge.tsx
    hooks/
      useAudit.ts
      useProjects.ts
    lib/
      constants.ts
      queryClient.ts
      supabaseClient.ts
      storage/
        index.ts
        localStorageAdapter.ts
        supabaseAdapter.ts
        types.ts
    pages/
      Auth.tsx
      Dashboard.tsx
      Home.tsx
      Intake.tsx
      Report.tsx
    stores/
      authStore.ts
      intakeStore.ts
    types/
      database.ts
      report.ts
    App.tsx
    main.tsx
  supabase/
    migrations/
      001_initial_schema.sql
    functions/
      scan-url/
        index.ts
    config.toml
  docs/
    (see AI_INDEX.md for documentation map)
  AI_INDEX.md
  package.json
  vite.config.ts
  tsconfig.json
  vercel.json
```

## Tech Stack

### Frontend

- Vite 5
- React 18
- TypeScript 5 (strict mode)
- Tailwind CSS 3
- React Router 6
- TanStack Query 5
- Zustand 4
- Framer Motion 10
- Radix UI primitives

### Backend

- **Supabase** (canonical) — Authentication, PostgreSQL, Edge Functions, Storage
- Firebase (legacy/experimental — not used by frontend; see [Architecture](ARCHITECTURE.md))

### Planned Integrations

- Stripe — payment processing (not yet implemented)
- OpenAI — AI-powered report generation (not yet implemented)
- GitHub OAuth — repository import (not yet implemented)
- Gitleaks, Semgrep — code scanning (not yet implemented)

## Current Status

See [Current Build Status](CURRENT_BUILD_STATUS.md) for the full feature matrix.

**What is implemented:**

- Supabase authentication (email/password; **bypass removed**; email verification required)
- Guided project intake (10-step question flow)
- Project dashboard with professionalisation levels
- Report page with score dials, findings, repair prompts, and a SECRETS tab
- URL scanning via Supabase Edge Function (ownership + SSRF hardened)
- **Deterministic secret scanning** via `scan-secrets` Edge Function
- Free/paid report gating infrastructure
- Storage adapter pattern (Supabase + localStorage fallback; per-user private uploads)
- Full database schema with hardened RLS policies (migrations 001–003) + pgTAP test suite
- Automated tests (Vitest + Deno) and a CI workflow

**What is NOT yet implemented:**

- Payment processing (Stripe)
- AI-powered report generation (OpenAI)
- Code/ZIP scanning (Semgrep, npm audit, Gitleaks)
- Rate limiting on edge functions
- Deployment/execution of migrations and edge functions against live Supabase
- Monitoring
- Idea Architect / Idea Miner
- ADR-0035 Launch Studio (planned, not implemented)

## Security

Reticle Systems must be safer than the projects it audits.

See [SECURITY.md](SECURITY.md) for detailed security policies and requirements.

### Key Principles

- No secrets in frontend code
- Row-Level Security on all user-owned data
- Webhook signature verification (required before payments go live)
- Server-side ownership checks
- Structured AI outputs (required before AI integration)
- Audit logging

## Environment Variables

### Frontend (safe to expose)

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_ENABLE_PAYMENTS=false
VITE_ENABLE_AI_FEATURES=false
VITE_ENABLE_REPO_SCAN=false
```

### Backend (secrets only — never in frontend code)

```env
OPENAI_API_KEY=sk-your-key
STRIPE_SECRET_KEY=sk_test_your-key
STRIPE_WEBHOOK_SECRET=whsec_your-secret
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GITHUB_APP_PRIVATE_KEY=your-github-private-key
```

## Documentation

- [AI Index](AI_INDEX.md) — Orientation for coding agents and new contributors
- [Unified Source of Truth Build Plan](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md) — Canonical product specification
- [Current Build Status](CURRENT_BUILD_STATUS.md) — What is actually implemented
- [Architecture](ARCHITECTURE.md) — Current and target architecture
- [Roadmap](ROADMAP.md) — Ordered implementation sequence
- [ADR Index](ADR_INDEX.md) — Architectural decision records
- [Security Policy](SECURITY.md) — Security requirements
- [Privacy Policy](PRIVACY.md) — Data handling
- [Agent Rules](AGENT_RULES.md) — Rules for AI coding agents
- [Testing & Verification](TESTING_AND_VERIFICATION.md) — Test status and checklist

## Contributing

Before implementing features:

1. Read the [AI Index](AI_INDEX.md) for orientation.
2. Read the [Unified Source of Truth Build Plan](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md).
3. Follow the [Agent Rules](AGENT_RULES.md).
4. Check the [Current Build Status](CURRENT_BUILD_STATUS.md) to avoid duplicating work.
5. Add tests or verification steps.
6. Keep UI minimal and guided, not chat-based.
7. Use TypeScript strict mode.

## Disclaimer

Reticle Systems provides automated risk assessment and remediation guidance. It does not guarantee that your product is secure and is not a substitute for professional penetration testing, legal advice, or compliance review.
