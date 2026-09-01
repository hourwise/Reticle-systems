import { describe, expect, it, vi } from 'vitest';
import {
  attachHtmlExtraction,
  classifyEvidence,
  createEvidence,
  createWholeEvidenceCitation,
  extractHtmlFactsForEvidence,
  hashBytes,
  HTML_EXTRACTION_MAX_LINK_RECORDS,
  validateEvidenceCitation,
} from '@evidence';
import { canonicalDigest, createEmptyProjectSpec, type EvidenceItem } from '@project-spec';
import {
  createInMemoryEvidenceSourceStore,
  type EvidenceSourceStore,
} from '@/lib/evidenceSourceStore';
import {
  reextractLocalEvidence,
  restoreLocalEvidenceSources,
} from '@/lib/evidenceSourcePersistence';

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

async function htmlEvidence(
  value: string | Uint8Array = '<!doctype html><html><body><h1>Brief</h1></body></html>',
  source = 'page.html'
): Promise<{ evidence: EvidenceItem; bytes: Uint8Array }> {
  const bytes = typeof value === 'string' ? utf8(value) : value;
  const hash = await hashBytes(asArrayBuffer(bytes));
  const evidence = createEvidence({
    type: 'DOCUMENT',
    source,
    hash,
    metadata: { mimeType: 'text/html', size: bytes.byteLength },
  });
  return { evidence, bytes };
}

