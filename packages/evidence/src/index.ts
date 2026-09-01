import {
  stableHash,
  stableId,
  type EvidenceArea,
  type EvidenceClassification,
  type EvidenceItem,
  type EvidenceType,
  type ProjectSpec,
} from '../../project-spec/src/index';
import { normalizeColourValue } from './colourParsing';

export {
  IMAGE_EXTRACTION_MAX_INPUT_BYTES,
  IMAGE_EXTRACTION_MAX_PALETTE_SIZE,
  IMAGE_EXTRACTION_MAX_PIXELS,
  IMAGE_EXTRACTION_MAX_SAMPLED_PIXELS,
  IMAGE_EXTRACTION_MAX_SCANLINE_BYTES,
  IMAGE_EXTRACTION_VERSION,
  attachImageExtraction,
  extractImageFacts,
  extractImageFactsForEvidence,
  imageExtractionFailureMessage,
} from './imageExtraction';
export type { ImageExtractionContext } from './imageExtraction';
export {
  HTML_EXTRACTION_MAX_ARIA_ROLE_RECORDS,
  HTML_EXTRACTION_MAX_ATTRIBUTE_LENGTH,
  HTML_EXTRACTION_MAX_COLOUR_RECORDS,
  HTML_EXTRACTION_MAX_CONTROL_RECORDS,
  HTML_EXTRACTION_MAX_DECODED_CHARACTERS,
  HTML_EXTRACTION_MAX_ELEMENTS,
  HTML_EXTRACTION_MAX_FORM_RECORDS,
  HTML_EXTRACTION_MAX_HEADING_RECORDS,
  HTML_EXTRACTION_MAX_INPUT_BYTES,
  HTML_EXTRACTION_MAX_LANDMARK_RECORDS,
  HTML_EXTRACTION_MAX_LINK_RECORDS,
  HTML_EXTRACTION_MAX_MEDIA_RECORDS,
  HTML_EXTRACTION_MAX_SCRIPT_RECORDS,
  HTML_EXTRACTION_MAX_STYLE_BLOCKS,
  HTML_EXTRACTION_MAX_STYLESHEET_RECORDS,
  HTML_EXTRACTION_VERSION,
  attachHtmlExtraction,
  extractHtmlFacts,
  extractHtmlFactsForEvidence,
  htmlExtractionFailureMessage,
} from './htmlExtraction';
export type { HtmlExtractionContext } from './htmlExtraction';
export { normalizeColourValue } from './colourParsing';
export {
  TEXT_EXTRACTION_MAX_CODE_BLOCK_RECORDS,
  TEXT_EXTRACTION_MAX_COLOUR_RECORDS,
  TEXT_EXTRACTION_MAX_DECODED_CHARACTERS,
  TEXT_EXTRACTION_MAX_HEADING_RECORDS,
  TEXT_EXTRACTION_MAX_INPUT_BYTES,
  TEXT_EXTRACTION_MAX_LINES,
  TEXT_EXTRACTION_MAX_LIST_RECORDS,
  TEXT_EXTRACTION_MAX_URL_RECORDS,
  TEXT_EXTRACTION_VERSION,
  attachTextExtraction,
  decodeNormalizedText,
  extractTextFacts,
  extractTextFactsForEvidence,
  textExtractionFailureMessage,
} from './textExtraction';
export type { TextExtractionContext } from './textExtraction';
export {
  EVIDENCE_PROMOTION_TARGETS,
  createImageColourCitation,
  createTextEvidenceCitation,
  createWholeEvidenceCitation,
  evidenceCitationKey,
  promoteEvidence,
  promoteEvidenceToConstraint,
  promoteEvidenceToProjectNote,
  promoteEvidenceToRequirement,
  promoteEvidenceToVisualDirection,
  promoteExtractedColour,
  removePromotedCandidate,
  removePromotedExtractedColour,
  validateEvidenceCitation,
} from './promotion';
export type {
  CitationValidationResult,
  ConstraintPromotionInput,
  EvidencePromotionInput,
  EvidencePromotionResult,
  EvidencePromotionTarget,
  ExtractedColourPromotionInput,
  ExtractedColourSignificance,
  ProjectNotePromotionInput,
  RemovablePromotionTarget,
  RequirementPromotionInput,
  RequirementWordingOrigin,
  TextEvidenceSelection,
  VisualDirectionPromotionInput,
} from './promotion';

export interface NewEvidenceInput {
  source: string;
  type: EvidenceType;
  hash: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean>;
  palette?: string[];
  annotation?: string;
}

export interface EvidenceValidationResult {
  valid: boolean;
  message?: string;
}

const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;

