# Current Build Status

## Phoenix C3F-R3 interaction semantics - 2026-09-08

C3F-R3 is implemented on a new branch from the accepted C3F-R2 Game-audience
repair. Question answers now distinguish unanswered, answered, and deferred
states. Deferred required choices remain blocking unresolved work, stay visible
in the readiness summary, and can be resumed through the existing Define edit
path. Game experience, genre, and player mode accept deterministic multi-select
values while historical scalar answers remain readable.

Evidence adoption now exposes the exact reason for a disabled action. Exact
source wording is sufficient for an exact requirement candidate; custom wording
is visibly required only when edit mode is selected. Design-reference adoption
requires a confirmed area and a human carry-forward note because Reticle does
not infer design intent from an image. Website and Mobile audience journeys are
unchanged; the Mobile shared vocabulary was audited and remains appropriate.

The accepted R1/R2, C4, and C5 paths remain in use without schema or portable
format changes. Automated validation is recorded for this slice. C3F-R2 human
product acceptance and C5C human product acceptance remain not yet performed.

## Phoenix C3F-R2 Game audience repair - 2026-09-08

C3F-R2 is implemented on a new branch from the accepted C3F-R1 repair. Game now asks the
profile-owned `game.audience` question immediately after `game.experience`, using player-facing
choices such as a broad range of players, younger players, adults, experienced players, a
particular community, or just the creator and people they know. The shared `common.audience`
question remains unchanged for Website and Mobile because those choices are meaningful there.

Legacy Game `common.audience` answers remain parseable and are preserved in the saved answer map as
history, but they are not silently converted into the new Game audience meaning. Game audience
does not create requirements or infer difficulty, combat, multiplayer, platform, technology, age
rating, or accessibility. The existing ProjectSpec, readiness, technology, local persistence, and
C5A/C5B/C5C paths remain in use without format changes.

Automated C3F-R2, C4, and C5 regressions are covered by the validation record for this branch.
Human product acceptance has not been performed.

## Phoenix C3F-R1 bounded human-test repair - 2026-09-05

C3F-R1 is implemented on a new branch from the accepted C3F commit. Game intake now diverges
immediately after the project name into the stable `game.experience` question; the Website-shaped
`common.primary-purpose` answer remains readable as legacy Game history without changing the new
Game semantics. The References page now exposes the same explicit evidence-promotion controls as
Define and persists successful promotions through the canonical `ProjectSpec` path.

Focused Game, evidence, C4, C5A, and C5B regressions cover the bounded repair and portable
round-trip provenance. Automated validation is the only acceptance performed for this slice;
human product acceptance has not yet been performed.

## Phoenix C3F consumer language and natural conversation — 2026-09-05

C3F adds a presentation-only language boundary over the accepted C3E profile journeys. Website,
Game, and Mobile app questions now use domain-specific consumer wording through
`consumerQuestion`; option wording uses `humanLabel` where canonical labels must remain stable.
Review, checks, evidence use, project rules, technology recommendations, readiness, portable
projects, and recovery messages now lead with the user's decision or next action. Exact internal
IDs and states remain available under Technical details.

Representative Website, Game, and Mobile app regressions preserve the accepted C3E normalized
ProjectSpecs and canonical digests, while structural fingerprints protect question IDs, order,
answer mappings, conditions, requirement mappings, technology inputs, and readiness inputs. Human
product acceptance has not yet been performed.

## Phoenix C3E human-language and profile journeys — 2026-09-02

C3E is implementation-complete on the accepted C5C portable-project baseline
at `codex/reticle-phoenix-c3e-profile-journeys`. The normal definition journey
now offers exactly Website, Game, and Mobile app. A shared opening is followed
by genuinely profile-shaped questions: Website covers visitor capabilities,
content, submissions, accounts, and search visibility; Game covers player
actions, challenge, controls, world/progression, saving, multiplayer, audio,
and performance; Mobile app covers device targets, iOS/Android, offline use,
device features, data, notifications, and distribution.

