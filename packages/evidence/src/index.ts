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

/** Normalize one supported CSS colour value to a six-digit uppercase HEX value. */
export function normalizeColourValue(value: string): string | null {
  const input = value.trim();
  const hex = input.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const digits =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map((digit) => digit + digit)
            .join('')
        : hex[1];
    return `#${digits.toUpperCase()}`;
  }

  const rgb = input.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  if (rgb) {
    const channels = rgb.slice(1).map(Number);
    if (channels.some((channel) => channel < 0 || channel > 255)) return null;
    return `#${channels
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()}`;
  }

  const hsl = input.match(
    /^hsl\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/i
  );
  if (hsl) {
    const hue = ((Number(hsl[1]) % 360) + 360) % 360;
    const saturation = Number(hsl[2]) / 100;
    const lightness = Number(hsl[3]) / 100;
    if (saturation > 1 || lightness > 1) return null;
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const segment = hue / 60;
    const intermediate = chroma * (1 - Math.abs((segment % 2) - 1));
    const match =
      segment < 1
        ? [chroma, intermediate, 0]
        : segment < 2
          ? [intermediate, chroma, 0]
          : segment < 3
            ? [0, chroma, intermediate]
            : segment < 4
              ? [0, intermediate, chroma]
              : segment < 5
                ? [intermediate, 0, chroma]
                : [chroma, 0, intermediate];
    const offset = lightness - chroma / 2;
    return `#${match
      .map((channel) =>
        Math.round((channel + offset) * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()}`;
  }
  return null;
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

export function createColourEvidence(values: string[]): EvidenceItem {
  const palette = [
    ...new Set(values.map((value) => normalizeColourValue(value)).filter(Boolean)),
  ] as string[];
  if (palette.length === 0) throw new Error('At least one valid colour is required.');
  const canonical = palette.join('|');
  return createEvidence({
    type: 'TEXT_STATEMENT',
    source: 'User colour palette',
    hash: stableHash(`COLOUR_PALETTE|${canonical}`),
    metadata: { format: 'HEX', count: palette.length, values: canonical },
    palette,
    annotation: 'Explicit colour values supplied by the user.',
  });
}
