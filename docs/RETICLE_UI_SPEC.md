# Reticle Intelligent Precision UI Specification

This document records the C3 presentation contract and the bounded C3B/C3C guided-intake addenda for
Reticle Phoenix. It governs implementation rules; the small optional semantic fields required by
C3B remain part of the existing versioned ProjectSpec contract.

## Authority and scope

The normative local references are the sealed version 3 / latest Stitch screenshots in
`docs/ui-reference/`:

- `reticle_define_before_you_build_3`
- `start_new_project_3`
- `project_definition_workspace`
- `evidence_board_3`
- `project_readiness_report_2`

Earlier Stitch variants and the ignored full `Design/` export are reference/source material only.
The implementation preserves the existing
ProjectSpec, question-engine, requirement, evidence, technology-rule, readiness, compiler, and
export semantics. Presentation components read those records; they do not invent readiness scores,
confidence percentages, evidence interpretation, or technology acceptance.

The authority chain for this sealed reference set is explicit:

1. Existing Phoenix domain semantics are authoritative for behaviour.
2. This document is authoritative for Reticle Intelligent Precision implementation rules.
3. `docs/ui-reference/*.png` are the normative visual references.
4. `docs/ui-reference/DESIGN.md` supplies the approved design-system guidance.
5. `docs/ui-reference/MANIFEST.sha256` identifies the sealed reference set and its exact bytes.
6. The ignored full Stitch export is historical/source material only; it is not required to
   reproduce the approved UI direction.

If a prototype screenshot conflicts with semantic behaviour, semantic correctness wins. Prototype
mock data, auth/account imagery, notifications, old dates, and prototype-only content are not
required product behaviour.

## C3B guided definition addendum

C3A remains the approved visual identity and shell. The seven sealed images in
`docs/ui-reference/guided-intake/` define interaction patterns for guided intake only; they do not
replace `docs/ui-reference/DESIGN.md` or the C3A screenshots. They show the following bounded
patterns: single choice, multi-select, unresolved choice, technical guidance, descriptive
reference tray, colour-reference classification, and human-facing criterion review.

Guided definition is click-first. Website and Game questions use controlled choices when the
semantic vocabulary is known. Free text remains available for genuinely descriptive content such
as purpose, project name, unusual actions, player verbs, and custom constraints. The canonical
question model retains a machine-safe `value` and may provide `humanLabel`, `shortHelp`, and an
explicit semantic meaning for an unresolved or delegated option. Canonical vocabularies and
existing domain semantics always override prototype mock options.

`I haven't decided` / `Not sure` is an unresolved ProjectSpec decision and must never be emitted as
requirement content. `I don't mind` is a distinct, explicit delegation to deterministic rules. A
rule-suggested acceptance criterion is visibly separate from the requirement confirmation and
remains unresolved until the user accepts it. No percentages, AI styling, inferred image meaning,
or invented authority are part of this addendum.

The Reference Tray records pasted or uploaded files, URLs without fetching them, and explicitly
entered colour values. Colour values normalize to canonical six-digit uppercase HEX and remain
user-supplied evidence. Classification is explicit and uses the existing evidence vocabulary.

## C3C consumer journey addendum

Reticle structures first. The normal interaction hierarchy is select, multi-select, confirm,
modify, then type or paste only when the information is genuinely descriptive. The default Website
and Game journeys therefore use bounded consumer language and keep the question primary.

The Website sequence is project name, primary purpose, audience, visitor actions, relevant content
and ownership, account scope when capabilities make it relevant, deterministic page proposal,
deterministic stored-information proposal, devices, search discoverability, accessibility,
optional references, and finally technical guidance. The Game sequence uses bounded genre, player
verbs, dimensions, camera, controls, multiplayer, progression, art direction, platforms, optional
references, and technical guidance. `Something else` reveals a small contextual field and retains
the structured selections.