Conditional prompts remain deterministic and irrelevant domain prompts are
suppressed. Structured origins receive useful profile-specific checks,
including negative checks; arbitrary custom statements receive no generic
filler and instead ask the person to write an observable check. Consumer
surfaces use ordinary language while IDs and diagnostic details remain behind
Technical details. Mobile App is canonical through ProjectSpec, readiness,
technology recommendations, local saved drafts, logical portable bundles, and
the existing `.reticle` container without changing C5A/C5B versions.

Focused C3E, C3D, C4, and C5 regressions are green. Human product acceptance
has not been performed in this environment.

## Phoenix C5C consumer portable-project journey — 2026-09-01

C5C adds a bounded local save/open journey around the accepted C5A/C5B
pipeline. The Export stage offers **Save portable project** with a calm
disclosure that the file includes locally stored evidence. The home/new-project
surface offers **Open portable project**, validates and previews a selected
`.reticle` file before the explicit **Open this project** action, and maps
invalid, tampered, incomplete, and collision results into consumer wording.
The adapter does not duplicate bundle/container validation or create authority;
import restores the canonical ProjectSpec and C4D sources locally. C5C human
product acceptance has not been performed; C3D human product acceptance remains
deferred.

## Phoenix C5B deterministic `.reticle` project container — 2026-09-01

C5B adds a deterministic physical ZIP-compatible container around the
accepted C5A logical portable bundle. Version 1 uses STORE/no compression,
fixed ZIP metadata, canonical entry order, strict allowlisted paths, CRC and
local-header verification, bounded in-memory parsing, and no filesystem
extraction. Physical export/import delegates logical digest, source closure,
authority, collision, and restoration semantics to C5A. The container hash is
transport integrity metadata separate from `canonicalDigest`; original
evidence bytes remain inert and local. C3D human product acceptance remains
deferred.

## Phoenix C5A deterministic portable project bundle core — 2026-09-01

C5A defines a fully local logical portable bundle containing normalized
canonical ProjectSpec state, a deterministic versioned manifest, and verified
original source bytes outside ProjectSpec. Export requires complete C4D source
closure and deduplicates sources by content hash. Import validates the complete
bundle, ProjectSpec canonical digest, evidence linkage, source sizes, and every
source hash before restoring an empty local environment; collisions and
storage failures are explicit and bounded. The core does not add archive
packaging, network transfer, execution, or authority transitions. C3D human
product acceptance remains deferred.

## Phoenix C4E deterministic local HTML evidence — 2026-09-01

C4E adds a separate versioned `htmlFacts` projection for bounded, local-only
HTML structure extraction. It records literal document metadata, headings,
links, media references, forms, scripts, styles, and colour literals without
navigation, resource loading, JavaScript execution, network access, framework
inference, or requirement mining. HTML bytes reuse the C4D content-addressed
local source store and can be re-extracted after reload. The C3D consumer flow
and C4A/C4B/C4C semantics remain protected; C3D human product acceptance is
still deferred.

## Phoenix C4D local evidence source persistence — 2026-09-01

C4D is implemented on the new `codex/reticle-phoenix-c4d-evidence-persistence`
branch from the accepted C4C-R1 commit. It stores original supported evidence
bytes in a versioned browser-local IndexedDB store keyed by verified SHA-256,
re-hashes bytes on read, restores normalized text sources after reload, and
supports bounded C4A/C4B/C4E re-extraction without changing evidence identity or
human authority. Missing, corrupt, unsupported, write, read, and quota states
remain explicit; raw bytes are excluded from ProjectSpec and local source
availability does not affect `canonicalDigest`. C3D human product acceptance
remains deferred.

## Phoenix C4C explicit evidence promotion — 2026-09-01

C4C is implemented on the new `codex/reticle-phoenix-c4c-evidence-promotion`
branch from the accepted C4B commit. It adds deterministic source citations
and explicit local promotion operations for requirement candidates, project
notes, visual direction, constraints, and observed image colours. Extracted
facts remain `EXTRACTED`; requirement candidates begin `USER_STATED` and
`CAPTURED`, and no priority, category, requirement, technology, or boundary
meaning is inferred from source text. Citation hashes, normalized text ranges,
extractor versions, stale detection, stable duplicate handling, and removal
semantics are covered by focused regressions. C3D human product acceptance
remains deferred.

