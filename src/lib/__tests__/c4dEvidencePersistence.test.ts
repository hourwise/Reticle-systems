import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import {
  attachImageExtraction,
  attachTextExtraction,
  classifyEvidence,
  createEvidence,
  createTextEvidenceCitation,
  extractTextFactsForEvidence,
  extractImageFactsForEvidence,
  hashBytes,
  validateEvidenceCitation,
} from '@evidence';
import { canonicalDigest, createEmptyProjectSpec, type EvidenceItem } from '@project-spec';
import {
  EVIDENCE_SOURCE_MAX_BYTES,
  createIndexedDbEvidenceSourceStore,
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

async function textEvidence(value = '# Brief\n\n- Visitors can search.'): Promise<{
  evidence: EvidenceItem;
  bytes: Uint8Array;
  normalizedText: string;
}> {
  const bytes = new TextEncoder().encode(value);
  const hash = await hashBytes(asArrayBuffer(bytes));
  const evidence = createEvidence({
    type: 'DOCUMENT',
    source: 'brief.md',
    hash,
    metadata: { mimeType: 'text/markdown', size: bytes.byteLength },
  });
  const facts = await extractTextFactsForEvidence(evidence, bytes, 'MARKDOWN');
  return {
    evidence: attachTextExtraction(evidence, facts),
    bytes,
    normalizedText: value.replace(/\r\n?/g, '\n'),
  };
}

function rgbaPng(width: number, height: number, pixels: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  const signature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const crc32 = (bytes: Uint8Array): number => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const typeBytes = new TextEncoder().encode(type);
    const output = new Uint8Array(12 + typeBytes.length + data.length);
    const view = new DataView(output.buffer);
    view.setUint32(0, data.length);
    output.set(typeBytes, 4);
    output.set(data, 8);
    view.setUint32(8 + data.length, crc32(output.slice(4, 8 + data.length)));
    return output;
  };
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header[8] = 8;
  header[9] = 6;
  const scanlines = new Uint8Array(height * (1 + width * 4));
  for (let row = 0; row < height; row += 1) {
    scanlines[row * (1 + width * 4)] = 0;
    scanlines.set(pixels.slice(row * width * 4, (row + 1) * width * 4), row * (1 + width * 4) + 1);
  }
  chunks.push(
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines)),
    chunk('IEND', new Uint8Array())
  );
  const output = new Uint8Array(chunks.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of chunks) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

async function imageEvidence(): Promise<{ evidence: EvidenceItem; bytes: Uint8Array }> {
  const bytes = rgbaPng(2, 1, Uint8Array.from([255, 0, 0, 255, 0, 0, 255, 255]));
  const hash = await hashBytes(asArrayBuffer(bytes));
  const evidence = createEvidence({
    type: 'IMAGE',
    source: 'reference.png',
    hash,
    metadata: { mimeType: 'image/png', size: bytes.byteLength },
  });
  const facts = await extractImageFactsForEvidence(evidence, bytes);
  return { evidence: attachImageExtraction(evidence, facts), bytes };
}

