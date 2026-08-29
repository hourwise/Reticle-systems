import {
  stableHash,
  stableId,
  type EvidenceArea,
  type EvidenceClassification,
  type EvidenceItem,
  type EvidenceType,
  type ProjectSpec,
} from '../../project-spec/src/index';

export interface NewEvidenceInput {
  source: string;
  type: EvidenceType;
  hash: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean>;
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
    !/^(image\/|application\/pdf$|text\/plain$)/i.test(mimeType)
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
