# Roadmap — Reticle Systems

**Last updated:** 2026-08-01
**Status:** Ordered by dependency, not feature excitement.

---

## Progress Update (2026-08-01)

- **Phase 0 (Stabilisation):** largely complete. Auth bypass removed, email verification flow added, edge-function ownership + SSRF checks added, automated tests (Vitest + Deno), CI workflow, lint/format fixes, Firebase deprecation documented. Remaining: execute RLS pgTAP tests (needs Docker/local Supabase), push CI.
- **Phase 1 (Launch-Readiness MVP):** secret detection implemented as the `scan-secrets` Edge Function. RLS hardening migration (002) and free/paid report gating infrastructure added. Remaining: apply migrations, deploy functions, rate limiting, manual QA.
- See [CURRENT_BUILD_STATUS.md](CURRENT_BUILD_STATUS.md) for the evidence-based feature matrix.

## Roadmap Principles

1. Each phase depends on the previous phase being stable.
2. ADR-0035 Launch Studio does not displace the launch-readiness core wedge.
3. Security and verification are prerequisites, not afterthoughts.
4. Features are not marked "done" until their security/backend path exists and is verified.

---

## Phase 0 — Stabilisation (Current)

**Goal:** Make the existing codebase trustworthy and contributor-ready.

- [x] Remove "Skip for now" auth bypass in `Auth.tsx`
- [x] Add email verification flow
- [ ] Verify all Supabase RLS policies *(pgTAP tests written; execution requires local Supabase/Docker)*
- [x] Add ownership checks to Edge Function (`scan-url`) *(and `scan-secrets`)*
- [x] Add automated tests (minimum: type-check in CI) *(Vitest + Deno; RLS tests written)*
- [x] Fix the one ESLint warning in `Intake.tsx`
- [x] Run `npm run format:check` and fix any issues
- [ ] Set up CI (GitHub Actions: lint, type-check, build) *(workflow added locally; not yet pushed/run)*
- [x] Document all environment variables in `.env.example`
- [ ] Remove or archive Firebase legacy code if confirmed unused *(deprecation documented in `firebase/DEPRECATED.md`; physical removal pending)*
- [x] Add `AI_INDEX.md` for agent orientation
- [x] Establish canonical documentation authority

---

## Phase 1 — Launch-Readiness MVP

**Goal:** A working, secure, end-to-end launch-readiness check that delivers real value.

- [ ] Production-ready Supabase RLS policies *(migration 002 written; not yet applied)*
- [ ] Real URL scanning pipeline (Edge Function is already built) *(hardened with ownership + SSRF; not deployed)*
- [x] Deterministic secret detection (regex-based, no AI needed) *(`scan-secrets` Edge Function + tests)*
- [ ] Dependency audit integration (npm audit or similar)
- [ ] HTTPS, SEO, and meta-tag scanning (Edge Function covers most) *(implemented; not deployed)*
- [ ] Server-side report generation (structured, no AI yet) *(implemented in `scan-url`)*
- [ ] Free report tier with limited findings *(infrastructure in `src/lib/reportAccess.ts`; active when payments enabled)*
- [ ] Project ownership enforcement on all API paths *(edge functions enforce; RLS policies written)*
- [ ] Proper error handling and rate limiting *(error handling improved; rate limiting outstanding)*
- [ ] Manual QA on all pages

---

## Phase 2 — Payment and Reporting

**Goal:** Monetise the product with paid reports.

- [ ] Stripe integration (checkout sessions)
- [ ] Stripe webhook handling with signature verification
- [ ] Credit system (purchase, consume, refund)
- [ ] Paid report tier (full findings, repair prompts, growth advice)
- [ ] Free vs paid report enforcement
- [ ] Credit balance display
- [ ] Payment history
- [ ] Idempotent credit fulfilment

---

## Phase 3 — AI-Powered Reports

**Goal:** Add real AI analysis to reports.

- [ ] OpenAI API integration (backend-only)
- [ ] Structured AI output with JSON schema validation
- [ ] AI-generated plain-English report summaries
- [ ] AI cost tracking and logging
- [ ] Model selection logic (cheapest capable model)
- [ ] AI failure handling and fallback
- [ ] Disclaimer on all AI-generated content

---

## Phase 4 — Repair & Verification Loop

**Goal:** Help users fix issues and verify fixes.

- [ ] "I've fixed it" → re-scan flow
- [ ] Verification status tracking per finding
- [ ] Score improvement on verified fixes
- [ ] Professionalisation level progression
- [ ] Repair prompt refinement