## Phoenix C4B deterministic text evidence — 2026-09-01

C4B is implemented on the new `codex/reticle-phoenix-c4b-text-evidence`
branch from the accepted C4A commit. It adds local UTF-8 plain-text and
bounded Markdown structure facts with deterministic line normalization,
lexical counts, headings, list records, explicit URLs, colour-code literals,
and fenced-code records. HTML is recognized but unsupported; PDF, DOCX, OCR,
crawling, fetching, semantic mining, and AI remain out of scope.

Text facts remain a versioned `EXTRACTED` projection on `EvidenceItem`, separate
from user classifications and requirements. The C3D staged consumer journey
and C4A image extraction remain protected. C3D human product acceptance is
still deferred.

## Phoenix C4A deterministic image evidence — 2026-09-01

C4A is implemented on the new `codex/reticle-phoenix-c4a-image-evidence`
branch from the accepted C3D candidate. It adds a local, versioned PNG image
fact extractor with deterministic dimensions, reduced aspect ratio, exact
input byte size, bounded representative colours, explicit transparency
treatment, and visible safe failures for malformed or unsupported input.
Extracted facts remain `EXTRACTED` derived state and are kept separate from
user-supplied palettes and classifications. JPEG and WebP are recognized but
remain unsupported because this slice does not bundle deterministic decoders
for them. The architecture and guarantees are documented in
`docs/EVIDENCE_EXTRACTION.md`.

C4A does not alter the C3D staged consumer flow. C3D human product acceptance
remains deferred and no C4B work has started.

## Phoenix C3D progressive consumer flow — 2026-08-30

C3D is implemented as a bounded remediation on the accepted C3C baseline. The compiled definition
workspace now presents the normal consumer journey progressively as DEFINE → REFERENCES → REVIEW →
CHECKS → TECHNOLOGY → READINESS → EXPORT, with only the current stage visible. The reference tray
uses friendly, multi-select named colours plus advanced exact input; descriptive values use the
versioned Reticle convenience vocabulary `1.0.0` and preserve label/canonical/provenance metadata.
Readiness keeps the short human action list primary and technical checks disclosed.

The prior C3C browser journey was reported as failed. No new C3D human journey has been performed
in this environment, so implementation evidence and automated tests must not be described as human
product acceptance.

## Phoenix C3C consumer guided journey — 2026-08-30

C3C is implementation-complete on the accepted C3B baseline. Fresh Website and Game journeys
structure the intake around bounded selections, gate detailed technology controls behind explicit
guidance modes, and derive page/stored-information proposals from selected capabilities. The
normal review is grouped into consumer sections with explicit batch confirmation; deterministic
criteria can be batch-confirmed only when provenance and eligibility are present. Internal IDs,
rulesets, catalogue data, and provenance remain available through progressive technical disclosure.

The C3B/C3A reference manifests are unchanged. Human product acceptance has not been performed in
this environment; the browser checklist records the repeatable Website Pickles and gherkins and
deliberately vague Game journeys.

## Phoenix C3B guided definition — 2026-08-30

The bounded C3B slice is implemented on `codex/reticle-phoenix-refocus`. Website
intake now asks for visitor actions, content ownership, and account scope through
controlled choices; Game intake uses controlled player verbs and an expanded
camera choice. Unresolved answers remain blocking ProjectSpec decisions, while
`DONT_MIND` is recorded as explicit delegation to deterministic rules.

The local Reference Tray records pasted/uploaded references, URLs without
fetching, and explicitly entered colour palettes. Colour values normalize to
uppercase six-digit HEX. C3A remains the visual identity authority. MCP/WebMCP,
AI/OCR, cloud persistence, deployment, billing, and legacy removal remain out of
scope.

## Phoenix refocus — 2026-08-29

