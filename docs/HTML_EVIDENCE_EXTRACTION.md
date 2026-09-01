# Deterministic HTML Evidence Extraction

## Scope and authority

C4E extracts only bounded, objectively observable structure from local HTML
source bytes. It never loads the file as a page, follows a URL, executes
JavaScript, submits a form, applies CSS, loads media/fonts/frames, or calls a
network service. It also does not infer framework, accessibility, security,
requirement, preference, or project meaning.

Every result has authority: EXTRACTED. The C4C promotion flow is still the
only route from observed evidence to USER_STATED project state.

## Architecture and identity

HTML uses a separate optional htmlFacts: HtmlExtractionResult projection on
EvidenceItem. This keeps HTML-specific records explicit and leaves the C4B
textFacts projection and its output unchanged. The result retains the
evidence ID and source content hash; attaching it cannot change the evidence
identity, classification, or relationships.

htmlFacts is part of the complete canonical ProjectSpec state when present,
so it participates in canonicalDigest. Original bytes are not part of
ProjectSpec and local source availability does not participate in the digest.
Re-extraction can replace the versioned derived projection without changing
the source evidence identity or human authority.

Extractor version 1.0.0 uses a small pure TypeScript source scanner. It does
not use DOMParser, an iframe, a live browser context, or a third-party parser.
Its records use deterministic document-order indices rather than approximate
source positions. Text records compact decoded whitespace; HTML entities
remain literal source text because C4E does not interpret content.

## Input and encoding

The supported encoding is UTF-8 only. A UTF-8 BOM is removed before parsing
and produces a deterministic warning. Invalid UTF-8 returns FAILED; no
legacy encoding is guessed. CRLF and CR are normalized to LF for parsing and
text compaction, while byteSize and the source hash continue to describe the
original bytes.

The file-import route accepts text/html, .html, and .htm. An extension is used
as a fallback only when the MIME type is empty or application/octet-stream; a
contradictory explicit MIME type remains authoritative for input recognition.
URL evidence continues to be a recorded URL and is never transformed into
HTML.

## Observable facts

The projection records, where literally present:

- doctype, title, lang, charset, viewport, description, canonical-link href,
  base href, and bounded structural counts;
- H1-H6 text, level, literal id, and document order;
- landmark tags and literal ARIA roles;
- anchor text, href, target, rel, and a syntax-local URL kind;
- image, picture/source, video, and audio references with literal media
  attributes;
- form method/action and bounded input, textarea, select, and button facts;
- script src/type/module/inline metadata and stylesheet references;
- inline style/style-block colour literals normalized with the existing
  deterministic colour parser;
- bounded class/id/event-handler counts and deterministic safety warnings.

URL kinds describe syntax only (ABSOLUTE_HTTP, ABSOLUTE_HTTPS, RELATIVE,
FRAGMENT, MAILTO, TEL, JAVASCRIPT, DATA, or OTHER). They are not trust,
safety, destination, or content judgements. Literal colour values are
observed colours, not a user palette or recommendation.

## Non-execution and malformed markup

Script contents are skipped as raw text and are never evaluated. Iframes,
objects, embeds, event-handler attributes, javascript: URLs, data: URLs, and
meta refresh are recorded or warned about without executing or loading
anything. Stylesheets and media are recorded without fetching them.

The scanner repairs mismatched closing tags by finalizing intervening open
records and reports deterministic warnings for repair, unmatched tags,
unterminated declarations, comments, raw script/style elements, and unclosed
elements. Therefore structural records describe this scanner's normalized
tree, not an assertion about the author's intended DOM.

## Bounds and failures

Extractor 1.0.0 rejects input above 10 MiB or 2,000,000 decoded characters.
It also bounds total elements at 100,000; headings at 512; links at 2,048;
media at 1,024; forms at 256; controls/buttons at 2,048; scripts and
stylesheets at 256; style blocks at 256; colours, ARIA roles, and landmarks
at 1,024; and individual attribute values at 4,096 characters. Exceeding a
hard bound returns a deterministic FAILED result with no partial result
treated as extracted.

Empty HTML is a valid zero-element extraction. Malformed bytes fail safely
without changing the underlying evidence record. All output arrays, warning
order, and record order are deterministic.

## Persistence and promotion

Imported HTML bytes use the existing C4D content-addressed EvidenceSourceStore
keyed by verified SHA-256. IndexedDB is local-only; there is no upload, sync,
analytics transport, or URL fetch. On reload, the store verifies the bytes
before they are re-extracted. Missing or corrupt bytes do not delete
canonical evidence or invalidate human meaning.

C4C may explicitly cite the whole HTML evidence item and promote that
citation. Headings, links, buttons, and other records remain extracted facts
until a human explicitly chooses a promotion target and any required
wording, category, priority, significance, or boundary meaning. No HTML text
becomes a requirement or technology preference automatically.
