import { normalizeColourValue } from './colourParsing';
import {
  createRequirement,
  normalizeText,
  stableHash,
  stableId,
  stableStringify,
  type ConstraintKind,
  type ConstraintMode,
  type EvidenceArea,
  type EvidenceCitation,
  type EvidenceItem,
  type EvidenceClassification,
  type ProjectSpec,
  type Requirement,
  type RequirementCategory,
  type RequirementPriority,
  type ProjectNote,
  type Statement,
} from '../../project-spec/src/index';

export const EVIDENCE_PROMOTION_TARGETS = [
  'PROJECT_NOTE',
  'REQUIREMENT_CANDIDATE',
  'VISUAL_DIRECTION_CANDIDATE',
  'CONSTRAINT_CANDIDATE',
  'EXTRACTED_COLOUR',
] as const;

export type EvidencePromotionTarget = (typeof EVIDENCE_PROMOTION_TARGETS)[number];
export type RequirementWordingOrigin = 'EXACT_EVIDENCE_SURFACE' | 'USER_EDITED_FROM_EVIDENCE';
export type ExtractedColourSignificance =
  'PART_OF_IDENTITY' | 'STRONG_PREFERENCE' | 'INSPIRATION_ONLY' | 'AVOID';

export interface TextEvidenceSelection {
  startOffset: number;
  endOffset: number;
  startLine: number;
  endLine: number;
  surfaceText: string;
}

export interface CitationValidationResult {
  valid: boolean;
  status: 'VALID' | 'STALE' | 'INVALID';
  message: string | null;
  extractorVersionMatches: boolean;
}

export interface RequirementPromotionInput {
  target: 'REQUIREMENT_CANDIDATE';
  evidenceId: string;
  citation: EvidenceCitation;
  category: RequirementCategory;
  priority: RequirementPriority;
  wording: 'EXACT' | 'EDITED';
  editedText?: string;
}

export interface ProjectNotePromotionInput {
  target: 'PROJECT_NOTE';
  evidenceId: string;
  citation: EvidenceCitation;
  text?: string;
  annotation?: string;
}

export interface VisualDirectionPromotionInput {
  target: 'VISUAL_DIRECTION_CANDIDATE';
  evidenceId: string;
  citation: EvidenceCitation;
  area: EvidenceArea;
  text: string;
}

export interface ConstraintPromotionInput {
  target: 'CONSTRAINT_CANDIDATE';
  evidenceId: string;
  citation: EvidenceCitation;
  kind: ConstraintKind;
  mode: ConstraintMode;
  value: string;
}

export interface ExtractedColourPromotionInput {
  target: 'EXTRACTED_COLOUR';
  evidenceId: string;
  citation: EvidenceCitation;
  significance: ExtractedColourSignificance;
}

export type EvidencePromotionInput =
  | RequirementPromotionInput
  | ProjectNotePromotionInput
  | VisualDirectionPromotionInput
  | ConstraintPromotionInput
  | ExtractedColourPromotionInput;

export interface EvidencePromotionResult {
  spec: ProjectSpec;
  target: EvidencePromotionTarget;
  entityId: string | null;
  created: boolean;
  error: string | null;
}

type CitationEvidence = Pick<
  EvidenceItem,
  'id' | 'hash' | 'imageFacts' | 'textFacts' | 'htmlFacts'
>;

const REQUIREMENT_CATEGORIES: readonly RequirementCategory[] = [
  'FUNCTIONAL',
  'VISUAL',
  'BEHAVIOURAL',
  'TECHNICAL',
  'PERFORMANCE',
  'ACCESSIBILITY',
  'SECURITY',
  'PRIVACY',
  'BUSINESS',
  'CONTENT',
  'PLATFORM',
  'OPERATIONAL',
];

const CONSTRAINT_KINDS: readonly ConstraintKind[] = [
  'OFFLINE',
  'REMOTE_API',
  'ACCOUNTS',
  'PRIVATE_CLOUD_DATA',
  'PLATFORM',
  'TECHNOLOGY',
  'CUSTOM',
];

