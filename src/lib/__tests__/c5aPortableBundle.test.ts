import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  attachHtmlExtraction,
  attachImageExtraction,
  attachTextExtraction,
  createColourEvidence,
  createImageColourCitation,
  createTextEvidenceCitation,
  createEvidence,
  createWholeEvidenceCitation,
  extractHtmlFactsForEvidence,
  extractImageFactsForEvidence,
  extractTextFactsForEvidence,
  hashBytes,
  promoteEvidenceToRequirement,
  promoteExtractedColour,
  validateEvidenceCitation,
} from '@evidence';
import { compileProject } from '@compiler';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  normalizeProjectSpec,
  stableStringify,
  type EvidenceItem,
  type ProjectSpec,
} from '@project-spec';
import { confirmRequirementStatement } from '@requirements';
import { recommendForProject } from '@technology-rules';
import {
  PORTABLE_BUNDLE_FORMAT_VERSION,
  PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES,
  exportPortableBundle,
  importPortableBundle,
  serializePortableBundleManifest,
  validatePortableBundle,
  type PortableBundleSource,
  type PortableEvidenceSourceStore,
  type PortableProjectSpecStore,
  type ReticlePortableBundle,
} from '@portable-bundle';
import {
  createInMemoryEvidenceSourceStore,
  type EvidenceSourceStore,
} from '@/lib/evidenceSourceStore';

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function rgbaPng(): Uint8Array {
  const crc32 = (bytes: Uint8Array): number => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const output = new Uint8Array(12 + data.length);
    const view = new DataView(output.buffer);
    output.set(new TextEncoder().encode(type), 4);
    view.setUint32(0, data.length);
    output.set(data, 8);
    view.setUint32(8 + data.length, crc32(output.slice(4, 8 + data.length)));
    return output;
  };
  const signature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, 2);
  headerView.setUint32(4, 1);
  header[8] = 8;
  header[9] = 6;
  const scanline = Uint8Array.from([0, 24, 60, 64, 255, 251, 249, 245, 255]);
  const chunks = [
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanline)),
    chunk('IEND', new Uint8Array()),
  ];
  const output = new Uint8Array(chunks.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of chunks) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

async function evidenceFromBytes(
  type: EvidenceItem['type'],
  source: string,
  bytes: Uint8Array,
  mimeType: string,
  entityId?: string
): Promise<EvidenceItem> {
  const hash = await hashBytes(asArrayBuffer(bytes));
  return createEvidence({
    type,
    source,
    hash,
    entityId,
    metadata: { mimeType, size: bytes.byteLength },
  });
}

async function storeEvidence(
  store: EvidenceSourceStore,
  evidence: EvidenceItem,
  bytes: Uint8Array,
  contentType: string
): Promise<void> {
  const result = await store.putEvidenceSource(evidence.hash, bytes, {
    contentType,
    byteSize: bytes.byteLength,
  });
  expect(result.status).toBe('AVAILABLE');
}

function createProjectStore(
  initial: ProjectSpec | null = null
): PortableProjectSpecStore & { current: ProjectSpec | null } {
  const store = {
    current: initial,
    async getProjectSpec() {
      return this.current;
    },
    async putProjectSpec(spec: ProjectSpec) {
      this.current = spec;
    },
  };
  return store;
}

function cloneBundle(bundle: ReticlePortableBundle): ReticlePortableBundle {
  return {
    manifest: JSON.parse(stableStringify(bundle.manifest)),
    projectSpec: JSON.parse(stableStringify(bundle.projectSpec)),
    sources: bundle.sources.map((source) => ({
      ...source,
      evidenceIds: [...source.evidenceIds],
      bytes: source.bytes.slice(0),
    })),
  };
}

