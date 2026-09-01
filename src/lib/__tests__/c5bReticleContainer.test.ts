import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  attachHtmlExtraction,
  attachImageExtraction,
  attachTextExtraction,
  createImageColourCitation,
  createTextEvidenceCitation,
  createEvidence,
  extractHtmlFactsForEvidence,
  extractImageFactsForEvidence,
  extractTextFactsForEvidence,
  hashBytes,
  promoteEvidenceToRequirement,
  promoteExtractedColour,
} from '@evidence';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  stableStringify,
  type EvidenceItem,
  type ProjectSpec,
} from '@project-spec';
import { confirmRequirementStatement } from '@requirements';
import { recommendForProject } from '@technology-rules';
import {
  RETICLE_CONTAINER_MAX_ENTRIES,
  RETICLE_CONTAINER_MAX_SOURCE_BYTES,
  decodeReticleContainer,
  encodeReticleContainer,
  exportReticleContainer,
  importReticleContainer,
  type ReticleContainerDecoding,
} from '@reticle-container';
import { serializePortableBundleManifest } from '@portable-bundle';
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
    view.setUint32(0, data.length);
    output.set(new TextEncoder().encode(type), 4);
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
  mimeType: string
): Promise<EvidenceItem> {
  const hash = await hashBytes(asArrayBuffer(bytes));
  return createEvidence({ type, source, hash, metadata: { mimeType, size: bytes.byteLength } });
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

function createProjectStore(initial: ProjectSpec | null = null) {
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

async function makeFixture(): Promise<{
  spec: ProjectSpec;
  store: ReturnType<typeof createInMemoryEvidenceSourceStore>;
}> {
  const imageBytes = rgbaPng();
  const markdownBytes = utf8('# Product brief\n\n- Visitors can search.\n');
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
  const store = createInMemoryEvidenceSourceStore();
  await storeEvidence(store, image, imageBytes, 'image/png');
  await storeEvidence(store, markdownWithFacts, markdownBytes, 'text/markdown');
  await storeEvidence(store, htmlWithFacts, htmlBytes, 'text/html');

  let spec: ProjectSpec = {
    ...createEmptyProjectSpec({ name: 'Pickles and Sausage', type: 'WEBSITE' }),
    evidence: [image, markdownWithFacts, htmlWithFacts],
  };
  const surface = 'Visitors can search.';
  const normalizedText = '# Product brief\n\n- Visitors can search.\n';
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
  spec = {
    ...promoted.spec,
    requirements: [confirmRequirementStatement(promoted.spec.requirements[0])],
    technologyDecisions: recommendForProject(promoted.spec),
  };
  const imageFact = image.imageFacts?.palette[0];
  expect(imageFact).toBeTruthy();
  const colourPromotion = promoteExtractedColour(spec, {
    target: 'EXTRACTED_COLOUR',
    evidenceId: image.id,
    citation: createImageColourCitation(image, imageFact!),
    significance: 'INSPIRATION_ONLY',
  });
  expect(colourPromotion.error).toBeNull();
  return { spec: colourPromotion.spec, store };
}

interface RawZipEntry {
  name: string;
  bytes?: Uint8Array;
  method?: number;
  externalAttributes?: number;
  declaredSize?: number;
  declaredCrc?: number;
}

function rawStoredZip(entries: RawZipEntry[]): ArrayBuffer {
  const encoder = new TextEncoder();
  const prepared = entries.map((entry) => {
    const bytes = entry.bytes ?? new Uint8Array();
    const crc = entry.declaredCrc ?? crc32(bytes);
    return {
      ...entry,
      bytes,
      nameBytes: encoder.encode(entry.name),
      crc,
      size: entry.declaredSize ?? bytes.length,
    };
  });
  const localOffsets: number[] = [];
  let offset = 0;
  for (const entry of prepared) {
    localOffsets.push(offset);
    offset += 30 + entry.nameBytes.length + entry.bytes.length;
  }
  const centralOffset = offset;
  const centralSize = prepared.reduce((sum, entry) => sum + 46 + entry.nameBytes.length, 0);
  const output = new Uint8Array(centralOffset + centralSize + 22);
  const view = new DataView(output.buffer);
  let cursor = 0;
  for (const entry of prepared) {
    view.setUint32(cursor, 0x04034b50, true);
    view.setUint16(cursor + 4, 10, true);
    view.setUint16(cursor + 6, 0, true);
    view.setUint16(cursor + 8, entry.method ?? 0, true);
    view.setUint16(cursor + 10, 0, true);
    view.setUint16(cursor + 12, 0x0021, true);
    view.setUint32(cursor + 14, entry.crc, true);
    view.setUint32(cursor + 18, entry.size, true);
    view.setUint32(cursor + 22, entry.size, true);
    view.setUint16(cursor + 26, entry.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true);
    output.set(entry.nameBytes, cursor + 30);
    output.set(entry.bytes, cursor + 30 + entry.nameBytes.length);
    cursor += 30 + entry.nameBytes.length + entry.bytes.length;
  }
  cursor = centralOffset;
  for (const [index, entry] of prepared.entries()) {
    view.setUint32(cursor, 0x02014b50, true);
    view.setUint16(cursor + 4, 20, true);
    view.setUint16(cursor + 6, 10, true);
    view.setUint16(cursor + 8, 0, true);
    view.setUint16(cursor + 10, entry.method ?? 0, true);
    view.setUint16(cursor + 12, 0, true);
    view.setUint16(cursor + 14, 0x0021, true);
    view.setUint32(cursor + 16, entry.crc, true);
    view.setUint32(cursor + 20, entry.size, true);
    view.setUint32(cursor + 24, entry.size, true);
    view.setUint16(cursor + 28, entry.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true);
    view.setUint16(cursor + 32, 0, true);
    view.setUint16(cursor + 34, 0, true);
    view.setUint16(cursor + 36, 0, true);
    view.setUint32(cursor + 38, entry.externalAttributes ?? 0, true);
    view.setUint32(cursor + 42, localOffsets[index], true);
    output.set(entry.nameBytes, cursor + 46);
    cursor += 46 + entry.nameBytes.length;
  }
  view.setUint32(cursor, 0x06054b50, true);
  view.setUint16(cursor + 8, entries.length, true);
  view.setUint16(cursor + 10, entries.length, true);
  view.setUint32(cursor + 12, centralSize, true);
  view.setUint32(cursor + 16, centralOffset, true);
  return asArrayBuffer(output);
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function mutateU32(input: ArrayBuffer, offset: number, value: number): ArrayBuffer {
  const bytes = new Uint8Array(input.slice(0));
  new DataView(bytes.buffer).setUint32(offset, value, true);
  return asArrayBuffer(bytes);
}

function expectInvalid(result: ReticleContainerDecoding): void {
  expect(result.status).toBe('INVALID');
  expect(result.logicalBundle).toBeUndefined();
}

describe('C5B deterministic .reticle project container', () => {
  it('encodes and decodes the accepted C5A logical bundle byte-for-byte', async () => {
    const first = await makeFixture();
    const second = await makeFixture();
    const firstEncoded = await exportReticleContainer(first.spec, first.store);
    const secondEncoded = await exportReticleContainer(second.spec, second.store);
    expect(firstEncoded.status).toBe('COMPLETE');
    expect(secondEncoded.status).toBe('COMPLETE');
    expect(firstEncoded.containerBytes).toEqual(secondEncoded.containerBytes);
    expect(firstEncoded.containerSha256).toBe(secondEncoded.containerSha256);
    expect(firstEncoded.containerSha256).toBe(await hashBytes(firstEncoded.containerBytes!));

    const archive = new Uint8Array(firstEncoded.containerBytes!);
    expect(new TextDecoder().decode(archive)).not.toContain('sources/screen.png');
    const decoded = await decodeReticleContainer(firstEncoded.containerBytes!);
    expect(decoded.status).toBe('VALID');
    expect(decoded.containerSha256).toBe(firstEncoded.containerSha256);
    expect(canonicalDigest(decoded.logicalBundle!.projectSpec)).toBe(canonicalDigest(first.spec));
    const reencoded = await encodeReticleContainer(decoded.logicalBundle!);
    expect(reencoded.status).toBe('COMPLETE');
    expect(reencoded.containerBytes).toEqual(firstEncoded.containerBytes);
    expect(reencoded.containerSha256).toBe(firstEncoded.containerSha256);
    expect(
      decoded.logicalBundle?.manifest.sources.map((source) => `sources/${source.contentHash}`)
    ).toEqual(
      decoded.logicalBundle?.manifest.sources
        .map((source) => `sources/${source.contentHash}`)
        .sort()
    );
  });

  it('restores ProjectSpec and source custody through the existing C5A import rules', async () => {
    const fixture = await makeFixture();
    const encoded = await exportReticleContainer(fixture.spec, fixture.store);
    const sourceStore = createInMemoryEvidenceSourceStore();
    const projectStore = createProjectStore();
    const imported = await importReticleContainer(encoded.containerBytes!, {
      sourceStore,
      projectStore,
    });
    expect(imported.status).toBe('IMPORTED');
    expect(imported.containerSha256).toBe(encoded.containerSha256);
    expect(canonicalDigest(imported.projectSpec!)).toBe(canonicalDigest(fixture.spec));
    expect(imported.projectSpec?.requirements[0].authority).toBe('USER_CONFIRMED');
    expect(
      imported.projectSpec?.evidence.find((item) => item.imageFacts)?.imageFacts?.authority
    ).toBe('EXTRACTED');
    expect(projectStore.current?.project.id).toBe(fixture.spec.project.id);
    for (const evidence of fixture.spec.evidence.filter(
      (item) => item.imageFacts || item.textFacts || item.htmlFacts
    )) {
      expect((await sourceStore.getEvidenceSource(evidence.hash)).status).toBe('AVAILABLE');
    }
    expect(
      (await importReticleContainer(encoded.containerBytes!, { sourceStore, projectStore })).status
    ).toBe('ALREADY_PRESENT');
  });

  it('fails closed for malformed structure, unsafe names, non-STORE metadata, and bounds violations', async () => {
    const fixture = await makeFixture();
    const encoded = await exportReticleContainer(fixture.spec, fixture.store);
    const valid = new Uint8Array(encoded.containerBytes!);
    expectInvalid(await decodeReticleContainer(Uint8Array.from([1, 2, 3])));
    expectInvalid(await decodeReticleContainer(valid.slice(0, -1)));
    expectInvalid(
      await decodeReticleContainer(
        rawStoredZip([
          { name: 'manifest.json', bytes: utf8('{}') },
          { name: 'project-spec.json', bytes: utf8('{}') },
          { name: 'manifest.json', bytes: utf8('{}') },
        ])
      )
    );

    const unsafeNames = [
      '../manifest.json',
      '/manifest.json',
      'Manifest.json',
      'sources\\' + '0'.repeat(64),
      'notes.txt',
    ];
    for (const name of unsafeNames) {
      expectInvalid(
        await decodeReticleContainer(
          rawStoredZip([
            { name, bytes: utf8('{}') },
            { name: 'project-spec.json', bytes: utf8('{}') },
          ])
        )
      );
    }

    expectInvalid(
      await decodeReticleContainer(
        rawStoredZip([
          { name: 'manifest.json', bytes: utf8('{}'), method: 8 },
          { name: 'project-spec.json', bytes: utf8('{}') },
        ])
      )
    );
    expectInvalid(
      await decodeReticleContainer(
        rawStoredZip([
          { name: 'manifest.json', bytes: utf8('{}'), externalAttributes: 0xa0000000 },
          { name: 'project-spec.json', bytes: utf8('{}') },
        ])
      )
    );

    const badCrc = valid.slice(0);
    const centralOffset = new DataView(badCrc.buffer).getUint32(badCrc.byteLength - 6, true);
    const localCrcOffset = 14;
    const centralCrcOffset = centralOffset + 16;
    new DataView(badCrc.buffer).setUint32(localCrcOffset, 0, true);
    new DataView(badCrc.buffer).setUint32(centralCrcOffset, 0, true);
    expectInvalid(await decodeReticleContainer(badCrc));

    const oversized = rawStoredZip([
      { name: 'manifest.json', bytes: utf8('{}') },
      { name: 'project-spec.json', bytes: utf8('{}') },
      {
        name: `sources/${'0'.repeat(64)}`,
        bytes: new Uint8Array(),
        declaredSize: RETICLE_CONTAINER_MAX_SOURCE_BYTES + 1,
      },
    ]);
    expectInvalid(await decodeReticleContainer(oversized));
    const tooMany = Array.from({ length: RETICLE_CONTAINER_MAX_ENTRIES + 1 }, (_, index) => ({
      name: `sources/${index.toString(16).padStart(64, '0')}`,
    }));
    expectInvalid(await decodeReticleContainer(rawStoredZip(tooMany)));
  });

  it('rejects canonical path/hash and logical C5A integrity mismatches', async () => {
    const fixture = await makeFixture();
    const encoded = await exportReticleContainer(fixture.spec, fixture.store);
    const decoded = await decodeReticleContainer(encoded.containerBytes!);
    const manifest = decoded.logicalBundle!.manifest;
    const descriptor = manifest.sources[0];
    const actualBytes = decoded.logicalBundle!.sources[0].bytes;
    const wrongPath = rawStoredZip([
      { name: 'manifest.json', bytes: utf8(serializePortableBundleManifest(manifest)) },
      { name: 'project-spec.json', bytes: utf8(stableStringify(fixture.spec)) },
      { name: `sources/${'0'.repeat(64)}`, bytes: new Uint8Array(actualBytes) },
    ]);
    expectInvalid(await decodeReticleContainer(wrongPath));

    const tamperedManifest = mutateU32(
      encoded.containerBytes!,
      new DataView(encoded.containerBytes!).getUint32(
        encoded.containerBytes!.byteLength - 6,
        true
      ) + 16,
      0
    );
    expectInvalid(await decodeReticleContainer(tamperedManifest));
    expect(descriptor.contentHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