const COLOUR_SIGNIFICANCE_LABELS: Record<ExtractedColourSignificance, string> = {
  PART_OF_IDENTITY: 'Part of the identity',
  STRONG_PREFERENCE: 'Strong preference',
  INSPIRATION_ONLY: 'Inspiration only',
  AVOID: 'Avoid',
};

const COLOUR_SIGNIFICANCE_CLASSIFICATIONS: Record<
  ExtractedColourSignificance,
  EvidenceClassification
> = {
  PART_OF_IDENTITY: 'MUST_MATCH_CHARACTER',
  STRONG_PREFERENCE: 'LIKE',
  INSPIRATION_ONLY: 'INSPIRATION_ONLY',
  AVOID: 'DISLIKE',
};

function extractionFor(evidence: CitationEvidence) {
  return evidence.imageFacts ?? evidence.textFacts ?? evidence.htmlFacts;
}

function validInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function invalidCitation(message: string): CitationValidationResult {
  return {
    valid: false,
    status: 'INVALID',
    message,
    extractorVersionMatches: false,
  };
}

function staleCitation(
  message: string,
  extractorVersionMatches: boolean
): CitationValidationResult {
  return { valid: false, status: 'STALE', message, extractorVersionMatches };
}

function validCitation(extractorVersionMatches: boolean): CitationValidationResult {
  return { valid: true, status: 'VALID', message: null, extractorVersionMatches };
}

/**
 * Return a stable citation key for deduplication and deterministic entity IDs.
 * The key is derived from the citation content and has no runtime identity.
 */
export function evidenceCitationKey(citation: EvidenceCitation): string {
  return stableId('citation', stableStringify(citation));
}

/**
 * Validate provenance against the current evidence and, when supplied, the
 * normalized decoded text. Extractor-version differences remain visible to
 * callers but do not invalidate a citation when the stable coordinate model
 * and source bytes still validate.
 */
export function validateEvidenceCitation(
  evidence: CitationEvidence,
  citation: EvidenceCitation,
  normalizedText?: string
): CitationValidationResult {
  if (citation.evidenceId !== evidence.id) {
    return invalidCitation('Citation evidence ID does not match the evidence item.');
  }
  if (citation.sourceContentHash.trim().toLowerCase() !== evidence.hash.trim().toLowerCase()) {
    return invalidCitation('Citation source content hash does not match the evidence bytes.');
  }

  if (citation.kind === 'TEXT_RANGE') {
    const facts = evidence.textFacts;
    if (!facts || facts.status !== 'EXTRACTED') {
      return staleCitation('Text extraction is unavailable for this citation.', false);
    }
    const extractorVersionMatches = citation.extractorVersion === facts.extractorVersion;
    if (
      citation.coordinateSpace !== 'NORMALIZED_TEXT' ||
      !validInteger(citation.startOffset) ||
      !validInteger(citation.endOffset) ||
      citation.endOffset <= citation.startOffset ||
      !Number.isInteger(citation.startLine) ||
      citation.startLine < 1 ||
      !Number.isInteger(citation.endLine) ||
      citation.endLine < citation.startLine ||
      citation.startLine > facts.lineCount ||
      citation.endLine > facts.lineCount ||
      citation.endOffset > facts.characterCount ||
      !citation.surfaceText
    ) {
      return staleCitation(
        'Citation range is outside the current normalized extracted text.',
        extractorVersionMatches
      );
    }
    if (normalizedText !== undefined) {
      if (normalizedText.length !== facts.characterCount) {
        return staleCitation(
          'Citation text does not use the current normalized text coordinate system.',
          extractorVersionMatches
        );
      }
      if (normalizedText.slice(citation.startOffset, citation.endOffset) !== citation.surfaceText) {
        return staleCitation(
          'Citation surface text no longer matches the cited normalized range.',
          extractorVersionMatches
        );
      }
    }
    return validCitation(extractorVersionMatches);
  }

  const facts = extractionFor(evidence);
  if (!facts || facts.status !== 'EXTRACTED') {
    return staleCitation('Derived extraction facts are unavailable for this citation.', false);
  }
  const extractorVersionMatches = citation.extractorVersion === facts.extractorVersion;
  if (citation.kind === 'WHOLE_EVIDENCE') return validCitation(extractorVersionMatches);

  const imageFacts = evidence.imageFacts;
  if (
    !imageFacts ||
    imageFacts.status !== 'EXTRACTED' ||
    citation.fact !== 'OBSERVED_COLOUR' ||
    !normalizeColourValue(citation.value) ||
    normalizeColourValue(citation.value) !== citation.value ||
    !imageFacts.palette.includes(citation.value)
  ) {
    return staleCitation(
      'The cited observed colour is not present in the current extracted image facts.',
      extractorVersionMatches
    );
  }
  return validCitation(extractorVersionMatches);
}