---

## Phase 5 — Deeper Scanning

**Goal:** Expand beyond URL-only scanning.

- [ ] GitHub OAuth and repo import
- [ ] ZIP upload with size limits and validation
- [ ] Gitleaks secret scanning
- [ ] Semgrep static analysis
- [ ] Framework and package detection
- [ ] Firebase/Supabase config risk checks
- [ ] CI/CD safety checks
- [ ] Environment variable exposure detection

---

## Phase 6 — Monitoring & Professionalisation

**Goal:** Keep users engaged after initial scan.

- [ ] Scheduled re-scans
- [ ] Dependency monitoring
- [ ] Score history and trends
- [ ] Email alerts for new vulnerabilities
- [ ] Professionalisation roadmap tracking

---

## Phase 7 — O.D.I.N. Guidance Layer

**Goal:** Begin the transition from scanner to mentor.

- [ ] O.D.I.N. voice/personality in reports
- [ ] Knowledge-level-adaptive responses
- [ ] Plain-English explanations with educational content
- [ ] Guided setup checklists
- [ ] Accessibility features (keyboard nav, screen reader, ARIA)

---

## Phase 8 — Idea Architect (Planning Module)

**Goal:** Help users before they build.

- [ ] Idea interview flow
- [ ] Project type detection
- [ ] Build plan generation
- [ ] Technology stack recommendations
- [ ] Budget estimation
- [ ] Project pack export

---

## Phase 9 — ADR-0035 Launch Studio

**Goal:** Evidence-grounded launch asset generation.

### 9a — Store Asset Studio (first Launch Studio slice)

- [ ] Screenshot upload
- [ ] Caption proposals
- [ ] Visual themes
- [ ] Ordering and preview
- [ ] Export presets (iOS, Android)
- [ ] Reusable asset manifests
- [ ] Source-build linkage

### 9b — Evidence and Privacy Validation

- [ ] Product claim records with verification states
- [ ] Secret and PII detection in assets
- [ ] Stale asset detection
- [ ] Repeatable regeneration

### 9c — Launch Pack Generator

- [ ] Social and website assets
- [ ] Open Graph and GitHub previews
- [ ] Product descriptions
- [ ] Launch pack export

### 9d — Demo Video Studio

- [ ] Storyboard generation from verified capabilities
- [ ] Screen recording import
- [ ] Narration and captions
- [ ] Scene-level review
- [ ] Multi-format export

### 9e — Dynamic Browser Validation

- [ ] Browser test runner (sandboxed)
- [ ] Risk-classified actions
- [ ] Evidence capture
- [ ] Tenant boundary testing

### 9f — Agent Skill Scanner

- [ ] Portable skill package inspection
- [ ] Malicious hook detection
- [ ] Permission analysis
- [ ] Trust state classification

---

## Phase 10 — Marketing Handoff (Future)

**Goal:** Structured export to external marketing/publishing systems.

- [ ] Campaign input preparation
- [ ] Verified claim manifest
- [ ] Brand manifest
- [ ] Approved asset bundle
- [ ] Audience segmentation suggestions

---

## Non-Goals (Explicitly Out of Scope)

- General-purpose design suite (Reticle is not Canva)
- Full video editor (Reticle is not CapCut)
- General browser automation platform
- Social media publishing or scheduling
- Campaign budget management
- Paid-ad optimisation
- Developer skill marketplace
- Hosting or domain registration
- Legal advice or compliance certification

---

## Dependency Graph (Simplified)

```text
Phase 0 (Stabilisation)
    │
    ▼
Phase 1 (Launch-Readiness MVP)
    │
    ▼
Phase 2 (Payment & Reporting) ──────┐
    │                               │
    ▼                               ▼
Phase 3 (AI Reports)          Phase 5 (Deeper Scanning)
    │                               │
    ▼                               │
Phase 4 (Repair & Verify) ◀─────────┘
    │
    ▼
Phase 6 (Monitoring)
    │
    ├──────────────────────────────┐
    ▼                              ▼
Phase 7 (O.D.I.N. Guidance)   Phase 8 (Idea Architect)
    │                              │
    └──────────┬───────────────────┘
               ▼
        Phase 9 (ADR-0035 Launch Studio)
               │
               ▼
        Phase 10 (Marketing Handoff)
```

---

## Statement

This roadmap is ordered by dependency. Phases may overlap in implementation but prerequisites must be stable before dependent phases ship. ADR-0035 is integrated at Phase 9 — after the launch-readiness core can supply trustworthy evidence.