async function makeFixture(): Promise<{
  spec: ProjectSpec;
  store: ReturnType<typeof createInMemoryEvidenceSourceStore>;
  imageBytes: Uint8Array;
  markdownBytes: Uint8Array;
  htmlBytes: Uint8Array;
}> {
  const imageBytes = rgbaPng();
  const markdownBytes = utf8('# Product brief\n\n- Visitors can search.\n- Blue is preferred.\n');
  const htmlBytes = utf8(
    '<!doctype html><html lang="en"><head><title>Prototype</title></head><body><h1>Prototype</h1><button>Search</button></body></html>'
  );
  const imageEvidence = await evidenceFromBytes('IMAGE', 'screen.png', imageBytes, 'image/png');
  const image = attachImageExtraction(
    imageEvidence,
    await extractImageFactsForEvidence(imageEvidence, imageBytes)
  );
  const markdown = await evidenceFromBytes('DOCUMENT', 'brief.md', markdownBytes, 'text/markdown');
  const markdownWithFacts = attachTextExtraction(
    markdown,
    await extractTextFactsForEvidence(markdown, markdownBytes, 'MARKDOWN')
  );
  const html = await evidenceFromBytes('DOCUMENT', 'prototype.html', htmlBytes, 'text/html');
  const htmlWithFacts = attachHtmlExtraction(
    html,
    await extractHtmlFactsForEvidence(html, htmlBytes)
  );
  const userColour = createColourEvidence(['#17324D'], {
    labels: ['Dark blue'],
    source: 'DESCRIPTIVE',
    vocabularyVersion: '1.0.0',
  });
  const store = createInMemoryEvidenceSourceStore();
  await storeEvidence(store, image, imageBytes, 'image/png');
  await storeEvidence(store, markdownWithFacts, markdownBytes, 'text/markdown');
  await storeEvidence(store, htmlWithFacts, htmlBytes, 'text/html');

  let spec: ProjectSpec = {
    ...createEmptyProjectSpec({ name: 'Pickles and Sausage', type: 'WEBSITE' }),
    evidence: [image, markdownWithFacts, htmlWithFacts, userColour],
  };
  const surface = 'Visitors can search.';
  const normalizedText = '# Product brief\n\n- Visitors can search.\n- Blue is preferred.\n';
  const startOffset = normalizedText.indexOf(surface);
  const citation = createTextEvidenceCitation(
    markdownWithFacts,
    {
      startOffset,
      endOffset: startOffset + surface.length,
      startLine: 3,
      endLine: 3,
      surfaceText: surface,
    },
    normalizedText
  );
  const promoted = promoteEvidenceToRequirement(spec, {
    target: 'REQUIREMENT_CANDIDATE',
    evidenceId: markdownWithFacts.id,
    citation,
    category: 'FUNCTIONAL',
    priority: 'MUST',
    wording: 'EXACT',
  });
  expect(promoted.error).toBeNull();
  spec = promoted.spec;
  const imageFact = image.imageFacts?.palette[0];
  expect(imageFact).toBeTruthy();
  const colourPromotion = promoteExtractedColour(spec, {
    target: 'EXTRACTED_COLOUR',
    evidenceId: image.id,
    citation: createImageColourCitation(image, imageFact!),
    significance: 'INSPIRATION_ONLY',
  });
  expect(colourPromotion.error).toBeNull();
  spec = colourPromotion.spec;
  spec = {
    ...spec,
    requirements: [confirmRequirementStatement(spec.requirements[0])],
    technologyDecisions: recommendForProject(spec),
  };
  return { spec, store, imageBytes, markdownBytes, htmlBytes };
}