export function validateEvidenceInput(input: NewEvidenceInput): EvidenceValidationResult {
  if (!input.source.trim()) return { valid: false, message: 'Evidence source is required.' };
  if (!input.hash.trim()) return { valid: false, message: 'Evidence content hash is required.' };
  if (
    ![
      'IMAGE',
      'SCREENSHOT',
      'URL',
      'DOCUMENT',
      'SKETCH',
      'ARTWORK',
      'TEXT_STATEMENT',
      'ASSET',
    ].includes(input.type)
  ) {
    return { valid: false, message: 'Evidence type is not supported.' };
  }
  const size = input.metadata?.size;
  if (
    typeof size === 'number' &&
    (!Number.isFinite(size) || size < 0 || size > MAX_EVIDENCE_BYTES)
  ) {
    return { valid: false, message: 'Evidence must be no larger than 10 MB.' };
  }
  const mimeType = input.metadata?.mimeType;
  if (
    typeof mimeType === 'string' &&
    mimeType.trim() &&
    !/^(image\/|application\/pdf$|text\/(plain|markdown|html)$)/i.test(mimeType)
  ) {
    return { valid: false, message: 'Evidence MIME type is not supported.' };
  }
  return { valid: true };
}

export function createEvidence(input: NewEvidenceInput): EvidenceItem {
  const validation = validateEvidenceInput(input);
  if (!validation.valid) throw new Error(validation.message);
  const source = input.source.trim();
  const displaySource =
    input.type === 'URL' ? source : source.replace(/^.*[\\/]/, '') || 'unnamed-evidence';
  const hash = input.hash.trim().toLowerCase();
  return {
    // Content identity is independent of the mutable/display-only filename.
    id: input.entityId ?? stableId('evidence', hash),
    status: 'CAPTURED',
    authority: 'OBSERVED',
    sourceIds: [],
    type: input.type,
    hash,
    source: displaySource,
    metadata: { ...(input.metadata ?? {}) },
    palette: input.palette ? [...new Set(input.palette)] : undefined,
    annotations: input.annotation?.trim() ? [input.annotation.trim()] : [],
    classifications: [],
    relationships: [],
  };
}

export function upsertEvidence(items: EvidenceItem[], evidence: EvidenceItem): EvidenceItem[] {
  return [...items.filter((item) => item.id !== evidence.id), evidence].sort((left, right) =>
    left.id.localeCompare(right.id)
  );
}

export function removeEvidenceFromSpec(spec: ProjectSpec, evidenceId: string): ProjectSpec {
  return {
    ...spec,
    evidence: spec.evidence.filter((item) => item.id !== evidenceId),
    visual: {
      ...spec.visual,
      referenceEvidenceIds: spec.visual.referenceEvidenceIds.filter((id) => id !== evidenceId),
    },
    assets: spec.assets.map((asset) => ({
      ...asset,
      sourceEvidenceIds: asset.sourceEvidenceIds.filter((id) => id !== evidenceId),
    })),
  };
}

export function classifyEvidence(
  evidence: EvidenceItem,
  classification: EvidenceClassification,
  areas: EvidenceArea[],
  note?: string
): EvidenceItem {
  return {
    ...evidence,
    status: 'CONFIRMED',
    classifications: [
      {
        classification,
        areas: [...new Set(areas)].sort(),
        note: note?.trim() || undefined,
        authority: 'USER_CONFIRMED',
      },
    ],
  };
}

export async function hashBytes(bytes: ArrayBuffer): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
      ''
    );
  }
  return stableHash(
    Array.from(new Uint8Array(bytes), (byte) => String.fromCharCode(byte)).join('')
  );
}

/** Parse HEX, RGB, or HSL values while retaining the user's order and removing duplicates. */
export function parseColourValues(input: string): string[] {
  const tokenPattern = /#[0-9a-f]{3,6}\b|rgb\([^)]*\)|hsl\([^)]*\)/gi;
  const tokens = [...input.matchAll(tokenPattern)].map((match) => match[0]);
  const remainder = input
    .replace(tokenPattern, '')
    .replace(/[\s,;]+/g, '')
    .trim();
  if (tokens.length === 0 || remainder) {
    throw new Error('Enter HEX, RGB, or HSL colour values separated by commas or spaces.');
  }
  const normalized = tokens.map((token) => normalizeColourValue(token));
  if (normalized.some((value) => value === null)) {
    throw new Error('One or more colour values could not be understood.');
  }
  return [...new Set(normalized as string[])];
}

export const DESCRIPTIVE_COLOUR_VOCABULARY_VERSION = '1.0.0';

export interface DescriptiveColour {
  label: string;
  canonical: string;
  vocabularyVersion: string;
}