The dedicated Phoenix branch now contains the first local-first deterministic
definition slice. `ProjectSpec`, the question engine, Website/Game profiles,
evidence hashing/classification, technology rules, readiness/conflict analysis,
the Markdown/JSON compiler, and a Spec Kit-compatible exporter are implemented
and covered by the new Phoenix regression suite. The `/define` route is
available without authentication, provider credentials, or an LLM; legacy
authenticated routes are loaded behind a separate lazy boundary. The legacy
audit surface remains intact during the controlled migration.

The browser automation check could not run on this host because the bundled
Playwright wrapper requires a WSL distribution, which is not installed.

**Assessment date:** 2026-08-01
**Branch:** `main`
**Repository:** Reticle Systems (local working copy, may differ from public GitHub)
**Previous assessment:** 2026-07-12 (see git history)

---

## Verification Commands Run (2026-08-01)

| Command                        | Result  | Notes                                                        |
| ------------------------------ | ------- | ------------------------------------------------------------ |
| `npm run type-check`           | PASSED  | Zero TypeScript errors                                       |
| `npm run lint`                 | PASSED  | Zero warnings (previous 1 warning fixed)                     |
| `npm run format:check`         | PASSED  | All source files use Prettier style                          |
| `npm run build`                | PASSED  | Builds successfully; 1 chunk >500 KB advisory (not blocking) |
| `npm test`                     | PASSED  | 24 Vitest tests (4 files)                                    |
| `npm run test:functions`       | PASSED  | 32 Deno tests (audit + secrets shared modules)               |
| `npm run check:secrets`        | PASSED  | No secrets detected in repository                            |
| RLS tests (`supabase db test`) | NOT RUN | Requires local Supabase (Docker) — see Blocker 1             |
| Manual QA on live app          | NOT RUN | Requires real `.env` values — see Blocker 5                  |

---

## Feature Status Matrix

Statuses: VERIFIED IMPLEMENTED | IMPLEMENTED BUT UNVERIFIED | PARTIAL | UI SHELL / MOCK | SCAFFOLDED | PLANNED | BLOCKED | DEPRECATED / LEGACY

### Core Platform

| Feature                             | Status                     | Evidence                                                                                                                                                                                                                                              |
| ----------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public landing/marketing page       | UI SHELL / MOCK            | `Home.tsx` — HAL-inspired welcome screen. No content pages, pricing page, or SEO landing content.                                                                                                                                                     |
| Authentication                      | IMPLEMENTED BUT UNVERIFIED | Supabase Auth sign-up/sign-in via `authStore.ts`. **"Skip for now" bypass REMOVED** (2026-08-01). Email verification flow added (`VerifyEmailNotice.tsx`; `AuthGuard` blocks unverified emails). Requires live Supabase to verify end-to-end. No MFA. |
| Guided intake flow                  | IMPLEMENTED BUT UNVERIFIED | 10-step question flow in `Intake.tsx`. Saves to storage adapter.                                                                                                                                                                                      |
| Project creation and management     | PARTIAL                    | `useProjects.ts` via storage adapter. Dashboard lists projects with CRUD. RLS-scoped in Supabase mode.                                                                                                                                                |
| Dashboard                           | UI SHELL / MOCK            | `Dashboard.tsx` shows project cards, professionalisation levels, stats. Data is intake-derived, not scan-derived.                                                                                                                                     |
| Launch-readiness scoring            | PARTIAL                    | Client-side heuristic scoring extracted to `src/lib/scoring.ts` (unit-tested). Not backend scoring. Scores derived from intake answers until a live scan runs.                                                                                        |
| Report generation                   | PARTIAL                    | Tabbed report in `Report.tsx` with score dials, findings, repair prompts. Intake heuristics + DB-stored findings from real scans. **Added SECRETS tab** and free/paid report gating infrastructure (2026-08-01).                                      |
| Free vs paid report                 | PARTIAL                    | `src/lib/reportAccess.ts` implements free-tier redaction and repair-prompt gating (unit-tested). Active only when `VITE_ENABLE_PAYMENTS=true`. No payment integration yet.                                                                            |
| Repair prompts and fix verification | PARTIAL                    | `RepairPromptCard.tsx` + `VerificationStatusBadge.tsx` exist. Prompt generation extracted to `src/lib/repairPrompts.ts` (unit-tested). Gated by report access. No re-scan verification loop connected to backend.                                     |

