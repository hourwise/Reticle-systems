import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  attachTextExtraction,
  classifyEvidence,
  createEvidence,
  extractTextFacts,
  extractTextFactsForEvidence,
  hashBytes,
  TEXT_EXTRACTION_MAX_CODE_BLOCK_RECORDS,
  TEXT_EXTRACTION_MAX_COLOUR_RECORDS,
  TEXT_EXTRACTION_MAX_DECODED_CHARACTERS,
  TEXT_EXTRACTION_MAX_HEADING_RECORDS,
  TEXT_EXTRACTION_MAX_INPUT_BYTES,
  TEXT_EXTRACTION_MAX_LIST_RECORDS,
  TEXT_EXTRACTION_MAX_URL_RECORDS,
  TEXT_EXTRACTION_VERSION,
  textExtractionFailureMessage,
} from '@evidence';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  parseProjectSpec,
  stableStringify,
} from '@project-spec';

const sourceContentHash = 'b'.repeat(64);

function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function context(format: 'TEXT' | 'MARKDOWN' = 'TEXT') {
  return { evidenceId: 'evidence-text-fixture', sourceContentHash, format };
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('C4B deterministic text evidence', () => {
  it('extracts plain-text counts with the documented lexical rule', async () => {
    const bytes = utf8("Hello, don't re-enter. MUST SHOULD TODO feature React");
    const facts = await extractTextFacts(bytes, context());

    expect(facts).toMatchObject({
      authority: 'EXTRACTED',
      extractorVersion: TEXT_EXTRACTION_VERSION,
      sourceContentHash,
      format: 'TEXT',
      byteSize: bytes.byteLength,
      encoding: 'UTF-8',
      lineCount: 1,
      nonEmptyLineCount: 1,
      characterCount: bytes.byteLength,
      wordCount: 9,
      headings: [],
      lists: [],
      urls: [],
      colourCodes: [],
      codeBlocks: [],
      status: 'EXTRACTED',
    });
  });

  it('accepts a UTF-8 BOM and normalizes CRLF without changing structural facts', async () => {
    const lf = utf8('Title\nSecond line');
    const crlfWithBom = new Uint8Array([...utf8('\ufeffTitle\r\nSecond line')]);
    const lfFacts = await extractTextFacts(lf, context());
    const crlfFacts = await extractTextFacts(crlfWithBom, context());

    expect(crlfFacts).toMatchObject({
      status: 'EXTRACTED',
      lineCount: 2,
      nonEmptyLineCount: 2,
      characterCount: lf.byteLength,
      warnings: [
        'UTF-8 BOM removed before structural extraction.',
        'Line endings normalized to LF before structural extraction.',
      ],
    });
    expect({
      lineCount: crlfFacts.lineCount,
      nonEmptyLineCount: crlfFacts.nonEmptyLineCount,
      characterCount: crlfFacts.characterCount,
      wordCount: crlfFacts.wordCount,
    }).toEqual({
      lineCount: lfFacts.lineCount,
      nonEmptyLineCount: lfFacts.nonEmptyLineCount,
      characterCount: lfFacts.characterCount,
      wordCount: lfFacts.wordCount,
    });
    expect(crlfFacts.byteSize).not.toBe(lfFacts.byteSize);
  });

  it('extracts bounded Markdown headings, lists, links, literals, and code fences', async () => {
    const markdown = utf8(
      [
        '# Brief',
        '',
        '## Repeated',
        '## Repeated',
        '- First',
        '* Second',
        '1. One',
        '2. Two',
        '',
        '[Reference](https://example.com/docs)',
        'Plain https://example.org.',
        'Colours #183C40 rgb(24, 60, 64) hsl(0, 100%, 50%)',
        '',
        '```TypeScript',
        '# not a heading',
        '- not a list',
        '```',
      ].join('\n')
    );
    const facts = await extractTextFacts(markdown, context('MARKDOWN'));

    expect(facts.status).toBe('EXTRACTED');
    expect(facts.headings).toEqual([
      { level: 1, text: 'Brief', line: 1, startOffset: 0, endOffset: 7 },
      { level: 2, text: 'Repeated', line: 3, startOffset: 9, endOffset: 20 },
      { level: 2, text: 'Repeated', line: 4, startOffset: 21, endOffset: 32 },
    ]);
    expect(
      facts.lists.map(({ kind, marker, text, line }) => ({ kind, marker, text, line }))
    ).toEqual([
      { kind: 'UNORDERED', marker: '-', text: 'First', line: 5 },
      { kind: 'UNORDERED', marker: '*', text: 'Second', line: 6 },
      { kind: 'ORDERED', marker: '1.', text: 'One', line: 7 },
      { kind: 'ORDERED', marker: '2.', text: 'Two', line: 8 },
    ]);
    expect(
      facts.urls.map(({ source, url, surfaceText, line }) => ({ source, url, surfaceText, line }))
    ).toEqual([
      {
        source: 'MARKDOWN_LINK',
        url: 'https://example.com/docs',
        surfaceText: 'Reference',
        line: 10,
      },
      { source: 'PLAIN', url: 'https://example.org', surfaceText: undefined, line: 11 },
    ]);
    expect(
      facts.colourCodes.map(({ syntax, raw, canonical, line }) => ({
        syntax,
        raw,
        canonical,
        line,
      }))
    ).toEqual([
      { syntax: 'HEX', raw: '#183C40', canonical: '#183C40', line: 12 },
      { syntax: 'RGB', raw: 'rgb(24, 60, 64)', canonical: '#183C40', line: 12 },
      { syntax: 'HSL', raw: 'hsl(0, 100%, 50%)', canonical: '#FF0000', line: 12 },
    ]);
    expect(facts.codeBlocks).toEqual([
      {
        language: 'TypeScript',
        line: 14,
        startOffset: markdown.length - '```TypeScript\n# not a heading\n- not a list\n```'.length,
        endOffset: markdown.length,
      },
    ]);
  });

  it('keeps repeated headings distinguishable and records source positions in normalized text', async () => {
    const facts = await extractTextFacts(utf8('## Same\r\n## Same'), context('MARKDOWN'));

    expect(facts.headings).toEqual([
      { level: 2, text: 'Same', line: 1, startOffset: 0, endOffset: 7 },
      { level: 2, text: 'Same', line: 2, startOffset: 8, endOffset: 15 },
    ]);
  });

  it('treats empty text and NUL bytes as deterministic observable input', async () => {
    const empty = await extractTextFacts(new Uint8Array(), context());
    const nul = await extractTextFacts(utf8('before\u0000after'), context());

    expect(empty).toMatchObject({
      status: 'EXTRACTED',
      lineCount: 0,
      characterCount: 0,
      wordCount: 0,
    });
    expect(nul).toMatchObject({ status: 'EXTRACTED', characterCount: 12, wordCount: 2 });
    expect(nul.warnings).toContain('NUL character present in decoded text.');
  });

  it('fails safely for invalid UTF-8, malformed Markdown fences, and unsupported HTML', async () => {
    const invalid = await extractTextFacts(Uint8Array.from([0xc3, 0x28]), context());
    const malformedMarkdown = await extractTextFacts(
      utf8('```ts\nconst x = 1;'),
      context('MARKDOWN')
    );
    const html = await extractTextFacts(utf8('<h1>Not parsed</h1>'), {
      ...context(),
      format: 'HTML',
    });

    expect(invalid).toMatchObject({ status: 'FAILED', format: 'TEXT', byteSize: 2 });
    expect(malformedMarkdown).toMatchObject({ status: 'FAILED', format: 'MARKDOWN' });
    expect(html).toMatchObject({ status: 'UNSUPPORTED', format: 'HTML' });
    expect(textExtractionFailureMessage(undefined)).toBeNull();
    expect(textExtractionFailureMessage({ status: 'EXTRACTED' })).toBeNull();
    expect(textExtractionFailureMessage(invalid)).toBe(invalid.error);
  });

  it('enforces input and structural record bounds without timing assumptions', async () => {
    const oversized = await extractTextFacts(
      new Uint8Array(TEXT_EXTRACTION_MAX_INPUT_BYTES + 1),
      context()
    );
    const veryLongLine = new Uint8Array(TEXT_EXTRACTION_MAX_DECODED_CHARACTERS + 1).fill(0x61);
    const decodedOversized = await extractTextFacts(veryLongLine, context());
    const headings = await extractTextFacts(
      utf8(
        Array.from(
          { length: TEXT_EXTRACTION_MAX_HEADING_RECORDS + 1 },
          (_, index) => `# H${index}`
        ).join('\n')
      ),
      context('MARKDOWN')
    );
    const lists = await extractTextFacts(
      utf8(
        Array.from(
          { length: TEXT_EXTRACTION_MAX_LIST_RECORDS + 1 },
          (_, index) => `- L${index}`
        ).join('\n')
      ),
      context('MARKDOWN')
    );
    const urls = await extractTextFacts(
      utf8(
        Array.from(
          { length: TEXT_EXTRACTION_MAX_URL_RECORDS + 1 },
          (_, index) => `https://example.com/${index}`
        ).join(' ')
      ),
      context()
    );
    const colours = await extractTextFacts(
      utf8(
        Array.from({ length: TEXT_EXTRACTION_MAX_COLOUR_RECORDS + 1 }, () => '#183C40').join(' ')
      ),
      context()
    );
    const codeBlocks = await extractTextFacts(
      utf8(
        Array.from({ length: TEXT_EXTRACTION_MAX_CODE_BLOCK_RECORDS + 1 }, () => '```\n```').join(
          '\n'
        )
      ),
      context('MARKDOWN')
    );

    expect(oversized.status).toBe('FAILED');
    expect(decodedOversized.status).toBe('FAILED');
    expect(headings.status).toBe('FAILED');
    expect(lists.status).toBe('FAILED');
    expect(urls.status).toBe('FAILED');
    expect(colours.status).toBe('FAILED');
    expect(codeBlocks.status).toBe('FAILED');
    expect(headings.error).toBe('Text structure exceeds the deterministic extraction bounds.');
  });

  it('keeps identity stable across filenames, changes it for different bytes, and preserves classification', async () => {
    const firstBytes = utf8('same text');
    const differentBytes = utf8('different text');
    const firstHash = await hashBytes(asArrayBuffer(firstBytes));
    const differentHash = await hashBytes(asArrayBuffer(differentBytes));
    const firstEvidence = createEvidence({
      type: 'DOCUMENT',
      source: 'first.txt',
      hash: firstHash,
    });
    const renamedEvidence = createEvidence({
      type: 'DOCUMENT',
      source: 'renamed.txt',
      hash: firstHash,
    });
    const differentEvidence = createEvidence({
      type: 'DOCUMENT',
      source: 'different.txt',
      hash: differentHash,
    });
    const firstFacts = await extractTextFactsForEvidence(firstEvidence, firstBytes);
    const renamedFacts = await extractTextFactsForEvidence(renamedEvidence, firstBytes);
    const differentFacts = await extractTextFactsForEvidence(differentEvidence, differentBytes);
    const classified = classifyEvidence(
      attachTextExtraction(firstEvidence, firstFacts),
      'REFERENCE',
      ['OTHER']
    );

    expect(firstEvidence.id).toBe(renamedEvidence.id);
    expect(firstEvidence.id).not.toBe(differentEvidence.id);
    expect({ ...firstFacts, evidenceId: 'renamed' }).toEqual({
      ...renamedFacts,
      evidenceId: 'renamed',
    });
    expect(differentFacts.sourceContentHash).toBe(differentHash);
    expect(classified.id).toBe(firstEvidence.id);
    expect(classified.hash).toBe(firstEvidence.hash);
    expect(classified.textFacts).toEqual(firstFacts);
  });

  it('persists derived facts in canonical ProjectSpec without creating semantic records', async () => {
    const bytes = utf8('# Notes\nMUST remain ordinary text');
    const hash = await hashBytes(asArrayBuffer(bytes));
    const evidence = createEvidence({ type: 'DOCUMENT', source: 'notes.md', hash });
    const facts = await extractTextFactsForEvidence(evidence, bytes, 'MARKDOWN');
    const withFacts = attachTextExtraction(evidence, facts);
    const spec = {
      ...createEmptyProjectSpec({ name: 'Text facts', type: 'WEBSITE' }),
      evidence: [withFacts],
    };
    const parsed = parseProjectSpec(stableStringify(spec));

    expect(spec.requirements).toEqual([]);
    expect(spec.technologyDecisions).toEqual([]);
    expect(parsed.error).toBeNull();
    expect(parsed.spec?.evidence[0].textFacts).toEqual(facts);
    expect(canonicalDigest(spec)).toBe(canonicalDigest(JSON.parse(stableStringify(spec))));
    expect(canonicalDigest(spec)).not.toBe(canonicalDigest({ ...spec, evidence: [evidence] }));
  });

  it('does not fetch, execute code, or infer technology from a code language label', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const facts = await extractTextFacts(
      utf8('```TypeScript\nconst value = 1;\n```'),
      context('MARKDOWN')
    );

    expect(facts.codeBlocks[0].language).toBe('TypeScript');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(facts.status).toBe('EXTRACTED');
  });
});
