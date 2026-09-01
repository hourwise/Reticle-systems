# Deterministic Image Evidence Extraction

## Purpose and authority

C4A extracts facts that are objectively observable in a supported image byte
stream. It does not interpret the image, infer intent, assign a visual
preference, or create a requirement.

Every result has `authority: EXTRACTED`. Human classifications remain the
authority for subjective meaning. In particular, extraction never creates or
changes `USER_CONFIRMED`, `MUST`, `SHOULD`, technology acceptance, visual
preferences, or requirement confirmation.

## Architecture decision

Image facts are an optional, typed `imageFacts` field on the canonical
`EvidenceItem`. This is a deliberately small derived projection rather than
a second evidence identity or a new requirement model. The projection carries
the evidence ID and source content hash, so ProjectSpec validation can reject a
result attached to a different byte stream.

This direct optional field preserves the existing ProjectSpec authority and
deterministic serialization while making the current derived result available
to local UI and export consumers. Re-extraction replaces only the derived
projection: the evidence ID, source hash, user classification, annotations,
and requirement relationships remain unchanged. If the algorithm changes,
the same evidence can retain its identity while receiving a result with a new
`extractorVersion`; historical derived results must not be silently presented
as if they came from the new algorithm.

The field is additive and optional, so existing ProjectSpec drafts remain
valid. It is normalized and included in the canonical digest when present;
the digest therefore records the current derived projection without allowing
that projection to become semantic authority.

## Fact model

`ImageExtractionResult` contains:

- `evidenceId` and `sourceContentHash` for identity linkage;
- `authority`, always `EXTRACTED`;
- `extractorVersion`, currently `1.0.0`;
- recognized `format`;
- exact compressed input `byteSize`;
- decoded `width`, `height`, and reduced integer `aspectRatio` when decoding succeeds;
- an ordered bounded `palette` of canonical uppercase six-digit HEX values;
- `status`: `EXTRACTED`, `UNSUPPORTED`, or `FAILED`;
- deterministic `warnings` and a stable `error` message where appropriate.

No local path, filename, timestamp, session ID, random ID, machine metadata,
or network response is stored in the result.

## Supported formats

Extractor `1.0.0` fully decodes only 8-bit, non-interlaced PNGs with colour
types grayscale, RGB, indexed palette, grayscale-alpha, and RGBA. PNG chunk
bounds, CRCs, dimensions, filter methods, palette indexes, and the compressed
scanline length are checked.

JPEG and WebP signatures are recognized so the user receives a specific,
visible unsupported result, but they are not decoded by this extractor. Other
formats are also unsupported. The implementation does not claim dimensions or
palette facts for a format it has not actually decoded.

## Dimensions, byte size, and aspect ratio

`byteSize` is the exact number of input bytes, including PNG compression and
container bytes. It is not decoded pixel-memory size.

The aspect ratio is reduced by the greatest common divisor. For example,
192 × 108 is serialized as `{ "numerator": 16, "denominator": 9 }`, avoiding
unstable floating-point output.

## Palette algorithm

Palette extraction is a bounded deterministic projection:

1. Decode pixels into observable RGBA values.
2. Visit at most 4,096 pixels at evenly spaced linear pixel indexes, in image
   order. Smaller images visit every pixel.
3. Quantize each visible composited pixel to a 5-bit bucket per channel.
4. Accumulate count and channel sums for each bucket.
5. Order buckets by descending count, then ascending numeric bucket key.
6. Emit at most six colours, using the rounded channel mean of each selected
   bucket as uppercase `#RRGGBB`.

The version, sample limit, quantization, ordering, tie-breaking, and palette
maximum are source-level constants. No randomness, locale ordering, object
insertion ordering, browser image-decoder metadata, or wall-clock behavior is
used.

## Transparency

Fully transparent pixels (`alpha = 0`) do not contribute to the palette, so
hidden RGB payload values cannot become visible colours. Opaque pixels are
used as-is. Semi-transparent pixels are composited over opaque white using
the fixed integer rule:

`floor((channel × alpha + 255 × (255 − alpha) + 127) / 255)`.

This gives a repeatable visible colour without inventing a semantic label.

## Bounded work and input safety

The extractor rejects input above 10 MiB, images above 4,000,000 pixels, and
scanlines above 16 MiB. Deflate output is read only up to the exact expected
filtered-scanline length; excess output fails safely. Palette work is bounded
by 4,096 sampled pixels and six output colours.

Image bytes are untrusted. Empty, malformed, truncated, invalid-CRC,
unsupported-mode, and unsupported-format input returns a stable result rather
than throwing through the evidence workflow. A failed extraction is attached
to the evidence item when possible, so the original content-addressed evidence
record remains available and is not corrupted. Extraction is local and has no
network dependency or network call.

## User palettes and re-extraction

`EvidenceItem.palette` remains the user-supplied canonical palette. Extracted
colours are stored separately as `imageFacts.palette` and are presented as
**Observed colours**. An extracted colour does not become a user-stated colour
or requirement until a person explicitly supplies that meaning through the
existing evidence flow.

Re-running extraction with the same bytes, evidence ID, source hash, and
extractor version produces the same dimensions, ratio, byte size, status,
warnings, palette, and canonical serialization. Renaming the file does not
change content identity or extracted source facts. A future extractor version
must produce a new derived result with its own version and must not rewrite
historical human interpretation.

## C4E deterministic local HTML evidence

HTML uses a separate `htmlFacts` projection for bounded, non-executing facts
from local UTF-8 HTML source. It records literal metadata, headings, links,
media references, forms, controls, scripts, stylesheets, and style colour
literals without fetching or executing anything. It remains `EXTRACTED`, uses
the C4D local source store, and does not infer frameworks, requirements, or
preferences. See [HTML_EVIDENCE_EXTRACTION.md](HTML_EVIDENCE_EXTRACTION.md).

## C4B deterministic text evidence

Text and Markdown facts use the same derived-projection and authority model.
See [TEXT_EVIDENCE_EXTRACTION.md](TEXT_EVIDENCE_EXTRACTION.md) for the UTF-8,
line-ending, lexical, Markdown, URL, colour-literal, code-fence, bound, and
failure rules.

Original source-byte custody and reload behavior are separate from extraction
and are documented in [LOCAL_EVIDENCE_STORAGE.md](LOCAL_EVIDENCE_STORAGE.md).
Re-extraction consumes only a hash-verified local source and preserves the
EvidenceItem identity and human classifications.