### Scanning

| Feature                         | Status                     | Evidence                                                                                                                                                                                                                                                                                                                   |
| ------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL-only scanning               | IMPLEMENTED BUT UNVERIFIED | `scan-url` Edge Function refactored (2026-08-01): **ownership checks**, **SSRF guard**, timeout/size limits, batched inserts, shared audit module with **18 Deno tests**. Not yet deployed to remote Supabase.                                                                                                             |
| Secret detection                | IMPLEMENTED BUT UNVERIFIED | New `scan-secrets` Edge Function (2026-08-01): deterministic regex rules for AWS/GitHub/Stripe/OpenAI/Google keys, private keys, service-role JWTs, embedded Firebase/Supabase config, exposed `.env` detection. Shared module with **14 Deno tests**. Frontend "RUN SECRET SCAN" button on the report page. Not deployed. |
| ZIP/code/repository scanning    | PLANNED                    | No implementation.                                                                                                                                                                                                                                                                                                         |
| Static analysis (Semgrep)       | PLANNED                    | Documented intent. No implementation.                                                                                                                                                                                                                                                                                      |
| Dependency audit (npm audit)    | PLANNED                    | Documented intent. No implementation.                                                                                                                                                                                                                                                                                      |
| Lighthouse integration          | PLANNED                    | Documented intent. No implementation.                                                                                                                                                                                                                                                                                      |
| Firebase/Supabase config checks | PARTIAL                    | `scan-secrets` flags embedded Firebase config and Supabase references. Heuristic warnings also in intake-based findings.                                                                                                                                                                                                   |

### Backend and Integrations

| Feature                        | Status                     | Evidence                                                                                                                                                                                                                                             |
| ------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase (canonical backend)   | PARTIAL                    | `supabaseClient.ts` configured. Migrations 001–003. **Migration 002 hardens RLS** (missing update/delete policies, server-only table revokes, updated_at triggers, private per-user `uploads` bucket + storage policies). Not yet applied to remote. |
| Firebase (legacy/experimental) | DEPRECATED / LEGACY        | Explicitly documented in `firebase/DEPRECATED.md` (2026-08-01). Zero frontend imports. Archive/removal pending production confirmation.                                                                                                              |
| Supabase Edge Functions        | IMPLEMENTED BUT UNVERIFIED | `scan-url` + `scan-secrets` implemented with shared, tested modules. Not deployed.                                                                                                                                                                   |
| Stripe payment integration     | PLANNED                    | `VITE_ENABLE_PAYMENTS=false`. No Stripe SDK, webhooks, checkout, or credit fulfilment.                                                                                                                                                               |
| Credit system                  | SCAFFOLDED                 | `credits` + `credit_ledger` tables. `hasPaidEntitlement()` stub in `reportAccess.ts` ready for Phase 2.                                                                                                                                              |
| OpenAI API integration         | PLANNED                    | `VITE_ENABLE_AI_FEATURES=false`. No SDK or API calls.                                                                                                                                                                                                |
| GitHub import/export           | PLANNED                    | No GitHub OAuth or repo access.                                                                                                                                                                                                                      |
| Storage / file uploads         | PARTIAL                    | `supabaseAdapter` now namespaces uploads per-user and returns signed URLs for the private bucket (2026-08-01), matching migration 002 policies. Not wired to any UI.                                                                                 |
| Backblaze B2                   | PLANNED                    | B2 env vars documented. No adapter.                                                                                                                                                                                                                  |

### O.D.I.N. and AI Features

