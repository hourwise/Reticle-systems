import { describe, expect, it, vi } from 'vitest';
import {
  attachImageExtraction,
  attachTextExtraction,
  classifyEvidence,
  createImageColourCitation,
  createEvidence,
  createTextEvidenceCitation,
  extractTextFactsForEvidence,
  promoteEvidenceToConstraint,
  promoteEvidenceToProjectNote,
  promoteEvidenceToRequirement,
  promoteEvidenceToVisualDirection,
  promoteExtractedColour,
  removePromotedCandidate,
  removePromotedExtractedColour,
  validateEvidenceCitation,
} from '@evidence';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  parseProjectSpec,
  stableHash,
  stableStringify,
  type EvidenceItem,
  type ProjectSpec,
} from '@project-spec';
import { compileProject } from '@compiler';
import { lintProjectSpec } from '@readiness';

function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function textEvidence(
  text: string,
  source = 'brief.md'
): Promise<{
  evidence: EvidenceItem;
  normalizedText: string;
}> {
  const bytes = utf8(text);
  const hash = stableHash(String.fromCharCode(...bytes));
  const evidence = createEvidence({
    type: 'DOCUMENT',
    source,
    hash,
    metadata: { mimeType: 'text/plain', size: bytes.byteLength },
  });
  const facts = await extractTextFactsForEvidence(evidence, bytes, 'MARKDOWN');
  return { evidence: attachTextExtraction(evidence, facts), normalizedText: text };
}

function imageEvidence(): EvidenceItem {
  const evidence = createEvidence({
    type: 'IMAGE',
    source: 'reference.png',
    hash: 'a'.repeat(64),
  });
  return attachImageExtraction(evidence, {
    evidenceId: evidence.id,
    authority: 'EXTRACTED',
    extractorVersion: '1.0.0',
    sourceContentHash: evidence.hash,
    format: 'PNG',
    byteSize: 42,
    width: 2,
    height: 1,
    aspectRatio: { numerator: 2, denominator: 1 },
    palette: ['#183C40', '#FBF9F5'],
    status: 'EXTRACTED',
    warnings: [],
  });
}

function specWith(evidence: EvidenceItem): ProjectSpec {
  return {
    ...createEmptyProjectSpec({ name: 'Promotion fixture', type: 'WEBSITE' }),
    evidence: [evidence],
  };
}