/** Create a range citation in the C4B normalized UTF-8 coordinate system. */
export function createTextEvidenceCitation(
  evidence: Pick<EvidenceItem, 'id' | 'hash' | 'textFacts'>,
  selection: TextEvidenceSelection,
  normalizedText?: string
): Extract<EvidenceCitation, { kind: 'TEXT_RANGE' }> {
  if (!evidence.textFacts) throw new Error('Text extraction facts are required for a citation.');
  const citation: Extract<EvidenceCitation, { kind: 'TEXT_RANGE' }> = {
    kind: 'TEXT_RANGE',
    evidenceId: evidence.id,
    sourceContentHash: evidence.hash,
    extractorVersion: evidence.textFacts.extractorVersion,
    coordinateSpace: 'NORMALIZED_TEXT',
    startOffset: selection.startOffset,
    endOffset: selection.endOffset,
    startLine: selection.startLine,
    endLine: selection.endLine,
    surfaceText: selection.surfaceText,
  };
  const validation = validateEvidenceCitation(evidence, citation, normalizedText);
  if (!validation.valid) throw new Error(validation.message ?? 'Text citation is not valid.');
  return citation;
}

/** Create a whole-item citation for an extracted image or text projection. */
export function createWholeEvidenceCitation(
  evidence: Pick<EvidenceItem, 'id' | 'hash' | 'imageFacts' | 'textFacts' | 'htmlFacts'>
): Extract<EvidenceCitation, { kind: 'WHOLE_EVIDENCE' }> {
  const facts = extractionFor(evidence);
  if (!facts || facts.status !== 'EXTRACTED') {
    throw new Error('Extracted facts are required for a whole-evidence citation.');
  }
  return {
    kind: 'WHOLE_EVIDENCE',
    evidenceId: evidence.id,
    sourceContentHash: evidence.hash,
    extractorVersion: facts.extractorVersion,
  };
}

/** Create a citation for a canonical colour literally observed by C4A. */
export function createImageColourCitation(
  evidence: Pick<EvidenceItem, 'id' | 'hash' | 'imageFacts'>,
  value: string
): Extract<EvidenceCitation, { kind: 'IMAGE_FACT' }> {
  const canonical = normalizeColourValue(value);
  if (!canonical || !evidence.imageFacts || evidence.imageFacts.status !== 'EXTRACTED') {
    throw new Error('An extracted image colour is required for a colour citation.');
  }
  const citation: Extract<EvidenceCitation, { kind: 'IMAGE_FACT' }> = {
    kind: 'IMAGE_FACT',
    evidenceId: evidence.id,
    sourceContentHash: evidence.hash,
    extractorVersion: evidence.imageFacts.extractorVersion,
    fact: 'OBSERVED_COLOUR',
    value: canonical,
  };
  const validation = validateEvidenceCitation(evidence, citation);
  if (!validation.valid)
    throw new Error(validation.message ?? 'Image colour citation is not valid.');
  return citation;
}

function failure(
  spec: ProjectSpec,
  target: EvidencePromotionTarget,
  error: string
): EvidencePromotionResult {
  return { spec, target, entityId: null, created: false, error };
}

function success(
  spec: ProjectSpec,
  target: EvidencePromotionTarget,
  entityId: string,
  created: boolean
): EvidencePromotionResult {
  return { spec, target, entityId, created, error: null };
}