/**
 * Reticle's stable convenience palette. These labels are deliberately a
 * product vocabulary, not a claim that ordinary colour descriptions have one
 * universal objective value.
 */
export const DESCRIPTIVE_COLOUR_VOCABULARY: readonly DescriptiveColour[] = [
  {
    label: 'Light green',
    canonical: '#A8D5BA',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Green',
    canonical: '#5B8C5A',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Dark green',
    canonical: '#1F4D3A',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Pale green',
    canonical: '#CDE8D0',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Deep green',
    canonical: '#1E5B3A',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Light blue',
    canonical: '#B8D8F0',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  { label: 'Blue', canonical: '#4C78A8', vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION },
  {
    label: 'Dark blue',
    canonical: '#17324D',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Pale blue',
    canonical: '#D8ECF7',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Deep blue',
    canonical: '#1D4E89',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  { label: 'Navy', canonical: '#1C2F4A', vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION },
  {
    label: 'Light grey',
    canonical: '#D9DEE3',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  { label: 'Grey', canonical: '#8C959F', vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION },
  {
    label: 'Dark grey',
    canonical: '#4B5563',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'White',
    canonical: '#FFFFFF',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Black',
    canonical: '#111111',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Cream',
    canonical: '#F6E7C1',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Warm cream',
    canonical: '#F1D6A8',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Off white',
    canonical: '#FAF9F6',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  { label: 'Red', canonical: '#C94C4C', vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION },
  {
    label: 'Deep red',
    canonical: '#8F2D2D',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Orange',
    canonical: '#D9822B',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Yellow',
    canonical: '#E7B93C',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Purple',
    canonical: '#7C5CBF',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  { label: 'Pink', canonical: '#D66A9B', vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION },
  {
    label: 'Pale pink',
    canonical: '#F3C6D8',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  {
    label: 'Brown',
    canonical: '#8B5E3C',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
  { label: 'Teal', canonical: '#2F8F83', vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION },
  {
    label: 'Dark teal',
    canonical: '#145C5A',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  },
];

export interface ParsedColourInput {
  labels: string[];
  values: string[];
  source: 'DESCRIPTIVE' | 'EXACT';
  vocabularyVersion?: string;
}

export function lookupDescriptiveColour(label: string): DescriptiveColour | null {
  const normalized = label.trim().toLowerCase();
  return (
    DESCRIPTIVE_COLOUR_VOCABULARY.find((colour) => colour.label.toLowerCase() === normalized) ??
    null
  );
}

/** Parse either Reticle's named palette or the explicitly advanced exact formats. */
export function parseColourInput(input: string): ParsedColourInput {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Choose a colour or describe one briefly.');
  if (/^#|^rgb\(|^hsl\(/i.test(trimmed)) {
    const values = parseColourValues(trimmed);
    return { labels: values, values, source: 'EXACT' };
  }
  const labels = trimmed
    .split(/[,;\n]+/)
    .map((label) => label.trim())
    .filter(Boolean);
  const colours = labels.map(lookupDescriptiveColour);
  if (colours.some((colour) => colour === null)) {
    throw new Error(
      'That description is not in Reticle’s stable colour palette. Choose a named colour or enter an exact colour.'
    );
  }
  const resolved = colours as DescriptiveColour[];
  return {
    labels: resolved.map((colour) => colour.label),
    values: [...new Set(resolved.map((colour) => colour.canonical))],
    source: 'DESCRIPTIVE',
    vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  };
}

export function createColourEvidence(
  values: string[],
  options: {
    labels?: string[];
    source?: 'DESCRIPTIVE' | 'EXACT';
    vocabularyVersion?: string;
  } = {}
): EvidenceItem {
  const palette = [
    ...new Set(values.map((value) => normalizeColourValue(value)).filter(Boolean)),
  ] as string[];
  if (palette.length === 0) throw new Error('At least one valid colour is required.');
  const canonical = palette.join('|');
  return createEvidence({
    type: 'TEXT_STATEMENT',
    source: 'User colour palette',
    hash: stableHash(`COLOUR_PALETTE|${canonical}`),
    metadata: {
      format: 'HEX',
      count: palette.length,
      values: canonical,
      ...(options.labels?.length ? { labels: options.labels.join('|') } : {}),
      ...(options.source ? { source: options.source } : {}),
      ...(options.vocabularyVersion ? { vocabularyVersion: options.vocabularyVersion } : {}),
    },
    palette,
    annotation:
      options.source === 'DESCRIPTIVE'
        ? 'Named colour selected from Reticle’s deterministic convenience palette.'
        : 'Explicit colour values supplied by the user.',
  });
}