| Feature                          | Status          | Evidence                                      |
| -------------------------------- | --------------- | --------------------------------------------- |
| O.D.I.N. branding                | UI SHELL / MOCK | Name used throughout UI. No AI orchestration. |
| O.D.I.N. guided voice/mentorship | PLANNED         | Documented. No implementation.                |
| Idea Miner / Idea Architect      | PLANNED         | Documented. No implementation.                |

### Monitoring, Testing and Operations

| Feature                       | Status                     | Evidence                                                                                                                                                    |
| ----------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monitoring/subscriptions      | PLANNED                    | No implementation.                                                                                                                                          |
| Automated tests               | VERIFIED IMPLEMENTED       | Vitest (24 tests: scoring, repair prompts, URL utils, report access) + Deno (32 tests: audit + secrets shared modules).                                     |
| CI/CD                         | PARTIAL                    | GitHub Actions workflow added (`.github/workflows/ci.yml`: lint, type-check, format, build, Vitest, Deno tests, secret scan). Not pushed/run on GitHub yet. |
| Security rules verification   | IMPLEMENTED BUT UNVERIFIED | pgTAP RLS test suite written (`supabase/tests/rls_policies_test.sql`). Requires local Supabase (Docker) to execute.                                         |
| Privacy/retention enforcement | PLANNED                    | Privacy policy exists as document. No automated enforcement.                                                                                                |

### ADR-0035 Launch Studio

All ADR-0035 modules remain **PLANNED** (accepted for planning only). No implementation changes this assessment.

---

## Known Blockers (updated 2026-08-01)

1. **No local Supabase (Docker) available** — RLS pgTAP tests and migrations 002/003 cannot be executed locally. Requires `supabase start` on a machine with Docker.
2. **Payment integration not started** — blocks the paid report tier, credit fulfilment, and real free/paid enforcement.
3. **CI not pushed/run** — the workflow exists locally but has not executed on GitHub (repo not pushed).
4. **Edge functions not deployed** — `scan-url` (hardened) and `scan-secrets` (new) need `supabase functions deploy`.
5. **No live Supabase credentials in workspace** — prevents end-to-end verification of auth/email verification, scans, and storage.
6. **No backend AI integration** — blocks real report generation, Idea Architect, O.D.I.N. guidance.
7. **Manual QA not run** — requires a configured `.env.local`.

---

## Resolved Since 2026-07-12

- ✅ "Skip for now" auth bypass removed.
- ✅ Email verification flow added (client-side; requires live Supabase to confirm).
- ✅ Ownership checks added to `scan-url` and `scan-secrets` edge functions.
- ✅ SSRF guard added to edge functions.
- ✅ Automated test infrastructure added (Vitest + Deno).
- ✅ ESLint warning in `Intake.tsx` fixed; `format:check` passes.
- ✅ CI workflow added.
- ✅ Deterministic secret detection implemented (Phase 1).
- ✅ RLS hardening migration (002) + storage bucket policies written.
- ✅ Free/paid report access infrastructure added.
- ✅ Firebase legacy explicitly deprecated.
- ✅ Secret scanner (`npm run check:secrets`) added and passing.

---

## Next Safest Implementation Sequence (updated)

1. **Run RLS pgTAP tests** against a local Supabase (Docker) and apply migrations 002/003.
2. **Deploy edge functions** (`scan-url`, `scan-secrets`) to remote Supabase.
3. **Verify auth + email verification** end-to-end on the deployed project.
4. **Implement Stripe checkout + webhooks** — unblock paid tier and credits (wire `hasPaidEntitlement`).
5. **Add rate limiting** to edge functions.
6. **Add ZIP/repo scanning** (Phase 5) using the same shared-module pattern.
7. **Add OpenAI integration** backend-only for AI summaries (Phase 3).
8. **Build Store Asset Studio (ADR-0035 Phase 1)** after core scanning is stable.

---

## Statement

This status reflects inspected local code at the assessment date. It is evidence-based, not aspirational. Where behaviour could not be verified (e.g. Supabase RLS execution, Edge Function deployment, live auth), the feature is marked as IMPLEMENTED BUT UNVERIFIED.