describe('C4E deterministic local HTML evidence', () => {
  it('extracts bounded document, structure, reference, form, media, script, and style facts', async () => {
    const source = [
      '\ufeff<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="UTF-8">',
      '<meta name="viewport" content="width=device-width">',
      '<meta name="description" content="A local gallery">',
      '<meta http-equiv="refresh" content="5;url=/later">',
      '<title>Pickle Gallery</title>',
      '<link rel="canonical" href="https://example.com/pickles">',
      '<link rel="stylesheet" href="/styles.css">',
      '<base href="/gallery/">',
      '<style>.hero { color: #183C40; background: rgb(246, 231, 193); }</style>',
      '</head>',
      '<body class="page" id="top" style="color: #abc">',
      '<header role="banner"><nav>Menu</nav></header>',
      '<main>',
      '<h1 id="welcome">Pickle Gallery</h1>',
      '<section><h2>Featured</h2>',
      '<a href="https://example.com" target="_blank" rel="noopener">Visit</a>',
      '<a href="/about">About</a><a href="#welcome">Top</a><a href="mailto:hello@example.com">Email</a>',
      '<a href="tel:+44123">Call</a><a href="javascript:alert(1)">Unsafe</a><a href="data:text/plain,x">Data</a>',
      '<img src="pickles.jpg" srcset="small.jpg 1x" alt="Jar" width="100" height="80" loading="lazy">',
      '<picture><source srcset="pickles.webp"><img alt="Second"></picture>',
      '<video src="clip.mp4"></video><audio src="sound.mp3"></audio>',
      '</section>',
      '<form method="post" action="/search"><input type="search" name="q" required autocomplete="off" placeholder="Search">',
      '<textarea name="notes">Notes</textarea><select name="sort"><option>Newest</option></select>',
      '<button type="submit" name="go">Search</button>',
      '</form>',
      '<button onclick="alert(1)">Inline</button>',
      '<script src="/react.js" type="module"></script><script>globalThis.__mustNotRun = true;</script>',
      '<iframe src="https://frame.example"></iframe><object data="x.swf"></object><embed src="x.bin">',
      '</main><footer>Footer</footer>',
      '</body></html>',
    ].join('\r\n');
    const { evidence, bytes } = await htmlEvidence(source);
    const facts = await extractHtmlFactsForEvidence(evidence, bytes);

    expect(facts).toMatchObject({
      evidenceId: evidence.id,
      authority: 'EXTRACTED',
      extractorVersion: '1.0.0',
      sourceContentHash: evidence.hash,
      format: 'HTML',
      byteSize: bytes.byteLength,
      encoding: 'UTF-8',
      doctypePresent: true,
      title: 'Pickle Gallery',
      lang: 'en',
      metaCharset: 'UTF-8',
      metaViewport: 'width=device-width',
      metaDescription: 'A local gallery',
      canonicalLinkHref: 'https://example.com/pickles',
      baseHref: '/gallery/',
      status: 'EXTRACTED',
    });
    expect(facts.counts).toMatchObject({
      headings: 2,
      links: 7,
      media: 6,
      forms: 1,
      controls: 5,
      buttons: 2,
      scripts: 2,
      stylesheets: 1,
      styleBlocks: 1,
      landmarks: 5,
      classAttributes: 1,
      idAttributes: 2,
      eventHandlerAttributes: 1,
    });
    expect(facts.headings).toEqual([
      expect.objectContaining({ level: 1, id: 'welcome', text: 'Pickle Gallery' }),
      expect.objectContaining({ level: 2, text: 'Featured' }),
    ]);
    expect(facts.landmarks.map(({ tag, role }) => ({ tag, role }))).toEqual([
      { tag: 'HEADER', role: 'banner' },
      { tag: 'NAV', role: undefined },
      { tag: 'MAIN', role: undefined },
      { tag: 'SECTION', role: undefined },
      { tag: 'FOOTER', role: undefined },
    ]);
    expect(facts.links.map((link) => link.kind)).toEqual([
      'ABSOLUTE_HTTPS',
      'RELATIVE',
      'FRAGMENT',
      'MAILTO',
      'TEL',
      'JAVASCRIPT',
      'DATA',
    ]);
    expect(facts.links[0]).toMatchObject({
      text: 'Visit',
      href: 'https://example.com',
      target: '_blank',
      rel: 'noopener',
    });
    expect(facts.media).toEqual([
      expect.objectContaining({ tag: 'IMG', src: 'pickles.jpg', alt: 'Jar', width: '100' }),
      expect.objectContaining({ tag: 'PICTURE' }),
      expect.objectContaining({ tag: 'SOURCE', srcset: 'pickles.webp' }),
      expect.objectContaining({ tag: 'IMG', alt: 'Second' }),
      expect.objectContaining({ tag: 'VIDEO', src: 'clip.mp4' }),
      expect.objectContaining({ tag: 'AUDIO', src: 'sound.mp3' }),
    ]);
    expect(facts.forms).toEqual([
      expect.objectContaining({ method: 'post', action: '/search', controlCount: 4 }),
    ]);
    expect(facts.controls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tag: 'INPUT', type: 'search', required: true }),
        expect.objectContaining({ tag: 'TEXTAREA', text: 'Notes' }),
        expect.objectContaining({ tag: 'SELECT', text: 'Newest' }),
        expect.objectContaining({ tag: 'BUTTON' }),
      ])
    );
    expect(facts.buttons.map((button) => button.text)).toEqual(['Search', 'Inline']);
    expect(facts.scripts).toEqual([
      expect.objectContaining({ src: '/react.js', module: true, inline: false }),
      expect.objectContaining({ inline: true, module: false }),
    ]);
    expect(facts.stylesheets).toEqual([expect.objectContaining({ href: '/styles.css' })]);
    expect(facts.colourLiterals.map(({ canonical }) => canonical)).toEqual([
      '#183C40',
      '#F6E7C1',
      '#AABBCC',
    ]);
    expect(facts.warnings).toEqual(
      expect.arrayContaining([
        'META_REFRESH_PRESENT',
        'INLINE_EVENT_HANDLERS_PRESENT',
        'SCRIPT_ELEMENTS_PRESENT',
        'JAVASCRIPT_URL_PRESENT',
        'DATA_URL_PRESENT',
        'IFRAME_ELEMENTS_PRESENT',
        'OBJECT_OR_EMBED_ELEMENTS_PRESENT',
      ])
    );
  });

  it('is byte-stable and filename-independent, including BOM and line-ending normalization', async () => {
    const first = await htmlEvidence('\ufeff<h1>Same</h1>\r\n<p>Text</p>', 'first.html');
    const second = await htmlEvidence('\ufeff<h1>Same</h1>\r\n<p>Text</p>', 'renamed.htm');
    const firstFacts = await extractHtmlFactsForEvidence(first.evidence, first.bytes);
    const secondFacts = await extractHtmlFactsForEvidence(second.evidence, second.bytes);
    expect(second.evidence.id).toBe(first.evidence.id);
    expect(second.evidence.hash).toBe(first.evidence.hash);
    expect(secondFacts).toEqual(firstFacts);
    expect(firstFacts.warnings).toEqual([
      'UTF-8 BOM removed before HTML parsing.',
      'Line endings normalized to LF before HTML parsing.',
    ]);
    expect(firstFacts.headings[0]?.text).toBe('Same');
    expect(firstFacts).toEqual(await extractHtmlFactsForEvidence(first.evidence, first.bytes));
    const different = await htmlEvidence('<h1>Different</h1>', 'different.html');
    expect(different.evidence.id).not.toBe(first.evidence.id);
    expect(different.evidence.hash).not.toBe(first.evidence.hash);
  });

  it('fails safely for invalid UTF-8 and bounded structure', async () => {
    const invalid = await htmlEvidence(Uint8Array.from([0xff, 0xfe]), 'invalid.html');
    await expect(
      extractHtmlFactsForEvidence(invalid.evidence, invalid.bytes)
    ).resolves.toMatchObject({
      status: 'FAILED',
      error: 'HTML data is not valid UTF-8.',
      headings: [],
      links: [],
    });

    const links = Array.from(
      { length: HTML_EXTRACTION_MAX_LINK_RECORDS + 1 },
      (_, index) => '<a href="/' + index + '">Link</a>'
    ).join('');
    const bounded = await htmlEvidence(links, 'too-many-links.html');
    await expect(
      extractHtmlFactsForEvidence(bounded.evidence, bounded.bytes)
    ).resolves.toMatchObject({
      status: 'FAILED',
      error: 'HTML structure exceeds the deterministic extraction bounds.',
    });
  });

  it('repairs malformed markup deterministically and leaves empty HTML observable', async () => {
    const malformed = await htmlEvidence('<div><span>Text</div><p>After', 'malformed.html');
    const first = await extractHtmlFactsForEvidence(malformed.evidence, malformed.bytes);
    const second = await extractHtmlFactsForEvidence(malformed.evidence, malformed.bytes);
    expect(first).toEqual(second);
    expect(first.status).toBe('EXTRACTED');
    expect(first.warnings).toContain('MISMATCHED_END_TAG_REPAIRED');
    expect(first.warnings).toContain('UNCLOSED_ELEMENTS_FINALIZED_AT_END');

    const empty = await htmlEvidence('', 'empty.html');
    await expect(extractHtmlFactsForEvidence(empty.evidence, empty.bytes)).resolves.toMatchObject({
      status: 'EXTRACTED',
      byteSize: 0,
      counts: expect.objectContaining({ elements: 0 }),
    });
  });

  it('records dangerous markup as facts/warnings without execution or network access', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { evidence, bytes } = await htmlEvidence(
      '<script>globalThis.__c4eExecuted = true</script><iframe src="/frame"></iframe><a href="javascript:alert(1)">Run</a>',
      'dangerous.html'
    );
    const facts = await extractHtmlFactsForEvidence(evidence, bytes);
    expect(facts.status).toBe('EXTRACTED');
    expect(facts.scripts[0]?.inline).toBe(true);
    expect(facts.warnings).toEqual(
      expect.arrayContaining([
        'SCRIPT_ELEMENTS_PRESENT',
        'IFRAME_ELEMENTS_PRESENT',
        'JAVASCRIPT_URL_PRESENT',
      ])
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((globalThis as { __c4eExecuted?: boolean }).__c4eExecuted).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it('keeps HTML facts EXTRACTED and supports verified local reload without changing canonical state', async () => {
    const { evidence, bytes } = await htmlEvidence(
      '<!doctype html><html><body><h1>Brief</h1><a href="/search">Search</a></body></html>',
      'brief.html'
    );
    const facts = await extractHtmlFactsForEvidence(evidence, bytes);
    const extracted = attachHtmlExtraction(evidence, facts);
    const classified = classifyEvidence(extracted, 'LIKE', ['OTHER']);
    const store = createInMemoryEvidenceSourceStore();
    expect(
      (
        await store.putEvidenceSource(classified.hash, bytes, {
          contentType: 'text/html',
          byteSize: bytes.byteLength,
        })
      ).status
    ).toBe('AVAILABLE');
    const spec = {
      ...createEmptyProjectSpec({ name: 'HTML reload', type: 'WEBSITE' }),
      evidence: [classified],
    };
    const before = canonicalDigest(spec);
    const restored = await restoreLocalEvidenceSources(spec, store);
    expect(restored.statuses[classified.id]).toBe('AVAILABLE');
    expect(restored.textSources).toEqual({});
    expect(canonicalDigest(spec)).toBe(before);

    const reextracted = await reextractLocalEvidence(classified, store);
    expect(reextracted.status).toBe('AVAILABLE');
    expect(reextracted.evidence.id).toBe(classified.id);
    expect(reextracted.evidence.hash).toBe(classified.hash);
    expect(reextracted.evidence.classifications).toEqual(classified.classifications);
    expect(reextracted.evidence.htmlFacts).toEqual(classified.htmlFacts);
    expect(reextracted.evidence.htmlFacts?.authority).toBe('EXTRACTED');
    expect(reextracted.evidence.htmlFacts?.extractorVersion).toBe('1.0.0');
    const citation = createWholeEvidenceCitation(classified);
    expect(validateEvidenceCitation(classified, citation).valid).toBe(true);
    expect(classified.relationships).toEqual([]);
    expect(classified.htmlFacts?.sourceContentHash).toBe(classified.hash);
    expect(canonicalDigest(spec)).toBe(before);
  });

  it('accepts text/html evidence without altering the C4B HTML-unsupported projection', async () => {
    const { evidence, bytes } = await htmlEvidence('<h1>Structure</h1>');
    expect(evidence.metadata.mimeType).toBe('text/html');
    const facts = await extractHtmlFactsForEvidence(evidence, bytes);
    expect(facts.status).toBe('EXTRACTED');
    expect(evidence.textFacts).toBeUndefined();
  });

  it('does not infer frameworks, requirements, or authority from literal source', async () => {
    const { evidence, bytes } = await htmlEvidence(
      '<div class="tailwind-react-app"><h1>Must work offline</h1><script src="react.js"></script></div>',
      'literal.html'
    );
    const facts = await extractHtmlFactsForEvidence(evidence, bytes);
    expect(facts.headings[0]?.text).toBe('Must work offline');
    expect(facts.scripts[0]?.src).toBe('react.js');
    expect(facts.authority).toBe('EXTRACTED');
    expect(evidence.relationships).toEqual([]);
    expect(evidence.classifications).toEqual([]);
  });

  it('reports missing and corrupt local sources without changing canonical evidence', async () => {
    const { evidence, bytes } = await htmlEvidence('<h1>Brief</h1>', 'brief.html');
    const extracted = attachHtmlExtraction(
      evidence,
      await extractHtmlFactsForEvidence(evidence, bytes)
    );
    const spec = {
      ...createEmptyProjectSpec({ name: 'Missing HTML', type: 'WEBSITE' }),
      evidence: [extracted],
    };
    const before = canonicalDigest(spec);
    const store = createInMemoryEvidenceSourceStore();
    expect((await restoreLocalEvidenceSources(spec, store)).statuses[evidence.id]).toBe('MISSING');
    expect(canonicalDigest(spec)).toBe(before);
    await store.putEvidenceSource(evidence.hash, bytes, {
      contentType: 'text/html',
      byteSize: bytes.byteLength,
    });
    store.records.get(evidence.hash)!.bytes = asArrayBuffer(utf8('<h1>Tampered</h1>'));
    expect((await restoreLocalEvidenceSources(spec, store)).statuses[evidence.id]).toBe('CORRUPT');
    expect(canonicalDigest(spec)).toBe(before);
  });

  it('returns explicit unsupported storage outcomes without requiring IndexedDB in tests', async () => {
    const store: EvidenceSourceStore = {
      putEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'No local store.' }),
      getEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'No local store.' }),
      hasEvidenceSource: async () => false,
      deleteEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'No local store.' }),
      verifyEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'No local store.' }),
    };
    const { evidence, bytes } = await htmlEvidence('<p>Offline</p>', 'offline.html');
    const extracted = attachHtmlExtraction(
      evidence,
      await extractHtmlFactsForEvidence(evidence, bytes)
    );
    const spec = {
      ...createEmptyProjectSpec({ name: 'Offline', type: 'WEBSITE' }),
      evidence: [extracted],
    };
    const restored = await restoreLocalEvidenceSources(spec, store);
    expect(restored.statuses[evidence.id]).toBe('UNSUPPORTED');
    expect(restored.textSources).toEqual({});
  });
});