Technical guidance has three ordinary-language choices: keep it simple and receive a
recommendation, explain the options before choosing, or specify technology oneself. Assisted mode
does not ask framework, hosting, database, or engine questions. Expert mode exposes detailed
preferences after project definition. Delegating to the rules engine never accepts its
recommendation.

Page and stored-information proposals are deterministic candidates derived from explicit selected
capabilities. They must be shown and then confirmed or modified by the human before canonical
state changes. A fresh Website journey has no more than two required free-text answers before the
optional Reference step, and its honest bounded answer interactions target at least 70% selection.

Normal review says `Here's what Reticle understood`, groups statements into human sections, and
offers one explicit `Yes, that's right` batch confirmation. `How we'll check it works` can batch
accept only deterministic, provenance-linked suggested criteria. Custom and ambiguous requirements
remain individually reviewable. IDs, revisions, rulesets, catalogue values, and provenance remain
available under `Technical details` and in the ledger/export; they do not lead the consumer path.

## Visual system

Reticle uses a warm, light, paper-like canvas with white cards and restrained stone borders.
Deep petrol is the primary action and heading colour; graphite is the body text; muted green,
ochre, and brick are reserved for status communication. Human-facing text uses the local system
fallback stack beginning with Hanken Grotesk; IDs and metadata use a local monospace fallback stack
beginning with JetBrains Mono. No remote font or icon CDN is required. Icons come from the existing
`lucide-react` dependency.

The Phoenix presentation tokens live under `.reticle-app` in `src/index.css`, so legacy routes can
retain their existing visual shell while the Phoenix routes share one light interface.

## Navigation and shell

The global Phoenix navigation contains the Reticle mark and these destinations:

1. Define
2. Evidence
3. Requirements
4. Readiness

The navigation is keyboard reachable, exposes the active route, and collapses into an explicitly
labeled mobile menu. The shell has no auth, Supabase, Stripe, ODIN, cloud, MCP, WebMCP, or AI
provider requirement. LocalStorage is used only for the existing local ProjectSpec draft.

## Landing and new project

The landing page leads with `Define before you build.` and the supporting statement
`No model required. Same inputs, same rules, same result.` The primary action is `Define a project`.
The four principles are:

- No model required
- Traceable requirements
- Explainable technology choices
- Export for implementation

The new-project screen presents equal Website / Web application and Game profile cards. Other /
Future profiles is visible only as a disabled `Coming later` card and cannot start a project.
Import and resume remain available as local workflows.

## Define workspace and typewriter

Define is question-first: the active deterministic question is the primary content and the
Precision Inspector is secondary context. The Inspector derives its counts, status, conflicts,
missing MUST criteria, and recent accepted decision from the current ProjectSpec and readiness
report. It must not show a fake completion percentage or confidence value. The wording is `Recent
decision`, never `Latest commit`.

The question presentation is a small typewriter treatment only:

- approximately 20–30ms per character;
- no practical question waits longer than about 1.2 seconds;
- clicking or pressing Enter/Space on the question reveals the full text immediately;
- reduced-motion users receive the full text immediately;
- the cursor is subtle and blinks while text is being revealed;
- there is no fake thinking, generation, loading, or chatbot language.

Answer controls remain ordinary labeled buttons, textareas, selects, and file inputs. A question
answer does not become a chat transcript.

## Requirement ledger

Each requirement surface preserves the stable entity ID, priority, lifecycle, revision, wording,
source IDs, and acceptance-criterion state. Confirming a requirement statement and confirming its
acceptance criterion are distinct controls. A revised requirement is visibly revised/unconfirmed
until the existing requirement semantics confirm it again.

## Evidence board

Evidence is displayed as a board with area filters and cards containing source filename/type,
stable content hash metadata, and the latest explicit user classification. Friendly labels may be
used for the canonical classifications:

`LIKE`, `DISLIKE`, `REFERENCE`, `MUST_MATCH_CHARACTER`, `INSPIRATION_ONLY`, and `DO_NOT_COPY`.

The UI never claims to inspect, understand, or classify an image automatically. Adding or changing
evidence remains the existing local, explicit workflow in Define.