describe('C4C explicit evidence promotion', () => {
  it('keeps extracted facts non-authoritative until an explicit promotion', async () => {
    const { evidence, normalizedText } = await textEvidence(
      '# Product brief\n\n- Visitors can search.\n- Blue is preferred.'
    );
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
    const spec = specWith(evidence);

    expect(evidence.textFacts?.authority).toBe('EXTRACTED');
    expect(spec.requirements).toEqual([]);
    expect(spec.constraints).toEqual([]);

    const result = promoteEvidenceToRequirement(spec, {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      category: 'FUNCTIONAL',
      priority: 'SHOULD',
      wording: 'EXACT',
    });

    expect(result.error).toBeNull();
    expect(result.created).toBe(true);
    expect(result.spec.requirements[0]).toMatchObject({
      authority: 'USER_STATED',
      status: 'CAPTURED',
      lifecycle: 'CAPTURED',
      category: 'FUNCTIONAL',
      priority: 'SHOULD',
      text: surface,
      wordingOrigin: 'EXACT_EVIDENCE_SURFACE',
      sourceIds: [evidence.id],
      sourceCitations: [citation],
    });
    expect(result.spec.requirements[0].authority).not.toBe('USER_CONFIRMED');
    expect(result.spec.evidence[0].textFacts).toEqual(evidence.textFacts);
    expect(result.spec.evidence[0].relationships).toContain(result.entityId);
  });

  it('requires explicit priority/category and distinguishes edited wording', async () => {
    const { evidence, normalizedText } = await textEvidence('Visitors can search.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const spec = specWith(evidence);
    const invalid = promoteEvidenceToRequirement(spec, {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      category: undefined as never,
      priority: undefined as never,
      wording: 'EXACT',
    });
    expect(invalid.error).toContain('category');
    expect(invalid.spec.requirements).toEqual([]);

    const edited = promoteEvidenceToRequirement(spec, {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      category: 'CONTENT',
      priority: 'COULD',
      wording: 'EDITED',
      editedText: 'Visitors can search the archive.',
    });
    expect(edited.spec.requirements[0]).toMatchObject({
      text: 'Visitors can search the archive.',
      wordingOrigin: 'USER_EDITED_FROM_EVIDENCE',
      sourceCitations: [citation],
    });
    expect(edited.spec.requirements[0].text).not.toBe(citation.surfaceText);
  });

  it('validates hash/range/surface provenance and keeps filename changes harmless', async () => {
    const { evidence, normalizedText } = await textEvidence('A cited line.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const renamed = createEvidence({
      type: 'DOCUMENT',
      source: 'renamed.md',
      hash: evidence.hash,
      metadata: { mimeType: 'text/plain', size: evidence.textFacts?.byteSize ?? 0 },
    });
    const renamedWithFacts = attachTextExtraction(renamed, evidence.textFacts!);
    expect(validateEvidenceCitation(renamedWithFacts, citation, normalizedText).valid).toBe(true);

    expect(
      validateEvidenceCitation(
        evidence,
        { ...citation, sourceContentHash: 'f'.repeat(64) },
        normalizedText
      )
    ).toMatchObject({ valid: false, status: 'INVALID' });
    expect(
      validateEvidenceCitation(
        evidence,
        { ...citation, surfaceText: 'Other text.' },
        normalizedText
      )
    ).toMatchObject({ valid: false, status: 'STALE' });
    expect(
      validateEvidenceCitation(evidence, { ...citation, endOffset: 100 }, normalizedText)
    ).toMatchObject({ valid: false, status: 'STALE' });
  });

  it('deduplicates the same explicit promotion without merging distinct source selections', async () => {
    const first = await textEvidence('Visitors can search.\nVisitors can search.', 'first.md');
    const surface = 'Visitors can search.';
    const firstCitation = createTextEvidenceCitation(
      first.evidence,
      { startOffset: 0, endOffset: surface.length, startLine: 1, endLine: 1, surfaceText: surface },
      first.normalizedText
    );
    const secondCitation = createTextEvidenceCitation(
      first.evidence,
      {
        startOffset: surface.length + 1,
        endOffset: surface.length * 2 + 1,
        startLine: 2,
        endLine: 2,
        surfaceText: surface,
      },
      first.normalizedText
    );
    const input = {
      target: 'REQUIREMENT_CANDIDATE' as const,
      evidenceId: first.evidence.id,
      category: 'FUNCTIONAL' as const,
      priority: 'SHOULD' as const,
      wording: 'EXACT' as const,
    };
    const firstResult = promoteEvidenceToRequirement(specWith(first.evidence), {
      ...input,
      citation: firstCitation,
    });
    const duplicate = promoteEvidenceToRequirement(firstResult.spec, {
      ...input,
      citation: firstCitation,
    });
    const distinct = promoteEvidenceToRequirement(firstResult.spec, {
      ...input,
      citation: secondCitation,
    });

    expect(duplicate.created).toBe(false);
    expect(duplicate.entityId).toBe(firstResult.entityId);
    expect(duplicate.spec.requirements).toHaveLength(1);
    expect(distinct.created).toBe(true);
    expect(distinct.spec.requirements).toHaveLength(2);
    expect(distinct.spec.requirements[0].id).not.toBe(distinct.spec.requirements[1].id);
  });

  it('keeps notes low-authority and removes an unconfirmed candidate without touching evidence', async () => {
    const { evidence, normalizedText } = await textEvidence('Useful context.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const before = lintProjectSpec(specWith(evidence));
    const note = promoteEvidenceToProjectNote(specWith(evidence), {
      target: 'PROJECT_NOTE',
      evidenceId: evidence.id,
      citation,
      annotation: 'Keep this for later review.',
    });
    expect(note.spec.projectNotes?.[0]).toMatchObject({
      text: 'Useful context.',
      authority: 'USER_STATED',
      status: 'CAPTURED',
      sourceCitations: [citation],
    });
    expect(lintProjectSpec(note.spec).blockingIssues).toEqual(before.blockingIssues);

    const requirement = promoteEvidenceToRequirement(note.spec, {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      category: 'FUNCTIONAL',
      priority: 'SHOULD',
      wording: 'EXACT',
    });
    const removed = removePromotedCandidate(
      requirement.spec,
      'REQUIREMENT_CANDIDATE',
      requirement.entityId!
    );
    expect(removed.requirements).toEqual([]);
    expect(removed.evidence[0].textFacts).toEqual(evidence.textFacts);
    expect(removed.evidence[0].relationships).not.toContain(requirement.entityId);
    expect(removed.projectNotes).toHaveLength(1);
  });

  it('rejects an already confirmed candidate through the existing lifecycle instead of deleting history', async () => {
    const { evidence, normalizedText } = await textEvidence('Keep the source trail.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const promoted = promoteEvidenceToRequirement(specWith(evidence), {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      category: 'FUNCTIONAL',
      priority: 'SHOULD',
      wording: 'EXACT',
    });
    const confirmed = {
      ...promoted.spec,
      requirements: promoted.spec.requirements.map((requirement) => ({
        ...requirement,
        status: 'CONFIRMED' as const,
        authority: 'USER_CONFIRMED' as const,
        lifecycle: 'CONFIRMED' as const,
      })),
    };
    const removed = removePromotedCandidate(confirmed, 'REQUIREMENT_CANDIDATE', promoted.entityId!);
    expect(removed.requirements[0]).toMatchObject({
      status: 'REJECTED',
      authority: 'REJECTED',
      lifecycle: 'REJECTED',
      sourceCitations: [citation],
    });
    expect(removed.evidence[0].relationships).toContain(promoted.entityId);
  });

  it('requires existing human classification before visual direction promotion', async () => {
    const { evidence, normalizedText } = await textEvidence('The layout matters.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const input = {
      target: 'VISUAL_DIRECTION_CANDIDATE' as const,
      evidenceId: evidence.id,
      citation,
      area: 'LAYOUT' as const,
      text: 'The layout matters.',
    };
    expect(promoteEvidenceToVisualDirection(specWith(evidence), input).error).toContain('Classify');
    const classified = classifyEvidence(evidence, 'LIKE', ['LAYOUT']);
    const promoted = promoteEvidenceToVisualDirection(specWith(classified), input);
    expect(promoted.spec.visual.direction[0]).toMatchObject({
      authority: 'USER_STATED',
      status: 'CAPTURED',
      text: 'The layout matters.',
      sourceCitations: [citation],
    });
  });

  it('requires explicit boundary meaning and does not mine constraint semantics', async () => {
    const { evidence, normalizedText } = await textEvidence('The app must work offline.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const spec = specWith(evidence);
    expect(spec.constraints).toEqual([]);
    const promoted = promoteEvidenceToConstraint(spec, {
      target: 'CONSTRAINT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      kind: 'OFFLINE',
      mode: 'MUST',
      value: 'Works without an internet connection',
    });
    expect(promoted.spec.constraints[0]).toMatchObject({
      kind: 'OFFLINE',
      mode: 'MUST',
      value: 'Works without an internet connection',
      authority: 'USER_STATED',
      sourceCitations: [citation],
    });
  });

  it('keeps observed image colours extracted until explicit significance promotion', () => {
    const evidence = imageEvidence();
    const spec = specWith(evidence);
    const citation = createImageColourCitation(evidence, '#183C40');
    expect(spec.evidence[0].imageFacts?.authority).toBe('EXTRACTED');
    expect(spec.evidence).toHaveLength(1);

    const promoted = promoteExtractedColour(spec, {
      target: 'EXTRACTED_COLOUR',
      evidenceId: evidence.id,
      citation,
      significance: 'STRONG_PREFERENCE',
    });
    const colour = promoted.spec.evidence.find((item) => item.id === promoted.entityId);
    expect(colour).toMatchObject({
      authority: 'USER_STATED',
      status: 'CAPTURED',
      palette: ['#183C40'],
      sourceIds: [evidence.id],
      sourceCitations: [citation],
    });
    expect(colour?.classifications[0]).toMatchObject({
      classification: 'LIKE',
      areas: ['COLOUR'],
      authority: 'USER_STATED',
    });
    expect(promoted.spec.evidence[0].imageFacts).toEqual(evidence.imageFacts);
    expect(
      promoteExtractedColour(promoted.spec, {
        target: 'EXTRACTED_COLOUR',
        evidenceId: evidence.id,
        citation,
        significance: 'STRONG_PREFERENCE',
      }).created
    ).toBe(false);

    const removed = removePromotedExtractedColour(promoted.spec, promoted.entityId!);
    expect(removed.evidence).toHaveLength(1);
    expect(removed.evidence[0].id).toBe(evidence.id);
  });

  it('preserves citation provenance through canonical parsing and exports', async () => {
    const { evidence, normalizedText } = await textEvidence('Visitors can search.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    const promoted = promoteEvidenceToRequirement(specWith(evidence), {
      target: 'REQUIREMENT_CANDIDATE',
      evidenceId: evidence.id,
      citation,
      category: 'FUNCTIONAL',
      priority: 'SHOULD',
      wording: 'EXACT',
    });
    const compiled = compileProject(promoted.spec);
    const parsed = parseProjectSpec(compiled.files['project-spec.json']);

    expect(parsed.error).toBeNull();
    expect(parsed.spec?.requirements[0].sourceCitations).toEqual([citation]);
    expect(compiled.files['requirements.md']).toContain('lines 1-1 · offsets 0-20');
    expect(compiled.files['evidence-register.md']).toContain(promoted.entityId);
    expect(compiled.files['project-bible.md']).not.toContain('D:\\Users\\');
    expect(canonicalDigest(promoted.spec)).toBe(
      canonicalDigest(JSON.parse(stableStringify(promoted.spec)))
    );
  });

  it('does not require network access for citation or promotion', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { evidence, normalizedText } = await textEvidence('Offline source.');
    const citation = createTextEvidenceCitation(
      evidence,
      {
        startOffset: 0,
        endOffset: normalizedText.length,
        startLine: 1,
        endLine: 1,
        surfaceText: normalizedText,
      },
      normalizedText
    );
    expect(
      promoteEvidenceToProjectNote(specWith(evidence), {
        target: 'PROJECT_NOTE',
        evidenceId: evidence.id,
        citation,
      }).error
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
