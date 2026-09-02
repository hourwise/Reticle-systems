# ProjectSpec

`ProjectSpec` is a versioned semantic model. It is intentionally independent
of React, Supabase, browser storage, and AI providers.

Important invariants:

- newly created entities use deterministic IDs, while mutable requirement
  wording is tracked separately with `entityId`, `contentDigest`, and
  `revision` so a revision does not sever traceability;
- evidence identity is content-addressed by its hash, not by a mutable filename;
- canonical serialization sorts object keys and semantic collections;
- every important item carries status, authority, and provenance IDs;
- guided unresolved answers are blocking `unresolved` records, while an explicit
  `DONT_MIND` answer is a separate captured delegation decision;
- rule-suggested acceptance criteria use `DERIVED` authority and
  `RULE_SUGGESTED` notes until a user accepts them;
- explicitly entered colour references retain a canonical uppercase HEX palette
  on the evidence item;
- supported image evidence may retain a versioned `imageFacts` projection with
  `EXTRACTED` authority; it is linked to the evidence ID and content hash and
  is not a human classification or requirement;
- supported text/document evidence may retain a versioned `textFacts` projection
  with `EXTRACTED` authority; it is linked to the evidence ID and content hash
  and records structure rather than human intent;
- supported local HTML evidence may retain a separate versioned `htmlFacts`
  projection with `EXTRACTED` authority; it records bounded source structure,
  never executes or fetches resources, and does not infer framework or project
  intent;
- every `MUST` requirement needs human confirmation and confirmed acceptance criteria;
- technology recommendations remain `RECOMMENDED_NOT_ACCEPTED` until the user accepts them;
- technology decisions retain an explicit user decision record for accepting the
  recommendation, rejecting it, or accepting an evaluated alternative;
- deterministic page and stored-information proposals remain derived until an explicit user
  confirmation writes their confirmed result;
- batch requirement and criterion confirmation operates only on a visible, eligible set and
  returns the stable IDs confirmed or skipped by that transition;
- timestamps and mutable storage metadata do not participate in canonical output.

`canonicalDigest(spec)` hashes the normalized canonical ProjectSpec. It is a
repeatability check for the semantic model, not a database revision or a
security signature.

Persisted drafts are accepted only when their schema version and required
identity/version fields are compatible. Invalid or older local JSON is ignored
with a visible error so it cannot be treated as a valid draft.

The model currently covers project/profile data, goals, audience, evidence,
requirements, project notes, visual direction, behaviour, structure, assets,
constraints, implementation preferences, technology decisions, decisions,
conflicts, unresolved items, and acceptance criteria.

The machine-readable draft schema is stored at
`packages/project-spec/schema/project-spec.schema.json` and is versioned with
the TypeScript contract.

Consumer-facing wording and grouping are presentation concerns. The canonical model continues to
carry IDs, provenance, revision history, authority, unresolved work, and ruleset/catalogue
metadata for audit and export; normal review surfaces disclose those details progressively.

## C3D staged consumer flow

The UI may stage the same canonical model as `DEFINE` → `REFERENCES` → `REVIEW` → `CHECKS` →
`TECHNOLOGY` → `READINESS` → `EXPORT`. Staging changes presentation and explicit transition
controls only. It does not create a second requirement, acceptance-criterion, evidence, colour, or
technology authority model. Readiness audits current unresolved records, excludes superseded or
duplicate entries, and counts only applicable blocking decisions.

Named colour references retain the original friendly labels, canonical values, source, and
descriptive vocabulary version. Reticle's named palette is a stable convenience vocabulary, not
universal colour truth.

## C4A deterministic image evidence

Image evidence facts are an optional derived projection on `EvidenceItem`,
documented in [EVIDENCE_EXTRACTION.md](EVIDENCE_EXTRACTION.md). The projection
records only local, deterministic observations such as decoded dimensions,
reduced aspect ratio, exact byte size, supported format, and representative
colours. It carries `authority: EXTRACTED`; it cannot confirm requirements,
change user classifications, or accept technology recommendations. Replacing
the projection during versioned re-extraction preserves the content-addressed
evidence identity and the user's meaning.

## C4B deterministic text evidence