function preparePromotion(
  spec: ProjectSpec,
  evidenceId: string,
  citation: EvidenceCitation
): { evidence: EvidenceItem; error: string | null } {
  const evidence = spec.evidence.find((item) => item.id === evidenceId);
  if (!evidence)
    return { evidence: {} as EvidenceItem, error: 'The source evidence no longer exists.' };
  if (citation.evidenceId !== evidenceId) {
    return { evidence, error: 'The citation does not belong to the selected evidence.' };
  }
  const validation = validateEvidenceCitation(evidence, citation);
  return {
    evidence,
    error: validation.valid
      ? null
      : `${validation.status}: ${validation.message ?? 'The evidence citation is not valid.'}`,
  };
}

function linkEvidence(spec: ProjectSpec, evidenceId: string, entityId: string): ProjectSpec {
  return {
    ...spec,
    evidence: spec.evidence.map((evidence) =>
      evidence.id === evidenceId
        ? { ...evidence, relationships: [...new Set([...evidence.relationships, entityId])].sort() }
        : evidence
    ),
  };
}

function citationsEqual(left: EvidenceCitation | undefined, right: EvidenceCitation): boolean {
  return Boolean(left && stableStringify(left) === stableStringify(right));
}

function hasCitation(entity: { sourceCitations?: EvidenceCitation[] }, citation: EvidenceCitation) {
  return entity.sourceCitations?.some((candidate) => citationsEqual(candidate, citation)) ?? false;
}

export function promoteEvidenceToRequirement(
  spec: ProjectSpec,
  input: RequirementPromotionInput
): EvidencePromotionResult {
  const prepared = preparePromotion(spec, input.evidenceId, input.citation);
  if (prepared.error) return failure(spec, input.target, prepared.error);
  if (input.citation.kind !== 'TEXT_RANGE') {
    return failure(spec, input.target, 'A requirement candidate must cite a text range.');
  }
  if (!REQUIREMENT_CATEGORIES.includes(input.category)) {
    return failure(spec, input.target, 'Choose a valid human-facing requirement category.');
  }
  if (!['MUST', 'SHOULD', 'COULD', 'WONT'].includes(input.priority)) {
    return failure(spec, input.target, 'Choose how important this is before adding it for review.');
  }
  if (input.wording !== 'EXACT' && input.wording !== 'EDITED') {
    return failure(spec, input.target, 'Choose exact wording or edit the wording explicitly.');
  }
  const text = normalizeText(
    input.wording === 'EXACT' ? input.citation.surfaceText : (input.editedText ?? '')
  );
  if (!text) return failure(spec, input.target, 'Requirement wording cannot be empty.');
  if (input.wording === 'EDITED' && !input.editedText?.trim()) {
    return failure(spec, input.target, 'Edited wording is required when edit mode is selected.');
  }
  const wordingOrigin: RequirementWordingOrigin =
    input.wording === 'EXACT' ? 'EXACT_EVIDENCE_SURFACE' : 'USER_EDITED_FROM_EVIDENCE';
  const entityId = stableId(
    'req-promotion',
    input.evidenceId,
    evidenceCitationKey(input.citation),
    input.category,
    input.priority,
    wordingOrigin,
    text
  );
  const duplicate = spec.requirements.find(
    (requirement) =>
      requirement.id === entityId &&
      requirement.category === input.category &&
      requirement.priority === input.priority &&
      requirement.text === text &&
      requirement.wordingOrigin === wordingOrigin &&
      hasCitation(requirement, input.citation)
  );
  if (duplicate) return success(spec, input.target, duplicate.id, false);

  const requirement: Requirement = {
    ...createRequirement({
      text,
      category: input.category,
      priority: input.priority,
      authority: 'USER_STATED',
      lifecycle: 'CAPTURED',
      sourceIds: [input.evidenceId],
      entityId,
    }),
    sourceCitations: [input.citation],
    wordingOrigin,
  };
  const nextSpec = linkEvidence(
    { ...spec, requirements: [...spec.requirements, requirement] },
    input.evidenceId,
    requirement.id
  );
  return success(nextSpec, input.target, requirement.id, true);
}

