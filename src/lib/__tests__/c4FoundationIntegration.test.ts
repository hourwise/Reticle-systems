import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  attachHtmlExtraction,
  attachImageExtraction,
  attachTextExtraction,
  classifyEvidence,
  createColourEvidence,
  createImageColourCitation,
  createTextEvidenceCitation,
  createWholeEvidenceCitation,
  createEvidence,
  extractHtmlFactsForEvidence,
  extractImageFactsForEvidence,
  extractTextFactsForEvidence,
  hashBytes,
  promoteEvidenceToProjectNote,
  promoteEvidenceToRequirement,
  promoteExtractedColour,
  validateEvidenceCitation,
} from '@evidence';
import { compileProject } from '@compiler';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  parseProjectSpec,
  type EvidenceItem,
  type ProjectSpec,
} from '@project-spec';
import { confirmRequirementStatement } from '@requirements';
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

function rgbaPng(): Uint8Array {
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
    const output = new Uint8Array(12 + data.length);
    const view = new DataView(output.buffer);
    view.setUint32(0, data.length);
    output.set(typeBytes, 4);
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

describe('C4 whole-system evidence foundation characterization', () => {
  it('keeps image, Markdown, HTML, colour, promotion, reload, and export lineage explicit', async () => {
    const imageBytes = rgbaPng();
    const markdownBytes = utf8('# Product brief\n\n- Visitors can search.\n');
    const htmlBytes = utf8(
      '<!doctype html><html><body><h1>Prototype</h1><button>Search</button></body></html>'
    );
    const imageEvidence = await evidenceFromBytes('IMAGE', 'screen.png', imageBytes, 'image/png');
    const image = attachImageExtraction(
      imageEvidence,
      await extractImageFactsForEvidence(imageEvidence, imageBytes)
    );
    const markdown = await evidenceFromBytes(
      'DOCUMENT',
      'brief.md',
      markdownBytes,
      'text/markdown'
    );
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
    expect(image.imageFacts?.authority).toBe('EXTRACTED');
    expect(markdownWithFacts.textFacts?.authority).toBe('EXTRACTED');
    expect(htmlWithFacts.htmlFacts?.authority).toBe('EXTRACTED');
    expect(userColour.authority).toBe('OBSERVED');
    expect(spec.requirements).toEqual([]);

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
    const candidate = promoteEvidenceToRequirement(spec, {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: markdownWithFacts.id,
      citation,
      category: 'FUNCTIONAL',
      priority: 'SHOULD',
      wording: 'EXACT',
    });
    expect(candidate.error).toBeNull();
    expect(candidate.spec.requirements[0]).toMatchObject({
      authority: 'USER_STATED',
      lifecycle: 'CAPTURED',
      sourceCitations: [citation],
    });
    expect(candidate.spec.requirements[0].authority).not.toBe('USER_CONFIRMED');
    spec = candidate.spec;

    const imageFact = image.imageFacts?.palette[0];
    expect(imageFact).toBeTruthy();
    const colourPromotion = promoteExtractedColour(spec, {
      target: 'EXTRACTED_COLOUR',
      evidenceId: image.id,
      citation: createImageColourCitation(image, imageFact!),
      significance: 'INSPIRATION_ONLY',
    });
    expect(colourPromotion.error).toBeNull();
    expect(
      colourPromotion.spec.evidence.find((item) => item.id === colourPromotion.entityId)
    ).toMatchObject({
      authority: 'USER_STATED',
      sourceIds: [image.id],
    });
    expect(
      colourPromotion.spec.evidence.find((item) => item.id === image.id)?.imageFacts?.authority
    ).toBe('EXTRACTED');
    spec = colourPromotion.spec;

    const htmlCitation = createWholeEvidenceCitation(htmlWithFacts);
    expect(validateEvidenceCitation(htmlWithFacts, htmlCitation).valid).toBe(true);
    expect(spec.evidence.find((item) => item.id === htmlWithFacts.id)?.relationships).toEqual([]);

    const confirmedRequirement = confirmRequirementStatement(spec.requirements[0]);
    spec = {
      ...spec,
      requirements: [confirmedRequirement],
    };
    const saved = compileProject(spec).files['project-spec.json'];
    const beforeStorageChange = canonicalDigest(spec);
    const restored = await restoreLocalEvidenceSources(spec, store);
    expect(restored.statuses[image.id]).toBe('AVAILABLE');
    expect(restored.statuses[markdownWithFacts.id]).toBe('AVAILABLE');
    expect(restored.statuses[htmlWithFacts.id]).toBe('AVAILABLE');
    expect(restored.textSources[markdownWithFacts.id]).toBe(normalizedText);
    expect(canonicalDigest(spec)).toBe(beforeStorageChange);

    const parsed = parseProjectSpec(saved);
    expect(parsed.error).toBeNull();
    expect(parsed.spec?.requirements[0]).toMatchObject({
      authority: 'USER_CONFIRMED',
      sourceCitations: [citation],
    });
    expect(
      parsed.spec?.evidence.find((item) => item.id === htmlWithFacts.id)?.htmlFacts?.authority
    ).toBe('EXTRACTED');
    expect(saved).not.toContain('ArrayBuffer');
    expect(saved).not.toContain('C:\\Users\\');

    const reextracted = await reextractLocalEvidence(markdownWithFacts, store);
    expect(reextracted.status).toBe('AVAILABLE');
    expect(reextracted.evidence.id).toBe(markdownWithFacts.id);
    expect(reextracted.evidence.hash).toBe(markdownWithFacts.hash);
    const reloadedCitation = createTextEvidenceCitation(
      reextracted.evidence,
      {
        startOffset,
        endOffset: startOffset + surface.length,
        startLine: 3,
        endLine: 3,
        surfaceText: surface,
      },
      restored.textSources[markdownWithFacts.id]
    );
    expect(
      validateEvidenceCitation(reextracted.evidence, reloadedCitation, normalizedText).valid
    ).toBe(true);

    const note = promoteEvidenceToProjectNote(spec, {
      target: 'PROJECT_NOTE',
      evidenceId: markdownWithFacts.id,
      citation: reloadedCitation,
      annotation: 'Selected again after local reload.',
    });
    expect(note.error).toBeNull();
    expect(note.spec.projectNotes?.[0].sourceCitations).toEqual([reloadedCitation]);
    expect(
      note.spec.evidence.find((item) => item.id === markdownWithFacts.id)?.textFacts?.authority
    ).toBe('EXTRACTED');
    const exported = compileProject(note.spec).files;
    expect(exported['requirements.md']).toContain(markdownWithFacts.id);
    expect(exported['evidence-register.md']).toContain(markdownWithFacts.id);
    expect(exported['project-spec.json']).toContain(htmlWithFacts.id);
  });
});
