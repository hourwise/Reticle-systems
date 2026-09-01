# Deterministic Text and Document Evidence Extraction

## Purpose and authority

C4B extracts objectively observable text and document structure from a local
byte stream. It answers what textual syntax is present; it does not answer what
the document means or what the author intends.

Every result has `authority: EXTRACTED`. Extraction never creates or confirms
`USER_CONFIRMED`, `MUST`, `SHOULD`, technology acceptance, project decisions,
visual preferences, or requirements. Literal words such as `MUST`, `SHOULD`,
`TODO`, and `React` remain ordinary observed text.

## Canonical state and identity

C4A established that derived evidence projections are part of the complete
canonical ProjectSpec state. C4B preserves that model:

`canonicalDigest = digest(complete canonical ProjectSpec state)`

It is not project identity, evidence identity, requirement identity, or a
human-intent-only digest. C4B does not introduce a second digest. A future
authority/semantic digest could be designed separately if signing or
intent-equivalence requires one.

`textFacts` is an optional derived projection on `EvidenceItem`. It carries the
same evidence ID and source content hash as its parent. Re-extraction replaces
only this projection; the evidence ID, source hash, classifications,
annotations, relationships, and requirements remain unchanged. The current
derived projection participates in `canonicalDigest`, so a future extractor
version or changed derived result may intentionally change that digest without
changing evidence identity or requirement IDs.

## Supported formats

Extractor `1.0.0` supports:

- `TEXT`: UTF-8 plain text counts and literal URL/colour-code records;
- `MARKDOWN`: the same facts plus a bounded Markdown structural subset.

HTML files are recognized as `HTML` but returned as `UNSUPPORTED`; C4B does
not parse HTML. PDF, DOCX, URL fetching, crawling, OCR, and complete Markdown
rendering are out of scope.

## Encoding and line endings

UTF-8 is the only supported encoding. A UTF-8 BOM is accepted and one leading
BOM is removed before structural extraction. Invalid UTF-8 returns a stable
`FAILED` result; bytes are not silently reinterpreted using a machine or OS
locale.

The source content hash and exact byte size preserve LF/CRLF differences.
Structural extraction normalizes CRLF and lone CR to LF. `lineCount`,
`nonEmptyLineCount`, `characterCount`, and all positions refer to the decoded,
BOM-free, LF-normalized text. Positions are UTF-16 code-unit offsets in that
single normalized coordinate system. A deterministic warning records BOM
removal or line-ending normalization.

An empty text file is valid extracted evidence with zero counts. A final
newline creates the final empty line in the normal `lineCount` convention.
Whitespace-only lines are not counted as non-empty.

## Plain-text facts

Plain text records:

- line count;
- non-empty line count;
- normalized character count;
- word count;
- explicit HTTP/HTTPS URL records;
- syntactically valid HEX, RGB, and HSL colour-code records.

The word rule counts maximal runs of Unicode letters or numbers. A single
straight or curly apostrophe between such runs remains part of the same word;
hyphens split words. This is lexical counting only and performs no sentiment,
topic, intent, importance, requirement, priority, or technology inference.

## Markdown structure

The bounded Markdown parser records only syntax that is present literally:

- ATX headings with one to six `#` markers and their level, text, line, and
  normalized offsets;
- unordered list item lines beginning with `-`, `*`, or `+`;
- ordered list item lines beginning with digits followed by `.`;
- fenced code blocks using backticks or tildes, including the literal info
  string as `language` when supplied.

List records contain their literal marker and trimmed item surface. Nested or
continued list semantics are not inferred. A `- [ ]` line is only an
unordered list record; it is not treated as an unfinished requirement.
Repeated headings remain separate records because source position is part of
their identity.

An unclosed fence returns a stable `FAILED` result. Code is never executed or
syntax-checked. A language label is merely observed evidence and never becomes
a technology preference.

## URLs and colour literals

Only syntactically explicit HTTP/HTTPS URLs are recorded. Markdown links store
their literal surface text, URL, source, line, and normalized offsets. Bare
URLs store the URL and source position. Trailing sentence punctuation is not
part of the recorded URL. No URL is fetched, scored, trusted, or interpreted.

HEX, `rgb(...)`, and `hsl(...)` strings are recorded only when the existing
deterministic colour normalizer can parse them. Each record retains the literal
`raw` string and a canonical uppercase HEX value. These are observed literals,
not additions to the user-supplied palette authority.

URLs and colour literals inside a fenced code block remain literal observed
surfaces, while Markdown link syntax, headings, and list syntax inside that
block are not parsed as document structure.

## Bounded work and input safety

Extractor `1.0.0` uses explicit limits:

- input bytes: 10 MiB;
- decoded characters: 2,000,000 UTF-16 code units;
- lines: 100,000;
- heading records: 512;
- list records: 2,048;
- URL records: 1,024;
- colour-code records: 1,024;
- code-block records: 256.

Exceeding a limit returns `FAILED` with a deterministic error and never grows
the corresponding result array beyond its bound. Malformed Markdown fences,
invalid UTF-8, empty input, embedded NUL characters, oversized input, and
pathological record counts are handled without throwing through the evidence
workflow. NUL is retained as decoded text and produces a warning.

The extractor is fully local and has no network dependency. It does not
execute document content or invoke an AI, LLM, embedding model, OCR engine,
semantic classifier, or remote API.

## Evidence integration and re-extraction

Text/document uploads may attach `textFacts` while retaining the original
content-addressed `EvidenceItem`. The Evidence Board shows a compact summary
such as observed format, line count, heading/list/link counts, status, and
extractor version; it does not dump the document or raw JSON by default.

Changing a human classification does not re-extract or change the extracted
source facts. Repeating extraction over equivalent bytes with the same
evidence context and version produces byte-stable facts and canonical
serialization. A later extractor version creates a new derived projection and
must not silently rewrite historical human meaning.
