# Portable Project Save and Open

## Purpose

C5C exposes the deterministic C5A logical bundle and C5B `.reticle` container
through a small consumer-facing journey. A user can save a project with the
evidence currently stored on the device, then choose a portable project file
later and review it before opening it.

The normal language is **Save portable project**, **Open portable project**,
and **Portable project file**. The physical container, manifest, hashes, and
canonical digest remain behind technical details.

## Save flow

The Export stage provides **Save portable project**. It calls the accepted
pipeline:

```text
ProjectSpec + EvidenceSourceStore
  → C5A exportPortableBundle
  → C5B encodeReticleContainer
  → local browser download
```

The download uses the exact deterministic C5B bytes, the `.reticle` extension,
and the documented Reticle MIME presentation. The filename is a bounded,
deterministic presentation name derived from the project name; it is not part
of ProjectSpec, `canonicalDigest`, `containerSha256`, or evidence identity.

Portable export is complete-or-fail. If required evidence is missing,
corrupt, unavailable, or unreadable, Reticle does not create an incomplete
file. The user sees a plain-language recovery message instead.

The UI explains that a portable project includes copies of the evidence files
stored with the project. It does not claim encryption, upload, cloud sync, or
password protection.

## Open flow

Open is available from the home/new-project surface. A selected file is read
into memory and validated locally. Filename, extension, and browser MIME type
are presentation hints only; C5B validates the bytes and C5A validates the
logical bundle.

The state machine is explicit:

```text
IDLE → READING → VALIDATED → IMPORTING → SUCCESS
                         ↘ ERROR / CONFLICT
```

Selecting a file does not change the current ProjectSpec or source store. A
validated file shows a bounded preview containing project name, project type,
and included evidence counts. Only **Open this project** starts C5A import and
local source restoration.

Successful import restores the existing ProjectSpec state and source bytes;
it does not re-run authority transitions, re-extract facts, accept technology,
or change readiness. A successful import from the home surface opens the
restored project in Define. An identical project reports that it is already
here. Same-project digest differences and different-project occupancy are
bounded conflicts and never silently overwrite the current project.

Explicit evidence promotions are included in this same canonical round trip:
visual direction, citations, evidence relationships, content hashes,
classifications, and extracted image facts remain intact after `.reticle`
export and import. The container does not add authority or reinterpret the
promotion.

Invalid, incomplete, tampered, unsupported, oversized, and storage-failure
results are mapped to consumer wording. There is no **Open anyway** or
verification bypass. Choosing another file clears the old preview, error,
hash, and eligibility state. Temporary container bytes are held in a ref only
while needed for review/import and are released after the operation.

## Boundaries and acceptance status

The UI is an adapter/orchestrator. C5A remains responsible for logical
manifest, digest, source-closure, authority, and collision semantics. C5B
remains responsible for physical `.reticle` validation and canonical ZIP
encoding. The existing C4 source store restores content-addressed bytes
locally; no source is uploaded or executed.

Saving, selecting, reviewing, and opening do not create new semantic
authority. Opening restores authorities, citations, promotions, derived facts,
and lifecycle state exactly as stored in the imported canonical ProjectSpec.

The C3E Mobile App profile uses this same save/open adapter without a
mobile-specific archive or transport. A Mobile App `ProjectSpec` is saved
locally, serialized through the existing logical bundle, encoded in the
existing `.reticle` container, decoded, and restored with its profile answers
and authority state intact. The C3E regression covers this round-trip; the
C5A/C5B format versions and C5C state machine are unchanged.

Automated tests cover the adapter state transitions and pipeline boundaries.
They do not substitute for a real browser journey:

**C5C HUMAN PRODUCT ACCEPTANCE: NOT YET PERFORMED**

**C3D HUMAN PRODUCT ACCEPTANCE: DEFERRED**
