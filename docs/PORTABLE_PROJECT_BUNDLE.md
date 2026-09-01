# Portable Project Bundle Core

C5A defines the logical, deterministic contract for moving a complete Reticle
project between local environments. C5B now provides the physical
`.reticle` ZIP STORE adapter documented in
[RETICLE_CONTAINER_FORMAT.md](RETICLE_CONTAINER_FORMAT.md). C5A remains the
logical contract; the physical container does not change any rule below.

## Logical contents and authority

A `ReticlePortableBundle` contains:

- a normalized canonical `ProjectSpec`;
- a versioned manifest describing the ProjectSpec and its source closure;
- one in-memory binary source entry for each unique required source hash.

Raw bytes are never put into `ProjectSpec`. The bundle is a transport value,
not a new ProjectSpec entity and not part of `canonicalDigest`. The canonical
digest remains the digest of the complete normalized ProjectSpec, including
its existing derived C4A/C4B/C4E projections, citations, promotions, and
authority state.

Import restores state; it does not reinterpret it. `EXTRACTED`, `USER_STATED`,
`USER_CONFIRMED`, priorities, classifications, technology decisions,
constraints, citations, and requirement lifecycles are preserved exactly.
No imported fact runs an authority transition.

## Manifest

The current logical manifest is format version `1.0.0`:

```text
bundleFormatVersion
projectSpecSchemaVersion
canonicalDigest
projectId
sources[]
```

Each source descriptor contains:

```text
contentHash    normalized lowercase SHA-256
byteSize       exact source byte count
contentType    normalized lowercase media type
evidenceIds[]  sorted canonical evidence IDs linked to this source
```

Manifest fields and source descriptors are serialized with the existing
canonical `stableStringify` rules. Sources and evidence IDs are sorted before
serialization, so equivalent logical bundles have identical manifest text.
There is no second bundle digest or signature in C5A; the manifest carries the
ProjectSpec's existing canonical digest and the import recomputes it.

The manifest contains no timestamps, machine/browser IDs, session data,
absolute paths, random IDs, or IndexedDB implementation keys. A future archive
path such as `sources/<sha256>` would be transport naming only.

## Source closure and deduplication

The current closure includes every canonical evidence item carrying a C4A
`imageFacts`, C4B `textFacts`, or C4E `htmlFacts` projection. Evidence without a
derived local-source projection, such as a recorded URL or a user-entered
colour palette, does not invent a source entry.

Evidence items with the same content hash share one logical source entry. Their
canonical evidence IDs remain distinct in `ProjectSpec` and in the descriptor's
sorted `evidenceIds` list.

Export reads each required source through the C4D `EvidenceSourceStore`,
rehashes the returned bytes, checks the exact byte size and content type, and
requires the complete closure. Missing, corrupt, unsupported, or unreadable
sources produce an explicit `INCOMPLETE`/storage result; C5A does not emit a
silently partial bundle.

## Bounds

The logical core uses explicit limits:

- maximum source size: the existing C4D 10 MiB evidence limit;
- maximum unique source entries: 256;
- maximum aggregate source bytes: 100 MiB;
- maximum normalized ProjectSpec serialization: 5 MiB;
- maximum manifest text field: 512 characters;
- maximum evidence IDs linked to one source: 1,024.

Imports reject unsupported versions, malformed descriptors, duplicate source
descriptors, mismatched counts, oversized entries, and aggregate overflow.
These limits are structural safeguards, not timing-based tests.

## Export

`exportPortableBundle(spec, sourceStore)`:

1. validates and normalizes the ProjectSpec;
2. identifies the required source closure;
3. resolves and independently verifies each content-addressed source;
4. deduplicates sources by hash;
5. creates the deterministic manifest whose digest matches the normalized
   ProjectSpec;
6. returns `COMPLETE`, or an explicit invalid/incomplete/storage result.

The operation never changes the ProjectSpec or the source store.

## Import and atomicity boundary

`validatePortableBundle` performs the pure validate-before-commit boundary:

1. supported bundle format and bounded manifest;
2. ProjectSpec parse/schema validation and normalization;
3. ProjectSpec schema/project ID/canonical digest agreement;
4. unique source descriptors and payload count/size bounds;
5. every supplied source is rehashed and byte-size verified;
6. every required ProjectSpec source is declared and linked exactly;
7. no undeclared source payload is accepted.

`importPortableBundle` then compares the target `PortableProjectSpecStore`:

- an empty target is imported;
- the same project and identical canonical digest is `ALREADY_PRESENT`;
- the same project ID with a different digest is an explicit conflict;
- a different existing project is an explicit conflict.

Only after validation and collision checks does it restore source bytes through
the existing C4D store. Each write is re-read and hash-verified. If a new
source write or the final ProjectSpec store write fails, newly installed source
records are removed on a best-effort rollback and the result is
`STORAGE_ERROR`; success is never reported with incomplete custody. The
ProjectSpec store adapter is responsible for making its single-record write
atomic. No automatic merge is attempted.

The C5A core intentionally receives an injected ProjectSpec store rather than
assuming localStorage or a particular UI persistence layer. A caller commits
the returned normalized ProjectSpec only through that store after the core has
validated the complete bundle.

## Portability and privacy

A portable bundle includes original evidence bytes. It is therefore materially
different from `project-spec.json`, which contains canonical metadata and
provenance but no raw bytes. No network transfer, upload, telemetry, cloud
sync, or execution occurs. HTML remains inert, URLs are not fetched, scripts
are not executed, images are not interpreted beyond existing deterministic
extractors, and text/code is not executed.

Bundle import treats all fields and bytes as untrusted. It does not claim
encryption. C5A does not add key management. A ProjectSpec may be portable
without the local C4D source store; a bundle restores both when imported into a
blank local environment.

## Version boundaries

These versions remain independent:

- bundle format version: logical bundle contract (`1.0.0`);
- ProjectSpec schema version: canonical semantic model;
- C4A/C4B/C4E extractor versions: derived projections already stored in the
  bundled ProjectSpec;
- C4D source-store schema version: local custody implementation.

Import preserves bundled derived facts and does not automatically re-extract.
Optional re-extraction is a separate operation. A future extractor change may
change `canonicalDigest` because canonical derived state changed, but it must
not change project ID, evidence ID, requirement ID, citation source hash, or
authority merely because it ran.

## Physical `.reticle` adapter

The core API exchanges typed logical values containing binary entries. C5B maps
the manifest, canonical ProjectSpec, and `sources/<contentHash>` payloads into
a deterministic ZIP-compatible STORE container with fixed metadata and strict
allowlisted paths. `encodeReticleContainer` validates through C5A before
encoding; `decodeReticleContainer` validates physical structure and then
through C5A before returning a logical bundle. `exportReticleContainer` and
`importReticleContainer` compose the two stages without duplicating logical
authority or collision rules.

The finished `.reticle` byte-stream SHA-256 is separate from
`canonicalDigest`. A physical round trip canonicalizes valid logical content
and emits byte-identical output; arbitrary incoming ZIP metadata is not
preserved. The container includes original evidence bytes and is therefore
more sensitive than a ProjectSpec-only export. It remains local and inert:
there is no network transfer, execution, archive filesystem extraction, or
cloud synchronization.