export function promoteEvidenceToProjectNote(
  spec: ProjectSpec,
  input: ProjectNotePromotionInput
): EvidencePromotionResult {
  const prepared = preparePromotion(spec, input.evidenceId, input.citation);
  if (prepared.error) return failure(spec, input.target, prepared.error);
  const text = normalizeText(
    input.text ?? (input.citation.kind === 'TEXT_RANGE' ? input.citation.surfaceText : '')
  );
  if (!text)
    return failure(spec, input.target, 'A project note needs text from the evidence or the user.');
  const entityId = stableId(
    'note-promotion',
    input.evidenceId,
    evidenceCitationKey(input.citation),
    text
  );
  const duplicate = spec.projectNotes?.find(
    (note) => note.id === entityId && note.text === text && hasCitation(note, input.citation)
  );
  if (duplicate) return success(spec, input.target, duplicate.id, false);
  const note: ProjectNote = {
    id: entityId,
    status: 'CAPTURED',
    authority: 'USER_STATED',
    sourceIds: [input.evidenceId],
    sourceCitations: [input.citation],
    notes: input.annotation?.trim() ? normalizeText(input.annotation) : undefined,
    text,
  };
  const nextSpec = linkEvidence(
    { ...spec, projectNotes: [...(spec.projectNotes ?? []), note] },
    input.evidenceId,
    note.id
  );
  return success(nextSpec, input.target, note.id, true);
}

export function promoteEvidenceToVisualDirection(
  spec: ProjectSpec,
  input: VisualDirectionPromotionInput
): EvidencePromotionResult {
  const prepared = preparePromotion(spec, input.evidenceId, input.citation);
  if (prepared.error) return failure(spec, input.target, prepared.error);
  if (
    !prepared.evidence.classifications.some(
      (classification) =>
        classification.authority === 'USER_CONFIRMED' && classification.areas.includes(input.area)
    )
  ) {
    return failure(
      spec,
      input.target,
      'Classify the evidence and say which part matters before using it as visual direction.'
    );
  }
  const text = normalizeText(input.text);
  if (!text) return failure(spec, input.target, 'Visual direction needs a human description.');
  const entityId = stableId(
    'visual-promotion',
    input.evidenceId,
    evidenceCitationKey(input.citation),
    input.area,
    text
  );
  const duplicate = spec.visual.direction.find(
    (statement) =>
      statement.id === entityId && statement.text === text && hasCitation(statement, input.citation)
  );
  if (duplicate) return success(spec, input.target, duplicate.id, false);
  const statement: Statement = {
    id: entityId,
    status: 'CAPTURED',
    authority: 'USER_STATED',
    sourceIds: [input.evidenceId],
    sourceCitations: [input.citation],
    notes: `Explicitly promoted ${input.area.toLowerCase()} direction from classified evidence.`,
    text,
  };
  const nextSpec = linkEvidence(
    { ...spec, visual: { ...spec.visual, direction: [...spec.visual.direction, statement] } },
    input.evidenceId,
    statement.id
  );
  return success(nextSpec, input.target, statement.id, true);
}

export function promoteEvidenceToConstraint(
  spec: ProjectSpec,
  input: ConstraintPromotionInput
): EvidencePromotionResult {
  const prepared = preparePromotion(spec, input.evidenceId, input.citation);
  if (prepared.error) return failure(spec, input.target, prepared.error);
  if (!CONSTRAINT_KINDS.includes(input.kind)) {
    return failure(spec, input.target, 'Choose a valid project boundary type.');
  }
  if (input.mode !== 'MUST' && input.mode !== 'MUST_NOT') {
    return failure(
      spec,
      input.target,
      'Choose whether the boundary is required or must be avoided.'
    );
  }
  const value = normalizeText(input.value);
  if (!value)
    return failure(spec, input.target, 'A project boundary needs a human-supplied detail.');
  const entityId = stableId(
    'constraint-promotion',
    input.evidenceId,
    evidenceCitationKey(input.citation),
    input.kind,
    input.mode,
    value
  );
  const duplicate = spec.constraints.find(
    (constraint) =>
      constraint.id === entityId &&
      constraint.kind === input.kind &&
      constraint.mode === input.mode &&
      constraint.value === value &&
      hasCitation(constraint, input.citation)
  );
  if (duplicate) return success(spec, input.target, duplicate.id, false);
  const constraint = {
    id: entityId,
    status: 'CAPTURED' as const,
    authority: 'USER_STATED' as const,
    sourceIds: [input.evidenceId],
    sourceCitations: [input.citation],
    kind: input.kind,
    mode: input.mode,
    value,
  };
  const nextSpec = linkEvidence(
    { ...spec, constraints: [...spec.constraints, constraint] },
    input.evidenceId,
    constraint.id
  );
  return success(nextSpec, input.target, constraint.id, true);
}

