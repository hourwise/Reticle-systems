# `.reticle` Container Format

C5B defines the deterministic physical container for an accepted C5A logical
`ReticlePortableBundle`. The product-facing filename is `project.reticle` and
the documented MIME type is `application/vnd.reticle.project`. The extension
and MIME type are presentation details; import trusts the validated bytes and
ZIP structure only.

## Physical versus logical format

The logical C5A bundle remains the authority:

```text
ProjectSpec + EvidenceSourceStore
        ↓
  C5A logical bundle
        ↓
  C5B `.reticle` container
```

The physical container adds no project meaning, authority transition,
classification, citation, promotion, collision, or source-custody semantics.
On import, C5B parses the archive in memory and passes the reconstructed
logical bundle to C5A. C5A performs ProjectSpec, source closure, digest,
collision, restoration, and rollback rules.

## Version 1 entry layout

Version `1.0.0` contains exactly these entries, in this order:

```text
manifest.json
project-spec.json
sources/<lowercase-64-hex-sha256>
```

The source entries are sorted lexicographically by their lowercase content
hash. There are no directory entries, user filename entries, archive comments,
or metadata sidecars. A source entry contains the original bytes exactly;
text line endings, images, HTML, and source metadata are not rewritten.

`manifest.json` is the exact C5A `serializePortableBundleManifest` output.
`project-spec.json` is the exact normalized C5A `stableStringify(ProjectSpec)`
output. Both are UTF-8 without a BOM.

## ZIP metadata and determinism

The container is an ordinary ZIP-compatible archive using STORE method `0`
only. Version 1 rejects DEFLATE and every other compression method; no
decompression path exists.

Every entry uses fixed metadata:

- version needed: ZIP 1.0 (`10`);
- creator/version: fixed MS-DOS-compatible value (`20`);
- general-purpose flags: `0`;
- DOS time: `00:00:00`;
- DOS date: `1980-01-01`;
- no extra fields;
- no entry comments;
- no archive comment;
- no external or internal attributes;
- one disk only.

Entry CRC-32 values are calculated over the exact stored bytes and are
verified on import. Local headers and central-directory records must agree.
The canonical encoder emits no random, machine-specific, or export-time
metadata. Therefore the same logical bundle produces byte-identical container
bytes regardless of source input order or output filename chosen by a caller.

## Container hash and canonical digest

Physical export returns:

```text
containerBytes
containerSha256
```

`containerSha256` is the SHA-256 digest of the finished physical `.reticle`
byte stream. It is transport/container integrity metadata and is deliberately
not written into `manifest.json`, which avoids circular hashing.

`canonicalDigest` remains the digest of the complete normalized canonical
ProjectSpec. It is independent from the ZIP byte stream, ZIP metadata, local
source availability, and the container filename.

## Strict parsing and path safety

The parser works directly on memory and never extracts onto the host
filesystem. It requires one canonical zero-comment ZIP end record, one
central directory, one local header per entry, matching sizes/CRC/name data,
and non-overlapping local records.

The only permitted names are the two JSON names and
`sources/<64 lowercase hex characters>`. The parser rejects traversal,
absolute paths, drive letters, backslashes, NULs, empty segments, case
variants, duplicate names, unlisted sources, and every unexpected entry. It
also rejects nonzero special-file attributes, including symlink/device-like
metadata.

The physical path hash must match the C5A manifest descriptor exactly. C5A
then independently rehashes the source bytes and verifies their linkage to
canonical evidence records. No archive path becomes evidence or filesystem
identity.

## Bounds and failure behavior

The current v1 physical bounds are:

- maximum physical container bytes: 110 MiB;
- maximum entries: 258 (two JSON entries plus 256 sources);
- maximum metadata entry: 5 MiB;
- maximum source entry: the C4D 10 MiB source limit;
- maximum aggregate source bytes: the C5A 100 MiB limit.

Declared compressed and uncompressed sizes must match and are checked against
the relevant bound before the bytes are accepted. Aggregate source size,
central-directory bounds, entry offsets, and local/central overlap are checked
without allocating based on untrusted oversized declarations.

Malformed signatures, truncated records, unsupported methods, CRC failures,
bad JSON, noncanonical JSON serialization, missing/extra entries, path/hash
mismatches, and C5A logical validation failures return an explicit invalid
result. No ProjectSpec or source store is modified by C5B parsing.

## Pipelines and restoration

Physical export calls C5A `exportPortableBundle` first. It cannot bypass
complete source closure or source verification. Physical import parses and
validates the container, reconstructs the logical bundle, and then calls C5A
`importPortableBundle`. Existing C5A results therefore remain authoritative:

- empty destination: import;
- same project and identical digest: idempotent `ALREADY_PRESENT`;
- same project ID with a different digest: conflict;
- different existing project: conflict.

Imported source bytes remain inert. C5B does not render HTML, run scripts,
fetch URLs or media, submit forms, execute Markdown code, or interpret images.

## Version boundaries and future containers

These versions remain distinct:

- physical C5B container version `1.0.0`;
- C5A logical bundle format version `1.0.0`;
- ProjectSpec schema version;
- C4A/C4B/C4E extractor versions;
- C4D local source-store schema version.

C5B is an adapter around the current logical contract. A later container
version may add a different physical encoding only through an explicit version
and migration rule; it must not silently change source identity, canonical
digest, authority, or C4 extraction semantics.

The `.reticle` file contains original evidence bytes and is therefore more
sensitive than `project-spec.json`. C5B performs no network transfer, upload,
telemetry, cloud synchronization, encryption, or key management.
