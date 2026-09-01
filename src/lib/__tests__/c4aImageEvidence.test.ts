import { deflateSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  attachImageExtraction,
  classifyEvidence,
  createEvidence,
  extractImageFacts,
  extractImageFactsForEvidence,
  hashBytes,
  imageExtractionFailureMessage,
  IMAGE_EXTRACTION_MAX_PALETTE_SIZE,
  IMAGE_EXTRACTION_MAX_SAMPLED_PIXELS,
  IMAGE_EXTRACTION_VERSION,
} from '@evidence';
import { createEmptyProjectSpec, parseProjectSpec, stableStringify } from '@project-spec';

type Rgba = readonly [number, number, number, number];

const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const output = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

function uint32(value: number): Uint8Array {
  return Uint8Array.from([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function crc32(type: string, data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const value of concatBytes(
    Uint8Array.from(type, (character) => character.charCodeAt(0)),
    data
  )) {
    crc ^= value;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Uint8Array.from(type, (character) => character.charCodeAt(0));
  return concatBytes(uint32(data.length), typeBytes, data, uint32(crc32(type, data)));
}

/** Small, auditable PNG fixtures generated in memory for deterministic tests. */
function rgbaPng(width: number, height: number, pixels: Rgba[]): Uint8Array {
  if (pixels.length !== width * height) throw new Error('Fixture dimensions do not match pixels.');
  const rows = new Uint8Array(height * (width * 4 + 1));
  let offset = 0;
  for (let row = 0; row < height; row += 1) {
    rows[offset] = 0;
    offset += 1;
    for (let column = 0; column < width; column += 1) {
      rows.set(pixels[row * width + column], offset);
      offset += 4;
    }
  }
  const header = concatBytes(uint32(width), uint32(height), Uint8Array.from([8, 6, 0, 0, 0]));
  return concatBytes(
    PNG_SIGNATURE,
    pngChunk('IHDR', header),
    pngChunk('IDAT', new Uint8Array(deflateSync(rows))),
    pngChunk('IEND', new Uint8Array())
  );
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function context() {
  return { evidenceId: 'evidence-image-fixture', sourceContentHash: 'a'.repeat(64) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('C4A deterministic image evidence', () => {
  it('extracts stable dimensions, ratio, byte size, format, and versioned palette facts', async () => {
    const bytes = rgbaPng(
      192,
      108,
      Array.from({ length: 192 * 108 }, () => [24, 60, 64, 255])
    );
    const first = await extractImageFacts(bytes, context());
    const second = await extractImageFacts(bytes, context());

    expect(first).toEqual(second);
    expect(first).toMatchObject({
      evidenceId: 'evidence-image-fixture',
      authority: 'EXTRACTED',
      extractorVersion: IMAGE_EXTRACTION_VERSION,
      sourceContentHash: 'a'.repeat(64),
      format: 'PNG',
      byteSize: bytes.byteLength,
      width: 192,
      height: 108,
      aspectRatio: { numerator: 16, denominator: 9 },
      palette: ['#183C40'],
      status: 'EXTRACTED',
    });
    expect(stableStringify(first)).toBe(stableStringify(second));
    expect(Object.keys(first)).not.toEqual(
      expect.arrayContaining(['timestamp', 'sessionId', 'path'])
    );
  });

  it('keeps identical content identity across filenames and separates different bytes', async () => {
    const firstBytes = rgbaPng(1, 1, [[24, 60, 64, 255]]);
    const secondBytes = rgbaPng(1, 1, [[25, 60, 64, 255]]);
    const firstHash = await hashBytes(asArrayBuffer(firstBytes));
    const secondHash = await hashBytes(asArrayBuffer(secondBytes));
    const firstEvidence = createEvidence({ type: 'IMAGE', source: 'first.png', hash: firstHash });
    const sameContentEvidence = createEvidence({
      type: 'IMAGE',
      source: 'renamed.png',
      hash: firstHash,
    });
    const differentContentEvidence = createEvidence({
      type: 'IMAGE',
      source: 'different.png',
      hash: secondHash,
    });
    const firstFacts = await extractImageFactsForEvidence(firstEvidence, firstBytes);
    const sameContentFacts = await extractImageFactsForEvidence(sameContentEvidence, firstBytes);

    expect(firstEvidence.id).toBe(sameContentEvidence.id);
    expect(firstEvidence.id).not.toBe(differentContentEvidence.id);
    expect({ ...firstFacts, evidenceId: 'same' }).toEqual({
      ...sameContentFacts,
      evidenceId: 'same',
    });
  });

  it('uses a fixed palette bound and deterministic ordering for exact colours and gradients', async () => {
    const exact = rgbaPng(4, 1, [
      [24, 60, 64, 255],
      [251, 249, 245, 255],
      [24, 60, 64, 255],
      [251, 249, 245, 255],
    ]);
    const gradient = rgbaPng(
      128,
      1,
      Array.from({ length: 128 }, (_, index) => [index * 2, 255 - index * 2, index, 255])
    );
    const exactFacts = await extractImageFacts(exact, context());
    const gradientFacts = await extractImageFacts(gradient, context());

    expect(exactFacts.palette).toEqual(['#183C40', '#FBF9F5']);
    expect(gradientFacts.palette.length).toBeLessThanOrEqual(IMAGE_EXTRACTION_MAX_PALETTE_SIZE);
    expect(gradientFacts.status).toBe('EXTRACTED');
    expect(IMAGE_EXTRACTION_MAX_SAMPLED_PIXELS).toBeGreaterThan(0);
  });

  it('ignores fully transparent RGB payloads and composites semi-transparent pixels over white', async () => {
    const bytes = rgbaPng(3, 1, [
      [255, 0, 0, 0],
      [0, 0, 255, 128],
      [0, 255, 0, 255],
    ]);
    const facts = await extractImageFacts(bytes, context());

    expect(facts.palette).toContain('#7F7FFF');
    expect(facts.palette).toContain('#00FF00');
    expect(facts.palette).not.toContain('#FF0000');
  });

  it('returns stable visible failure results for malformed, unsupported, and empty input', async () => {
    const malformed = await extractImageFacts(PNG_SIGNATURE, context());
    const jpeg = await extractImageFacts(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]), context());
    const webp = await extractImageFacts(
      Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
      context()
    );
    const empty = await extractImageFacts(new Uint8Array(), context());

    expect(malformed).toMatchObject({
      format: 'PNG',
      status: 'FAILED',
      byteSize: PNG_SIGNATURE.length,
    });
    expect(malformed.error).toBeTruthy();
    expect(imageExtractionFailureMessage(undefined)).toBeNull();
    expect(imageExtractionFailureMessage({ status: 'EXTRACTED' })).toBeNull();
    expect(imageExtractionFailureMessage(malformed)).toBe(malformed.error);
    expect(jpeg).toMatchObject({ format: 'JPEG', status: 'UNSUPPORTED' });
    expect(webp).toMatchObject({ format: 'WEBP', status: 'UNSUPPORTED' });
    expect(empty).toMatchObject({ format: 'UNKNOWN', status: 'FAILED', byteSize: 0 });
  });

  it('records bounded sampling warnings for larger images', async () => {
    const bytes = rgbaPng(
      65,
      65,
      Array.from({ length: 65 * 65 }, (_, index) => [
        index % 256,
        (index * 3) % 256,
        (index * 7) % 256,
        255,
      ])
    );
    const facts = await extractImageFacts(bytes, context());

    expect(facts.palette.length).toBeLessThanOrEqual(IMAGE_EXTRACTION_MAX_PALETTE_SIZE);
    expect(facts.warnings).toContain('Palette sampled from 4096 of 4225 pixels.');
  });

  it('keeps extracted facts separate from human classification and ProjectSpec requirements', async () => {
    const bytes = rgbaPng(1, 1, [[24, 60, 64, 255]]);
    const hash = await hashBytes(asArrayBuffer(bytes));
    const evidence = createEvidence({ type: 'IMAGE', source: 'reference.png', hash });
    const facts = await extractImageFactsForEvidence(evidence, bytes);
    const withFacts = attachImageExtraction(evidence, facts);
    const classified = classifyEvidence(withFacts, 'REFERENCE', ['IMAGERY']);
    const spec = {
      ...createEmptyProjectSpec({ name: 'Image facts', type: 'WEBSITE' }),
      evidence: [classified],
    };
    const parsed = parseProjectSpec(stableStringify(spec));

    expect(classified.id).toBe(evidence.id);
    expect(classified.hash).toBe(evidence.hash);
    expect(classified.imageFacts).toEqual(facts);
    expect(classified.classifications[0]).toMatchObject({
      classification: 'REFERENCE',
      authority: 'USER_CONFIRMED',
    });
    expect(spec.requirements).toEqual([]);
    expect(parsed.error).toBeNull();
    expect(parsed.spec?.evidence[0].imageFacts).toEqual(facts);
  });

  it('does not use a network service', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await extractImageFacts(rgbaPng(1, 1, [[24, 60, 64, 255]]), context());
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