export function promoteExtractedColour(
  spec: ProjectSpec,
  input: ExtractedColourPromotionInput
): EvidencePromotionResult {
  const prepared = preparePromotion(spec, input.evidenceId, input.citation);
  if (prepared.error) return failure(spec, input.target, prepared.error);
  if (input.citation.kind !== 'IMAGE_FACT') {
    return failure(spec, input.target, 'An extracted colour promotion must cite an image fact.');
  }
  if (!COLOUR_SIGNIFICANCE_LABELS[input.significance]) {
    return failure(spec, input.target, 'Choose what the observed colour means to the project.');
  }
  const colour = input.citation.value;
  const hash = stableHash(
    stableStringify({
      sourceEvidenceId: input.evidenceId,
      citation: input.citation,
      colour,
      significance: input.significance,
    })
  );
  const entityId = stableId('colour-promotion', hash);
  const duplicate = spec.evidence.find((evidence) => evidence.id === entityId);
  if (duplicate) return success(spec, input.target, duplicate.id, false);
  const promotedColour: EvidenceItem = {
    id: entityId,
    status: 'CAPTURED',
    authority: 'USER_STATED',
    sourceIds: [input.evidenceId],
    sourceCitations: [input.citation],
    type: 'TEXT_STATEMENT',
    hash,
    source: `Promoted observed colour ${colour}`,
    metadata: {
      format: 'HEX',
      count: 1,
      values: colour,
      source: 'EXTRACTED_COLOUR_PROMOTION',
      extractorVersion: input.citation.extractorVersion,
      significance: input.significance,
    },
    palette: [colour],
    annotations: [`User selected significance: ${COLOUR_SIGNIFICANCE_LABELS[input.significance]}.`],
    classifications: [
      {
        classification: COLOUR_SIGNIFICANCE_CLASSIFICATIONS[input.significance],
        areas: ['COLOUR'],
        authority: 'USER_STATED',
      },
    ],
    relationships: [],
  };
  const nextSpec = linkEvidence(
    {
      ...spec,
      evidence: [...spec.evidence, promotedColour],
      visual: {
        ...spec.visual,
        referenceEvidenceIds: [
          ...new Set([...spec.visual.referenceEvidenceIds, promotedColour.id]),
        ],
      },
    },
    input.evidenceId,
    promotedColour.id
  );
  return success(nextSpec, input.target, promotedColour.id, true);
}

export function promoteEvidence(
  spec: ProjectSpec,
  input: EvidencePromotionInput
): EvidencePromotionResult {
  switch (input.target) {
    case 'PROJECT_NOTE':
      return promoteEvidenceToProjectNote(spec, input);
    case 'REQUIREMENT_CANDIDATE':
      return promoteEvidenceToRequirement(spec, input);
    case 'VISUAL_DIRECTION_CANDIDATE':
      return promoteEvidenceToVisualDirection(spec, input);
    case 'CONSTRAINT_CANDIDATE':
      return promoteEvidenceToConstraint(spec, input);
    case 'EXTRACTED_COLOUR':
      return promoteExtractedColour(spec, input);
  }
}

function removeRelationship(spec: ProjectSpec, sourceIds: string[], entityId: string): ProjectSpec {
  return {
    ...spec,
    evidence: spec.evidence.map((evidence) =>
      sourceIds.includes(evidence.id)
        ? { ...evidence, relationships: evidence.relationships.filter((id) => id !== entityId) }
        : evidence
    ),
  };
}

