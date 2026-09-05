# Explicit Evidence Promotion

## Purpose and authority

C4C adds a deliberately explicit bridge from the `EXTRACTED` facts on an
`EvidenceItem` to project state. Extraction remains non-semantic. Reticle
does not mine words such as `MUST`, `SHOULD`, `TODO`, `React`, `offline`, or
`accessibility` into project decisions.

The only authority transition implemented here is:

```text
EXTRACTED evidence
  -> human-selected citation and target
  -> USER_STATED project candidate
  -> existing human confirmation flow where applicable
  -> USER_CONFIRMED
```

Promotion functions are pure local transformations. They do not call a
network service, model, OCR engine, or semantic classifier.

## Canonical citation model

`EvidenceCitation` is part of the canonical ProjectSpec trace model. It has
three bounded forms:

- `TEXT_RANGE` identifies one exact range in C4B's normalized UTF-8 text
  coordinate system with evidence ID, source hash, extractor version,
  start/end offsets, start/end lines, and selected surface text.
- `WHOLE_EVIDENCE` identifies an extracted image, text, or HTML evidence item
  as a whole.
- `IMAGE_FACT` identifies one canonical colour in C4A's observed palette.

There are no random citation IDs. `evidenceCitationKey()` derives a stable
deduplication key from the canonical citation content when an application
needs one. A citation is invalid when its evidence ID or source content hash
does not match the current evidence. A text citation is stale when its range
is outside the current extracted character/line bounds or, when normalized
text is supplied for validation, its surface no longer matches that range.

The citation retains the extractor version that created its coordinate
system. A version difference is reported through validation metadata but does
not by itself invalidate a citation while the source hash and normalized
coordinate model remain valid. Coordinates are never silently migrated.

The Define and References surfaces use the same explicit promotion contract.
References is not a read-only mirror: after a user chooses a source selection,
target, applicable area or meaning, and any required description, it calls the
canonical promotion function and persists the resulting `project-spec.json`.
Success and rejected-save feedback are visible in the page, and a rejected
promotion keeps the user's selected source and form values available for
correction. Classification remains separate from promotion; an extracted or
classified reference is never added to project meaning without this explicit
action.

## Promotion targets

The initial target set is intentionally small:

- project note;
- requirement candidate;
- visual direction candidate;
- constraint candidate;
- explicitly promoted extracted colour evidence.

Every operation requires the caller to provide the source evidence ID and a
validated citation. The source evidence remains in the ProjectSpec and its
`relationships` list records which explicit project entities use it.

The current UI offers bounded heading/list-item selection for text evidence
only while the source file's normalized text is available in the current
session. This avoids inventing a browser text-range editor or persisting a
second copy of a large document. The deterministic core accepts any validated
range selection, so a later UI can provide richer selection without changing
the citation contract.

### Requirement candidates

The caller must explicitly provide:

- category;
- priority (`MUST`, `SHOULD`, `COULD`, or `WONT`);
- exact wording or edited wording.

Exact wording uses the selected citation surface after the existing canonical
whitespace normalization. Edited wording stores the edited text, retains the
original citation and surface, and records
`USER_EDITED_FROM_EVIDENCE` rather than pretending the edit was extracted.
The resulting requirement is `USER_STATED`, `CAPTURED`, and not
`USER_CONFIRMED`. It enters the existing confirmation flow. No priority or
category is inferred from the source text; in particular, the requirement
constructor's historical default priority is not used by promotion.

### Visual direction and colour

Visual direction promotion requires a human description and an existing
`USER_CONFIRMED` evidence classification for the selected area. A classified
image is not promoted automatically.

An observed C4A colour can be promoted only through an explicit action that
selects one significance: part of identity, strong preference, inspiration
only, or avoid. The result is a new `USER_STATED` colour evidence item with
the image-fact citation, while the original image evidence and its
`EXTRACTED` facts remain unchanged. The mapping to the existing colour
classification vocabulary is recorded as user-stated evidence and can later
follow the normal confirmation path.

### Constraints and notes

Constraint promotion requires an explicit kind, mode, and human-supplied
value. It never turns text such as “must work offline” into an `OFFLINE`
constraint by itself.

Project notes are low-authority `USER_STATED` records in the optional
`projectNotes` ProjectSpec collection. They retain the citation and optional
annotation but do not affect requirements, conflicts, technology, or
readiness. If an unconfirmed candidate is removed, only the candidate and
source relationship are removed; evidence, extracted facts, classifications,
and other promotions survive. Confirmed requirement removals use the existing
rejection lifecycle rather than deleting history.

## Duplicate and source-change policy

The same citation plus the same target content and explicit choices produces
the same stable entity ID and is treated as an idempotent duplicate. Two
different citations are not merged merely because their surface text matches;
distinct source selections can represent distinct user requirements.

Evidence identity remains content-addressed. Renaming a file does not change
its evidence ID or citation. Replacing it with different bytes creates a
different evidence identity, and an existing promotion never silently binds
to the replacement. Stale provenance is visible to the caller and is not
silently dropped. A stale citation does not erase the human meaning of an
already confirmed entity, but it does make its source trace visibly stale.

## Readiness, exports, and digest

Evidence and extracted facts alone do not affect readiness. A user-stated
requirement candidate participates only through the existing requirement
lifecycle; project notes never participate in readiness.

Promotion provenance is retained in canonical `project-spec.json` through
`sourceCitations`, `sourceIds`, and stable trace IDs. Human-readable
requirements and project-bible exports expose evidence IDs and text ranges or
image-fact references without embedding full source documents, binary bytes,
absolute paths, timestamps, or machine metadata.

The existing definition is preserved:

```text
canonicalDigest = digest of the complete canonical ProjectSpec state
```

Adding a candidate, project note, source citation, or promoted colour changes
canonical ProjectSpec state and may therefore change `canonicalDigest`. It
does not change the project ID, source evidence ID, or requirement entity ID
of an unrelated record. No second authority or semantic digest is introduced.

When a saved ProjectSpec is reopened, C4D may restore the original local text
source by its content hash so an existing citation and precise promotion can
continue without re-import. Missing local bytes make provenance visibly
unavailable but do not erase a promotion or its human authority. See
[LOCAL_EVIDENCE_STORAGE.md](LOCAL_EVIDENCE_STORAGE.md).

HTML evidence follows the same boundary. C4C may explicitly cite the whole
HTML file (and later bounded HTML records) when its local source or derived
facts are available, but headings, links, button labels, and literal HTML
colours remain `EXTRACTED` until a human chooses a promotion target and
supplies any required meaning. A literal HTML string such as `Must work
offline` is never mined into a requirement or constraint.