Text and Markdown evidence facts are an optional derived projection on
`EvidenceItem`, documented in [TEXT_EVIDENCE_EXTRACTION.md](TEXT_EVIDENCE_EXTRACTION.md).
They participate in the complete canonical ProjectSpec state and therefore in
`canonicalDigest`, but they are not project, evidence, requirement, or
human-intent identity. UTF-8 counts, Markdown structure, explicit URLs, and
literal colour codes remain `EXTRACTED`; no text is mined into a requirement,
decision, preference, or technology acceptance.

## C4C explicit evidence promotion

Explicit promotion is documented in [EVIDENCE_PROMOTION.md](EVIDENCE_PROMOTION.md).
`EvidenceCitation` preserves deterministic text ranges or whole/image-fact
provenance. An extracted fact remains `EXTRACTED` until a human explicitly
selects a target and supplies any required wording, category, priority,
significance, or boundary meaning. Requirement candidates begin
`USER_STATED`/`CAPTURED` and must use the existing confirmation flow before
becoming `USER_CONFIRMED`; project notes remain readiness-neutral. Promotion
does not change source evidence identity, and `canonicalDigest` continues to
represent the complete canonical ProjectSpec state.

## C4D local evidence source storage

Original image, text, and HTML evidence bytes are stored separately from ProjectSpec
in the versioned, browser-local IndexedDB store described in
[LOCAL_EVIDENCE_STORAGE.md](LOCAL_EVIDENCE_STORAGE.md). ProjectSpec stores the
source hash and derived projections, never raw binary bytes. Adding, removing,
or restoring a local source does not change `canonicalDigest`; changing a
versioned derived extraction projection may change it according to the C4A/C4B
model. Local availability is reported separately as `AVAILABLE`, `MISSING`,
`CORRUPT`, or `UNSUPPORTED` and cannot change evidence authority.

## C4E deterministic local HTML evidence

HTML structure is an optional derived projection on `EvidenceItem`, documented
in [HTML_EVIDENCE_EXTRACTION.md](HTML_EVIDENCE_EXTRACTION.md). Its canonical
records include literal metadata, headings, links, media references, forms,
scripts, styles, and bounded colour literals. The projection participates in
the complete canonical ProjectSpec digest when present, but raw HTML bytes
remain exclusively in the C4D local source store. C4C promotion remains the
only authority bridge.

## C5A logical portable project bundle

The logical portable bundle is documented in
[PORTABLE_PROJECT_BUNDLE.md](PORTABLE_PROJECT_BUNDLE.md). It contains a
normalized complete ProjectSpec, a deterministic versioned manifest, and
verified original source bytes. Source bytes remain outside ProjectSpec and
the bundle representation does not participate in `canonicalDigest`.

The manifest repeats the ProjectSpec schema version, project ID, and
`canonicalDigest`, then describes the complete local-source closure by
content-addressed hash, exact byte size, content type, and linked evidence
IDs. Import recomputes and verifies all of these values before restoring an
empty local environment. Identical sources are represented once while their
evidence relationships remain distinct. Import preserves all existing
authority, citations, promotions, lifecycles, and derived projections without
automatic re-extraction or authority escalation.

## C3E profile-specific journeys

The canonical project types are `WEBSITE`, `GAME`, and `MOBILE_APP`. Their
consumer journeys are defined in [PROFILE_JOURNEYS.md](PROFILE_JOURNEYS.md).
The shared opening stays small; each profile then owns its domain questions,
conditional follow-ups, structured answer mappings, requirement construction,
deterministic check templates, technology area, readiness inputs, and review
groups. Website, Game, and Mobile App answers all remain ordinary canonical
`ProjectSpec` state rather than UI-only metadata.

`MOBILE_APP` is additive to the existing schema contract and uses the existing
schema, logical bundle, and `.reticle` container versions. Existing Website and
Game drafts retain their stable question IDs and compatibility path. New
profile-specific questions use new stable IDs; an old answer is never silently
reinterpreted as a new semantic question.

Known structured answers may receive useful, profile-specific checks, including
negative checks such as no payments, no account, no online service, no combat,
or no persistent save. Custom statements remain user-owned and are not
semantically guessed to manufacture a check. Profile selection changes the
domain reasoning structure while preserving the shared authority, provenance,
lifecycle, normalization, and serialization rules.