describe('C4D local evidence source persistence', () => {
  it('stores verified bytes by content hash and rejects mismatches and tampering', async () => {
    const store = createInMemoryEvidenceSourceStore();
    const bytes = new TextEncoder().encode('same bytes');
    const hash = await hashBytes(asArrayBuffer(bytes));
    const otherBytes = new TextEncoder().encode('different bytes');
    const otherHash = await hashBytes(asArrayBuffer(otherBytes));
    expect(otherHash).not.toBe(hash);

    expect(
      (
        await store.putEvidenceSource(hash, bytes, {
          contentType: 'text/plain',
          byteSize: bytes.byteLength,
        })
      ).status
    ).toBe('AVAILABLE');
    expect(await store.hasEvidenceSource(hash)).toBe(true);
    expect(Array.from(new Uint8Array((await store.getEvidenceSource(hash)).source!.bytes))).toEqual(
      Array.from(bytes)
    );

    expect(
      (
        await store.putEvidenceSource(hash, otherBytes, {
          contentType: 'text/plain',
          byteSize: otherBytes.byteLength,
        })
      ).status
    ).toBe('CORRUPT');
    expect(Array.from(new Uint8Array((await store.getEvidenceSource(hash)).source!.bytes))).toEqual(
      Array.from(bytes)
    );

    store.records.get(hash)!.bytes = asArrayBuffer(otherBytes);
    expect((await store.verifyEvidenceSource(hash)).status).toBe('CORRUPT');
    expect(await store.hasEvidenceSource(hash)).toBe(false);
  });

  it('handles missing, delete, quota bounds, and unavailable browser storage explicitly', async () => {
    const store = createInMemoryEvidenceSourceStore();
    const missingHash = 'a'.repeat(64);
    expect((await store.getEvidenceSource(missingHash)).status).toBe('MISSING');
    expect((await store.deleteEvidenceSource(missingHash)).status).toBe('MISSING');

    const oversized = new Uint8Array(EVIDENCE_SOURCE_MAX_BYTES + 1);
    expect(
      (
        await store.putEvidenceSource(missingHash, oversized, {
          contentType: 'application/octet-stream',
          byteSize: oversized.byteLength,
        })
      ).status
    ).toBe('UNSUPPORTED');

    const unavailable = createIndexedDbEvidenceSourceStore(undefined);
    expect((await unavailable.getEvidenceSource(missingHash)).status).toBe('UNSUPPORTED');
    expect(await unavailable.hasEvidenceSource(missingHash)).toBe(false);

    const failingStore: EvidenceSourceStore = {
      putEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'Quota exceeded.' }),
      getEvidenceSource: async () => {
        throw new Error('Read failed.');
      },
      hasEvidenceSource: async () => false,
      deleteEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'Delete failed.' }),
      verifyEvidenceSource: async () => ({ status: 'UNSUPPORTED', error: 'Verify failed.' }),
    };
    const { evidence } = await textEvidence();
    const restored = await restoreLocalEvidenceSources(
      { ...createEmptyProjectSpec({ name: 'Unavailable', type: 'WEBSITE' }), evidence: [evidence] },
      failingStore
    );
    expect(restored.statuses[evidence.id]).toBe('UNSUPPORTED');
    expect(restored.textSources).toEqual({});
  });

  it('restores normalized text and validates existing citations after a simulated restart', async () => {
    const { evidence, bytes, normalizedText } = await textEvidence(
      '# Brief\r\n\r\n- Visitors can search.'
    );
    const store = createInMemoryEvidenceSourceStore();
    expect(
      (
        await store.putEvidenceSource(evidence.hash, bytes, {
          contentType: 'text/markdown',
          byteSize: bytes.byteLength,
        })
      ).status
    ).toBe('AVAILABLE');
    const surface = 'Visitors can search.';
    const startOffset = normalizedText.indexOf(surface);
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset,
        endOffset: startOffset + surface.length,
        startLine: 3,
        endLine: 3,
        surfaceText: surface,
      },
      normalizedText
    );
    const spec = {
      ...createEmptyProjectSpec({ name: 'Persistence', type: 'WEBSITE' }),
      evidence: [evidence],
    };
    const restored = await restoreLocalEvidenceSources(spec, store);

    expect(restored.statuses[evidence.id]).toBe('AVAILABLE');
    expect(restored.textSources[evidence.id]).toBe('# Brief\n\n- Visitors can search.');
    expect(
      validateEvidenceCitation(evidence, citation, restored.textSources[evidence.id]).valid
    ).toBe(true);
  });

  it('re-extracts text and image projections without changing evidence identity or classification', async () => {
    const { evidence, bytes } = await textEvidence();
    const classified = classifyEvidence(evidence, 'LIKE', ['OTHER']);
    const store = createInMemoryEvidenceSourceStore();
    await store.putEvidenceSource(classified.hash, bytes, {
      contentType: 'text/markdown',
      byteSize: bytes.byteLength,
    });

    const result = await reextractLocalEvidence(classified, store);
    expect(result.status).toBe('AVAILABLE');
    expect(result.evidence.id).toBe(classified.id);
    expect(result.evidence.hash).toBe(classified.hash);
    expect(result.evidence.classifications).toEqual(classified.classifications);
    expect(result.evidence.textFacts).toEqual(classified.textFacts);

    const image = await imageEvidence();
    const classifiedImage = classifyEvidence(image.evidence, 'LIKE', ['COLOUR']);
    await store.putEvidenceSource(classifiedImage.hash, image.bytes, {
      contentType: 'image/png',
      byteSize: image.bytes.byteLength,
    });
    const imageResult = await reextractLocalEvidence(classifiedImage, store);
    expect(imageResult.status).toBe('AVAILABLE');
    expect(imageResult.evidence.id).toBe(classifiedImage.id);
    expect(imageResult.evidence.hash).toBe(classifiedImage.hash);
    expect(imageResult.evidence.classifications).toEqual(classifiedImage.classifications);
    expect(imageResult.evidence.imageFacts).toEqual(classifiedImage.imageFacts);
  });

  it('reports corrupt or missing sources without changing canonical ProjectSpec state', async () => {
    const { evidence, bytes } = await textEvidence();
    const spec = {
      ...createEmptyProjectSpec({ name: 'Digest', type: 'WEBSITE' }),
      evidence: [evidence],
    };
    const before = canonicalDigest(spec);
    const store = createInMemoryEvidenceSourceStore();
    await store.putEvidenceSource(evidence.hash, bytes, {
      contentType: 'text/markdown',
      byteSize: bytes.byteLength,
    });
    const afterStore = canonicalDigest(spec);
    expect(afterStore).toBe(before);

    store.records.get(evidence.hash)!.bytes = asArrayBuffer(new TextEncoder().encode('tampered'));
    const restored = await restoreLocalEvidenceSources(spec, store);
    expect(restored.statuses[evidence.id]).toBe('CORRUPT');
    expect(canonicalDigest(spec)).toBe(before);

    const removed = await store.deleteEvidenceSource(evidence.hash);
    expect(removed.status).toBe('MISSING');
    expect((await restoreLocalEvidenceSources(spec, store)).statuses[evidence.id]).toBe('MISSING');
    expect(canonicalDigest(spec)).toBe(before);
  });

  it('keeps source identity independent from filenames and rejects wrong re-import bytes', async () => {
    const { evidence, bytes } = await textEvidence();
    const renamed = createEvidence({
      type: 'DOCUMENT',
      source: 'renamed.md',
      hash: evidence.hash,
      metadata: { mimeType: 'text/markdown', size: bytes.byteLength },
    });
    expect(renamed.id).toBe(evidence.id);

    const store = createInMemoryEvidenceSourceStore();
    const wrong = new TextEncoder().encode('wrong source');
    expect(
      (
        await store.putEvidenceSource(evidence.hash, wrong, {
          contentType: 'text/markdown',
          byteSize: wrong.byteLength,
        })
      ).status
    ).toBe('CORRUPT');
    expect((await store.getEvidenceSource(evidence.hash)).status).toBe('MISSING');

    expect(
      (
        await store.putEvidenceSource(evidence.hash, bytes, {
          contentType: 'text/markdown',
          byteSize: bytes.byteLength,
        })
      ).status
    ).toBe('AVAILABLE');
    expect((await store.getEvidenceSource(renamed.hash)).status).toBe('AVAILABLE');
  });
});