function rejectRequirementCandidate(requirement: Requirement): Requirement {
  return {
    ...requirement,
    status: 'REJECTED',
    authority: 'REJECTED',
    lifecycle: 'REJECTED',
  };
}

export type RemovablePromotionTarget = Exclude<EvidencePromotionTarget, 'EXTRACTED_COLOUR'>;

/** Remove an unconfirmed promotion while preserving source evidence and facts. */
export function removePromotedCandidate(
  spec: ProjectSpec,
  target: RemovablePromotionTarget,
  entityId: string
): ProjectSpec {
  if (target === 'REQUIREMENT_CANDIDATE') {
    const requirement = spec.requirements.find((item) => item.id === entityId);
    if (!requirement) return spec;
    if (requirement.lifecycle === 'CONFIRMED' || requirement.authority === 'USER_CONFIRMED') {
      return {
        ...spec,
        requirements: spec.requirements.map((item) =>
          item.id === entityId ? rejectRequirementCandidate(item) : item
        ),
      };
    }
    return removeRelationship(
      { ...spec, requirements: spec.requirements.filter((item) => item.id !== entityId) },
      requirement.sourceIds,
      entityId
    );
  }

  if (target === 'PROJECT_NOTE') {
    const note = spec.projectNotes?.find((item) => item.id === entityId);
    if (!note) return spec;
    if (note.status === 'CONFIRMED' || note.authority === 'USER_CONFIRMED') {
      return {
        ...spec,
        projectNotes: (spec.projectNotes ?? []).map((item) =>
          item.id === entityId ? { ...item, status: 'SUPERSEDED', authority: 'SUPERSEDED' } : item
        ),
      };
    }
    return removeRelationship(
      { ...spec, projectNotes: (spec.projectNotes ?? []).filter((item) => item.id !== entityId) },
      note.sourceIds,
      entityId
    );
  }

  if (target === 'VISUAL_DIRECTION_CANDIDATE') {
    const statement = spec.visual.direction.find((item) => item.id === entityId);
    if (!statement) return spec;
    if (statement.status === 'CONFIRMED' || statement.authority === 'USER_CONFIRMED') {
      return {
        ...spec,
        visual: {
          ...spec.visual,
          direction: spec.visual.direction.map((item) =>
            item.id === entityId ? { ...item, status: 'SUPERSEDED', authority: 'SUPERSEDED' } : item
          ),
        },
      };
    }
    return removeRelationship(
      {
        ...spec,
        visual: {
          ...spec.visual,
          direction: spec.visual.direction.filter((item) => item.id !== entityId),
        },
      },
      statement.sourceIds,
      entityId
    );
  }

  const constraint = spec.constraints.find((item) => item.id === entityId);
  if (!constraint) return spec;
  if (constraint.status === 'CONFIRMED' || constraint.authority === 'USER_CONFIRMED') {
    return {
      ...spec,
      constraints: spec.constraints.map((item) =>
        item.id === entityId ? { ...item, status: 'SUPERSEDED', authority: 'SUPERSEDED' } : item
      ),
    };
  }
  return removeRelationship(
    { ...spec, constraints: spec.constraints.filter((item) => item.id !== entityId) },
    constraint.sourceIds,
    entityId
  );
}

/** Remove a user-stated extracted-colour evidence projection only. */
export function removePromotedExtractedColour(spec: ProjectSpec, evidenceId: string): ProjectSpec {
  const evidence = spec.evidence.find((item) => item.id === evidenceId);
  if (!evidence || evidence.authority !== 'USER_STATED') return spec;
  return removeRelationship(
    {
      ...spec,
      evidence: spec.evidence.filter((item) => item.id !== evidenceId),
      visual: {
        ...spec.visual,
        referenceEvidenceIds: spec.visual.referenceEvidenceIds.filter((id) => id !== evidenceId),
      },
    },
    evidence.sourceIds,
    evidenceId
  );
}