describe('C5A portable project bundle core', () => {
  it('round-trips the complete C4 evidence foundation into a blank environment', async () => {
    const fixture = await makeFixture();
    const exported = await exportPortableBundle(fixture.spec, fixture.store);
    expect(exported.status).toBe('COMPLETE');
    expect(exported.bundle).toBeDefined();
    const bundle = exported.bundle!;
    expect(bundle.manifest.bundleFormatVersion).toBe(PORTABLE_BUNDLE_FORMAT_VERSION);
    expect(bundle.manifest.canonicalDigest).toBe(canonicalDigest(fixture.spec));
    expect(bundle.manifest.sources).toHaveLength(3);
    expect(bundle.sources.every((source) => source.bytes.byteLength === source.byteSize)).toBe(
      true
    );
    expect(stableStringify(bundle.projectSpec)).not.toContain('ArrayBuffer');
    expect(serializePortableBundleManifest(bundle.manifest)).toBe(
      serializePortableBundleManifest({
        ...bundle.manifest,
        sources: [...bundle.manifest.sources].reverse(),
      })
    );

    const restoredStore = createInMemoryEvidenceSourceStore();
    const projectStore = createProjectStore();
    const imported = await importPortableBundle(bundle, {
      sourceStore: restoredStore,
      projectStore,
    });
    expect(imported.status).toBe('IMPORTED');
    expect(imported.projectSpec).toBeDefined();
    expect(canonicalDigest(imported.projectSpec!)).toBe(canonicalDigest(fixture.spec));
    expect(imported.projectSpec?.project.id).toBe(fixture.spec.project.id);
    expect(imported.projectSpec?.evidence.map((item) => item.id)).toEqual(
      fixture.spec.evidence.map((item) => item.id).sort()
    );
    expect(imported.projectSpec?.requirements.map((item) => item.id)).toEqual(
      fixture.spec.requirements.map((item) => item.id).sort()
    );
    expect(imported.projectSpec?.requirements[0].authority).toBe('USER_CONFIRMED');
    expect(imported.projectSpec?.evidence.find((item) => item.htmlFacts)?.htmlFacts).toEqual(
      fixture.spec.evidence.find((item) => item.htmlFacts)?.htmlFacts
    );
    const importedMarkdown = imported.projectSpec?.evidence.find((item) => item.textFacts);
    const importedHtml = imported.projectSpec?.evidence.find((item) => item.htmlFacts);
    const importedCitation = imported.projectSpec?.requirements[0].sourceCitations?.[0];
    expect(importedMarkdown && importedCitation).toBeTruthy();
    expect(
      validateEvidenceCitation(
        importedMarkdown!,
        importedCitation!,
        '# Product brief\n\n- Visitors can search.\n- Blue is preferred.\n'
      ).valid
    ).toBe(true);
    expect(
      validateEvidenceCitation(importedHtml!, createWholeEvidenceCitation(importedHtml!)).valid
    ).toBe(true);
    expect(imported.projectSpec?.technologyDecisions).toEqual(
      normalizeProjectSpec(fixture.spec).technologyDecisions
    );
    expect(
      imported.projectSpec?.evidence.find((item) => item.imageFacts)?.imageFacts?.authority
    ).toBe('EXTRACTED');
    expect(compileProject(imported.projectSpec!).files).toEqual(compileProject(fixture.spec).files);
    for (const source of bundle.sources) {
      const restored = await restoredStore.getEvidenceSource(source.contentHash);
      expect(restored.status).toBe('AVAILABLE');
      expect(restored.source?.bytes).toEqual(source.bytes);
    }
    expect(
      (await importPortableBundle(bundle, { sourceStore: restoredStore, projectStore })).status
    ).toBe('ALREADY_PRESENT');
  });

  it('deduplicates identical source bytes while retaining distinct evidence relationships', async () => {
    const bytes = utf8('same source bytes');
    const first = await evidenceFromBytes(
      'DOCUMENT',
      'first.md',
      bytes,
      'text/markdown',
      'evidence-first'
    );
    const second = await evidenceFromBytes(
      'DOCUMENT',
      'renamed.md',
      bytes,
      'text/markdown',
      'evidence-second'
    );
    const firstFacts = attachTextExtraction(
      first,
      await extractTextFactsForEvidence(first, bytes, 'TEXT')
    );
    const secondFacts = attachTextExtraction(
      second,
      await extractTextFactsForEvidence(second, bytes, 'TEXT')
    );
    const spec = {
      ...createEmptyProjectSpec({ name: 'Dedup', type: 'WEBSITE' }),
      evidence: [firstFacts, secondFacts],
    };
    const store = createInMemoryEvidenceSourceStore();
    await storeEvidence(store, firstFacts, bytes, 'text/plain');
    const result = await exportPortableBundle(spec, store);
    expect(result.status).toBe('COMPLETE');
    expect(result.bundle?.manifest.sources).toHaveLength(1);
    expect(result.bundle?.manifest.sources[0].evidenceIds).toEqual([
      'evidence-first',
      'evidence-second',
    ]);
  });

  it('does not export an apparently complete bundle when required local sources are unavailable', async () => {
    const fixture = await makeFixture();
    const missingHash = fixture.spec.evidence.find((item) => item.textFacts)!.hash;
    await fixture.store.deleteEvidenceSource(missingHash);
    const missing = await exportPortableBundle(fixture.spec, fixture.store);
    expect(missing.status).toBe('INCOMPLETE');
    expect(missing.issues?.map((issue) => issue.contentHash)).toContain(missingHash);

    const corruptHash = fixture.spec.evidence.find((item) => item.htmlFacts)!.hash;
    const corruptRecord = fixture.store.records.get(corruptHash)!;
    corruptRecord.bytes = corruptRecord.bytes.slice(0);
    new Uint8Array(corruptRecord.bytes)[0] ^= 1;
    const corrupt = await exportPortableBundle(fixture.spec, fixture.store);
    expect(corrupt.status).toBe('INCOMPLETE');
    expect(corrupt.issues?.find((issue) => issue.contentHash === corruptHash)?.status).toBe(
      'CORRUPT'
    );
  });

  it('requires complete verified source closure and rejects tampering before import', async () => {
    const fixture = await makeFixture();
    const exported = (await exportPortableBundle(fixture.spec, fixture.store)).bundle!;
    const cases: Array<[string, (bundle: ReticlePortableBundle) => void]> = [
      [
        'digest',
        (bundle) => {
          bundle.manifest.canonicalDigest = '0'.repeat(64);
        },
      ],
      [
        'project spec',
        (bundle) => {
          bundle.projectSpec.project.summary = 'tampered';
        },
      ],
      [
        'source bytes',
        (bundle) => {
          new Uint8Array(bundle.sources[0].bytes)[0] ^= 1;
        },
      ],
      [
        'source hash descriptor',
        (bundle) => {
          bundle.manifest.sources[0].contentHash = '0'.repeat(64);
        },
      ],
      [
        'missing source',
        (bundle) => {
          bundle.sources.pop();
        },
      ],
      [
        'unsupported version',
        (bundle) => {
          bundle.manifest.bundleFormatVersion = '2.0.0';
        },
      ],
      [
        'duplicate descriptor',
        (bundle) => {
          bundle.manifest.sources.push({
            ...bundle.manifest.sources[0],
            evidenceIds: [...bundle.manifest.sources[0].evidenceIds],
          });
          bundle.sources.push({
            ...bundle.sources[0],
            evidenceIds: [...bundle.sources[0].evidenceIds],
            bytes: bundle.sources[0].bytes.slice(0),
          });
        },
      ],
      [
        'oversized source count',
        (bundle) => {
          bundle.manifest.sources = Array.from(
            { length: PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES + 1 },
            (_, index) => ({
              ...bundle.manifest.sources[0],
              evidenceIds: [`fake-${index}`],
            })
          );
        },
      ],
    ];
    for (const [name, mutate] of cases) {
      const tampered = cloneBundle(exported);
      mutate(tampered);
      const validation = await validatePortableBundle(tampered);
      expect(validation.valid, name).toBe(false);
      const store = createInMemoryEvidenceSourceStore();
      const projectStore = createProjectStore();
      const imported = await importPortableBundle(tampered, { sourceStore: store, projectStore });
      expect(imported.status, name).toBe('INVALID');
      expect(projectStore.current, name).toBeNull();
      expect(store.records.size, name).toBe(0);
    }
  });

  it('does not overwrite project collisions and preserves source provenance', async () => {
    const fixture = await makeFixture();
    const exported = (await exportPortableBundle(fixture.spec, fixture.store)).bundle!;
    const different = {
      ...fixture.spec,
      project: { ...fixture.spec.project, summary: 'different canonical project' },
    };
    const projectStore = createProjectStore(different);
    const store = createInMemoryEvidenceSourceStore();
    const result = await importPortableBundle(exported, { sourceStore: store, projectStore });
    expect(result.status).toBe('CONFLICT');
    expect(result.collision).toBe('SAME_PROJECT_DIFFERENT_DIGEST');
    expect(store.records.size).toBe(0);
    expect(projectStore.current).toBe(different);

    const differentProject = {
      ...fixture.spec,
      project: { ...fixture.spec.project, id: 'project-other' },
    };
    const differentProjectResult = await importPortableBundle(exported, {
      sourceStore: createInMemoryEvidenceSourceStore(),
      projectStore: createProjectStore(differentProject),
    });
    expect(differentProjectResult.status).toBe('CONFLICT');
    expect(differentProjectResult.collision).toBe('DIFFERENT_PROJECT');

    const importedStore = createInMemoryEvidenceSourceStore();
    const importedProjectStore = createProjectStore();
    const successful = await importPortableBundle(exported, {
      sourceStore: importedStore,
      projectStore: importedProjectStore,
    });
    expect(successful.projectSpec?.requirements[0].sourceCitations?.[0].evidenceId).toBe(
      fixture.spec.requirements[0].sourceCitations?.[0].evidenceId
    );
    expect(successful.projectSpec?.requirements[0].sourceCitations?.[0].sourceContentHash).toBe(
      fixture.spec.requirements[0].sourceCitations?.[0].sourceContentHash
    );
  });

  it('rolls back newly installed sources when source or ProjectSpec storage fails', async () => {
    const fixture = await makeFixture();
    const exported = (await exportPortableBundle(fixture.spec, fixture.store)).bundle!;
    const base = createInMemoryEvidenceSourceStore();
    let puts = 0;
    const failingSourceStore: PortableEvidenceSourceStore = {
      getEvidenceSource: base.getEvidenceSource,
      deleteEvidenceSource: base.deleteEvidenceSource,
      async putEvidenceSource(...args) {
        puts += 1;
        if (puts === 2) throw new Error('quota');
        return base.putEvidenceSource(...args);
      },
    };
    const failedSourceImport = await importPortableBundle(exported, {
      sourceStore: failingSourceStore,
      projectStore: createProjectStore(),
    });
    expect(failedSourceImport.status).toBe('STORAGE_ERROR');
    expect(base.records.size).toBe(0);

    const projectStore = createProjectStore();
    projectStore.putProjectSpec = async () => {
      throw new Error('project storage unavailable');
    };
    const failedProjectImport = await importPortableBundle(exported, {
      sourceStore: createInMemoryEvidenceSourceStore(),
      projectStore,
    });
    expect(failedProjectImport.status).toBe('STORAGE_ERROR');
    expect(projectStore.current).toBeNull();
  });

  it('keeps local availability and imported evidence inert with respect to authority and network', async () => {
    const fixture = await makeFixture();
    const before = canonicalDigest(fixture.spec);
    const originalFetch = globalThis.fetch;
    let fetches = 0;
    globalThis.fetch = (async () => {
      fetches += 1;
      throw new Error('network access is forbidden');
    }) as typeof fetch;
    try {
      const exported = await exportPortableBundle(fixture.spec, fixture.store);
      const restoredStore = createInMemoryEvidenceSourceStore();
      const projectStore = createProjectStore();
      const imported = await importPortableBundle(exported.bundle, {
        sourceStore: restoredStore,
        projectStore,
      });
      expect(imported.status).toBe('IMPORTED');
      expect(fetches).toBe(0);
      expect(canonicalDigest(imported.projectSpec!)).toBe(before);
      expect(
        imported.projectSpec?.evidence.find((item) => item.textFacts)?.textFacts?.authority
      ).toBe('EXTRACTED');
      expect(
        imported.projectSpec?.evidence.find((item) => item.htmlFacts)?.htmlFacts?.authority
      ).toBe('EXTRACTED');
      expect(imported.projectSpec?.requirements[0].authority).toBe('USER_CONFIRMED');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