## Readiness report

Readiness displays the real linter state and exact blocking checks. The supported lifecycle states
are `DRAFT`, `INCOMPLETE`, `NEEDS_DECISIONS`, `CONFLICTING`, and `READY_TO_BUILD`. Blocking cards
show their stable check ID, status, label, exact message, and related stable IDs. The UI does not
replace those reasons with a percentage or generic “almost ready” language.

The normal readiness summary uses language such as `4 things still need your attention`, grouped
human actions, and a consumer-friendly status. The report includes the requirement ledger,
technology recommendation, and current compiler exports. `agents.md` is presented as
`Implementation handoff` / `Agent Instructions` for coding agents; it is not an AI-generation
promise. Stable check IDs and related IDs remain available under technical disclosure.

## Technology decisions

Recommendation and acceptance are separate states. The UI distinguishes:

- `RECOMMENDED — NOT YET ACCEPTED`
- `ACCEPTED`
- `ALTERNATIVE_ACCEPTED`
- `REJECTED`
- `UNRESOLVED`

Explainable reasons remain visible. Ruleset version, catalogue version, and decision IDs are
progressively disclosed. A recommendation only
becomes accepted through the existing explicit user action and is labeled `Accepted by user` in
the Inspector. Rejection clears the selected recommendation according to the existing semantic
record; alternatives are explicit user choices.

## Accessibility and responsive behaviour

All controls have visible text or an accessible label, focus is visible, and status/error regions
are readable as text. Core actions stay keyboard reachable, the mobile navigation exposes its
expanded state, and interactive elements are never nested. The question is the primary column on
small and large screens; the Inspector moves below it on narrow layouts. Cards stack, filters can
scroll within their own row, and core actions do not require horizontal page scrolling. Reduced
motion removes the typewriter reveal delay and suppresses nonessential transitions.

## Non-normative elements

Decorative icons, small route codes, card accent bars, footer wording, and Stitch placeholder
avatar/utility icons are non-normative. They may be omitted or replaced when they do not improve
accessibility or deterministic comprehension. No chatbot panel, AI assistant persona, fake progress
indicator, model confidence display, remote font, or placeholder cloud integration is part of the
Phoenix UI contract.

## C3D consumer-stage implementation rules

The normal definition flow is staged as `DEFINE` → `REFERENCES` → `REVIEW` → `CHECKS` →
`TECHNOLOGY` → `READINESS` → `EXPORT`. Only the current stage and an essential project summary are
shown. A later stage must not be rendered as a second full page below the current one.

The References stage uses the exact heading `Add anything that helps show what you mean` and the
copy `References are optional. Add screenshots, websites or colours when they help explain the
direction.` The colour path leads with `What colours do you have in mind?`, friendly labels and
swatches, and supports multiple selections. Native colour picking is preferred where practical;
exact HEX/RGB/HSL entry is an advanced disclosure. Reference areas are filtered to the active
Website or Game profile and the evidence type. Friendly significance labels map directly to the
existing canonical evidence classifications; no parallel authority model may be introduced.

Review is a grouped plain-language confirmation surface with `Yes, that's right`, `Change
something`, and `Review individually`. Confirmation advances to Checks. Checks appear only after
the requirement batch is confirmed and say `Reticle can already suggest how to check these.` They
offer `Accept these checks`, `Review individually`, and a custom path headed `We need your help with
these` / `What would prove this works?`. Technology appears only after Checks and keeps ruleset and
catalogue values inside `Technical details`. Readiness follows Technology, leads with a short human
attention list, and keeps the complete linter under `See technical checks`.

The ignored full Stitch export remains historical/source material only. The accepted visual
identity is not redesigned by C3D. Existing Phoenix domain semantics remain authoritative for
behaviour, this document remains authoritative for implementation rules, the sealed PNGs remain
normative visual references, `DESIGN.md` supplies approved design guidance, and the root
`MANIFEST.sha256` identifies the sealed reference bytes. If screenshots and semantics disagree,
semantic correctness wins.
