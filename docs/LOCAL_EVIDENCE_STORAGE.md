# Local Evidence Source Storage

## Purpose and authority boundary

C4D keeps the original bytes for supported user-supplied evidence in a
browser-local store so a reload or restart does not remove the ability to
inspect, re-extract, or validate provenance. This is evidence custody, not a
new authority model.

The canonical `ProjectSpec` contains the evidence ID, source content hash,
derived C4A/C4B/C4E facts, classifications, citations, promotions, and project
relationships. It never contains raw source bytes. The local source store
contains only original bytes and minimal content metadata. Source availability
is not ProjectSpec state and does not affect `canonicalDigest`.

Extracted facts remain `EXTRACTED`; storing or restoring bytes does not create
`USER_STATED`, `USER_CONFIRMED`, requirements, preferences, constraints, or
technology decisions.

## Store and content addressing

The browser implementation uses IndexedDB database
`reticle-evidence-store`, schema version `1`, with object store `sources`.
Each record is keyed by the normalized lowercase SHA-256 source content hash.
The record contains that hash, content type, exact byte size, and an
`ArrayBuffer` containing the original bytes. Filenames and paths are never
keys and are not required to restore a source.

The bounded source limit is the existing 10 MiB evidence limit. Empty sources,
incorrect size metadata, and bytes that do not hash to the supplied key are
rejected. The implementation does not use `localStorage`, base64 ProjectSpec
fields, a server, cloud sync, analytics transport, or network access.

The public adapter is intentionally small:

- `putEvidenceSource(hash, bytes, metadata)` validates, stores, and verifies;
- `getEvidenceSource(hash)` reads and re-hashes before returning bytes;
- `hasEvidenceSource(hash)` reports verified availability;
- `deleteEvidenceSource(hash)` removes only the local copy;
- `verifyEvidenceSource(hash)` performs the same integrity check explicitly.

An in-memory implementation of the same interface is available for
deterministic tests and non-browser callers. UI code does not call IndexedDB
primitives directly.

## Availability and failures

The bounded status vocabulary is `AVAILABLE`, `MISSING`, `CORRUPT`, and
`UNSUPPORTED`.

- `AVAILABLE` means the bytes were read and their SHA-256 hash, byte size, and
  stored record identity all verified.
- `MISSING` means the canonical evidence exists but no local record is
  available. Clearing browser storage or opening the ProjectSpec on another
  device can produce this state.
- `CORRUPT` means a stored record or its bytes failed validation. Corrupt
  bytes are never passed to extraction or citation validation.
- `UNSUPPORTED` covers unavailable browser storage and bounded storage
  failures, including IndexedDB open, read, write, transaction, and quota
  errors.

Import calculates the source hash, writes and verifies the local source, then
runs the existing deterministic extractor and persists the canonical
ProjectSpec. A failed local write is reported to the UI and never represented
as `AVAILABLE`; the canonical evidence may still be retained with an explicit
unavailable source status. Extraction failure likewise does not corrupt or
delete the source record.

These stores are separate authorities, so there is no distributed transaction:

- a verified source may remain locally available if a later ProjectSpec write
  fails;
- a canonical evidence item may remain valid when its local source is missing;
- restoring or deleting local bytes does not change canonical state.

## Reload, text citations, and re-extraction

Loading a saved ProjectSpec performs a best-effort lookup for evidence with
image, text, or HTML facts. Verified text bytes are decoded using the C4B UTF-8 and
LF-normalized coordinate rules; no second normalized-text copy is stored.
Existing text citations can therefore be validated and precise promotion can
continue after a browser restart when the source is available.

The same verified source can be passed to the existing C4A, C4B, or C4E
extractor again through the bounded re-extraction operation. The extractor version
remains in the derived facts. Re-extraction preserves evidence ID, source
hash, classifications, requirement identity, promotion authority, and
citations; a changed extractor version may replace only the derived
projection according to the existing versioning rules.

Missing local bytes do not delete canonical evidence or invalidate a confirmed
human meaning. The UI shows that the original source is unavailable and offers
re-import where a source file is needed for precise selection.

## Re-import and deletion

Re-import is accepted only when the new bytes hash to the existing evidence
hash. A different file is rejected with a visible mismatch message and cannot
silently replace the source. The user may add different bytes as new evidence
through the normal import flow.

“Remove local copy” semantics are distinct from canonical evidence removal:
deleting a source record does not delete the EvidenceItem, extracted facts,
citations, classifications, requirements, or other promotions. Canonical
evidence deletion remains governed by the existing evidence-removal workflow.

## Portability and privacy

ProjectSpec export is portable as canonical metadata and provenance, not as a
portable binary bundle. On another browser or device, local sources may show
as `MISSING` until the original bytes are re-imported. The implementation does
not claim encryption at rest; it relies on the browser's local storage boundary
and makes no cloud-synchronization promise. Browser storage clearing or
private/incognito storage lifetime can remove local custody while leaving an
exported or separately saved ProjectSpec intact.

## C5A portable bundle boundary

C5A adds a logical portable project bundle described in
[PORTABLE_PROJECT_BUNDLE.md](PORTABLE_PROJECT_BUNDLE.md). It uses this same
EvidenceSourceStore for source restoration; it does not create a second blob
store. A bundle includes the original source bytes, while canonical
`project-spec.json` still contains only hashes, derived facts, and provenance.

Bundle export requires every evidence item with a C4A/C4B/C4E derived source
projection to be `AVAILABLE` and hash-verified. Bundle import rehashes every
supplied source and restores it only after the complete manifest and
ProjectSpec validation succeeds. It deduplicates identical hashes and uses
bounded rollback for newly installed sources if source or ProjectSpec storage
fails. Local source availability remains non-canonical: adding, removing, or
restoring a source does not change `canonicalDigest`.
