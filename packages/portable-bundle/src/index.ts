import {
  canonicalDigest,
  isProjectSpec,
  normalizeProjectSpec,
  parseProjectSpec,
  stableStringify,
  type EvidenceItem,
  type ProjectSpec,
} from '../../project-spec/src/index';
import { hashBytes } from '../../evidence/src/index';

export const PORTABLE_BUNDLE_FORMAT_VERSION = '1.0.0';
export const PORTABLE_BUNDLE_MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export const PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES = 256;
export const PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES = 100 * 1024 * 1024;
export const PORTABLE_BUNDLE_MAX_PROJECT_SPEC_BYTES = 5 * 1024 * 1024;
export const PORTABLE_BUNDLE_MAX_MANIFEST_FIELD_LENGTH = 512;
export const PORTABLE_BUNDLE_MAX_EVIDENCE_IDS_PER_SOURCE = 1024;

export type PortableSourceStatus = 'AVAILABLE' | 'MISSING' | 'CORRUPT' | 'UNSUPPORTED';

export interface PortableEvidenceSource {
  hash: string;
  bytes: ArrayBuffer;
  byteSize: number;
  contentType: string;
}

export interface PortableEvidenceSourceResult {
  status: PortableSourceStatus;
  source?: PortableEvidenceSource;
  error?: string;
}

/**
 * Structural interface implemented by the C4D IndexedDB and in-memory stores.
 * The bundle package deliberately does not depend on a browser storage API.
 */
export interface PortableEvidenceSourceStore {
  getEvidenceSource(hash: string): Promise<PortableEvidenceSourceResult>;
  putEvidenceSource(
    hash: string,
    bytes: ArrayBuffer | Uint8Array,
    metadata: { contentType: string; byteSize: number }
  ): Promise<PortableEvidenceSourceResult>;
  deleteEvidenceSource(hash: string): Promise<PortableEvidenceSourceResult>;
}

export interface PortableProjectSpecStore {
  getProjectSpec(): Promise<ProjectSpec | null>;
  putProjectSpec(spec: ProjectSpec): Promise<void>;
}

export interface PortableSourceDescriptor {
  contentHash: string;
  byteSize: number;
  contentType: string;
  evidenceIds: string[];
}

export interface PortableBundleManifest {
  bundleFormatVersion: string;
  projectSpecSchemaVersion: string;
  canonicalDigest: string;
  projectId: string;
  sources: PortableSourceDescriptor[];
}

export interface PortableBundleSource extends PortableSourceDescriptor {
  bytes: ArrayBuffer;
}

export interface ReticlePortableBundle {
  manifest: PortableBundleManifest;
  projectSpec: ProjectSpec;
  sources: PortableBundleSource[];
}

export interface PortableBundleSourceIssue {
  contentHash: string;
  evidenceIds: string[];
  status: PortableSourceStatus | 'ERROR';
  message: string;
}

export type PortableBundleExportStatus = 'COMPLETE' | 'INCOMPLETE' | 'INVALID' | 'STORAGE_ERROR';

export interface PortableBundleExportResult {
  status: PortableBundleExportStatus;
  bundle?: ReticlePortableBundle;
  issues?: PortableBundleSourceIssue[];
  error?: string;
}

export type PortableBundleImportStatus =
  'IMPORTED' | 'ALREADY_PRESENT' | 'CONFLICT' | 'INVALID' | 'STORAGE_ERROR';

export type PortableBundleCollision = 'SAME_PROJECT_DIFFERENT_DIGEST' | 'DIFFERENT_PROJECT';

export interface PortableBundleImportResult {
  status: PortableBundleImportStatus;
  projectSpec?: ProjectSpec;
  errors?: string[];
  collision?: PortableBundleCollision;
  error?: string;
}

export interface PortableBundleValidationResult {
  valid: boolean;
  projectSpec?: ProjectSpec;
  manifest?: PortableBundleManifest;
  sources?: PortableBundleSource[];
  errors: string[];
}

const SHA256_PATTERN = /^[0-9a-f]{64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return value instanceof ArrayBuffer;
}

function isUint8Array(value: unknown): value is Uint8Array {
  return value instanceof Uint8Array;
}

function copyBytes(value: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (isArrayBuffer(value)) {
    return value.slice(0);
  }

  return value.slice().buffer;
}

function byteLength(value: ArrayBuffer | Uint8Array): number {
  return isArrayBuffer(value) ? value.byteLength : value.byteLength;
}

function normalizedHash(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const hash = value.trim().toLowerCase();
  return SHA256_PATTERN.test(hash) ? hash : null;
}

function normalizedTextField(value: unknown, field: string, errors: string[]): string | null {
  if (typeof value !== 'string') {
    errors.push(`${field}: expected string`);
    return null;
  }

  const normalized = value.trim();
  if (normalized.length === 0) {
    errors.push(`${field}: must not be empty`);
    return null;
  }
  if (normalized.length > PORTABLE_BUNDLE_MAX_MANIFEST_FIELD_LENGTH) {
    errors.push(`${field}: exceeds ${PORTABLE_BUNDLE_MAX_MANIFEST_FIELD_LENGTH} characters`);
    return null;
  }

  return normalized;
}

function normalizedContentType(value: unknown, field: string, errors: string[]): string | null {
  const text = normalizedTextField(value, field, errors);
  return text?.toLowerCase() ?? null;
}

function hasBinaryValue(value: unknown, seen = new Set<unknown>()): boolean {
  if (
    isArrayBuffer(value) ||
    ArrayBuffer.isView(value) ||
    (typeof Blob !== 'undefined' && value instanceof Blob)
  ) {
    return true;
  }
  if (!isRecord(value) && !Array.isArray(value)) return false;
  if (seen.has(value)) return false;
  seen.add(value);

  if (Array.isArray(value)) return value.some((item) => hasBinaryValue(item, seen));
  return Object.values(value).some((item) => hasBinaryValue(item, seen));
}

function evidenceRequiresSource(evidence: EvidenceItem): boolean {
  return Boolean(evidence.imageFacts || evidence.textFacts || evidence.htmlFacts);
}

function sourceEvidenceGroups(spec: ProjectSpec): Map<string, EvidenceItem[]> {
  const groups = new Map<string, EvidenceItem[]>();
  for (const evidence of spec.evidence.filter(evidenceRequiresSource)) {
    const hash = evidence.hash.trim().toLowerCase();
    const group = groups.get(hash) ?? [];
    group.push(evidence);
    groups.set(hash, group);
  }

  for (const group of groups.values()) {
    group.sort((a, b) => a.id.localeCompare(b.id));
  }

  return groups;
}

function descriptorFor(
  hash: string,
  evidence: EvidenceItem[],
  source: PortableEvidenceSource
): PortableSourceDescriptor {
  return {
    contentHash: hash,
    byteSize: source.byteSize,
    contentType: source.contentType.trim().toLowerCase(),
    evidenceIds: evidence.map((item) => item.id).sort((a, b) => a.localeCompare(b)),
  };
}

function evidenceIdsAreBounded(evidence: EvidenceItem[]): boolean {
  const ids = evidence.map((item) => item.id);
  return (
    ids.length <= PORTABLE_BUNDLE_MAX_EVIDENCE_IDS_PER_SOURCE &&
    new Set(ids).size === ids.length &&
    ids.every((id) => id.length > 0 && id.length <= PORTABLE_BUNDLE_MAX_MANIFEST_FIELD_LENGTH)
  );
}

function sortedDescriptors(sources: PortableSourceDescriptor[]): PortableSourceDescriptor[] {
  return sources
    .map((source) => ({
      ...source,
      evidenceIds: [...source.evidenceIds].sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.contentHash.localeCompare(b.contentHash));
}

function sortedSources(sources: PortableBundleSource[]): PortableBundleSource[] {
  return sources
    .map((source) => ({
      ...source,
      evidenceIds: [...source.evidenceIds].sort((a, b) => a.localeCompare(b)),
      bytes: copyBytes(source.bytes),
    }))
    .sort((a, b) => a.contentHash.localeCompare(b.contentHash));
}

export function serializePortableBundleManifest(manifest: PortableBundleManifest): string {
  return stableStringify({
    bundleFormatVersion: manifest.bundleFormatVersion,
    projectSpecSchemaVersion: manifest.projectSpecSchemaVersion,
    canonicalDigest: manifest.canonicalDigest,
    projectId: manifest.projectId,
    sources: sortedDescriptors(manifest.sources),
  });
}

function canonicalProjectSpec(spec: ProjectSpec): ProjectSpec | null {
  try {
    if (!isProjectSpec(spec) || hasBinaryValue(spec)) return null;
    const normalized = normalizeProjectSpec(spec);
    return isProjectSpec(normalized) && !hasBinaryValue(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export async function exportPortableBundle(
  spec: ProjectSpec,
  sourceStore: PortableEvidenceSourceStore
): Promise<PortableBundleExportResult> {
  const normalized = canonicalProjectSpec(spec);
  if (!normalized) {
    return { status: 'INVALID', error: 'ProjectSpec is invalid or contains binary source data.' };
  }

  const groups = sourceEvidenceGroups(normalized);
  if (groups.size > PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES) {
    return {
      status: 'INVALID',
      error: `Source count exceeds ${PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES}.`,
    };
  }
  if ([...groups.values()].some((evidence) => !evidenceIdsAreBounded(evidence))) {
    return { status: 'INVALID', error: 'Evidence linkage exceeds the portable bundle bounds.' };
  }

  const sources: PortableBundleSource[] = [];
  const issues: PortableBundleSourceIssue[] = [];
  let totalBytes = 0;

  for (const [hash, evidence] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    let result: PortableEvidenceSourceResult;
    try {
      result = await sourceStore.getEvidenceSource(hash);
    } catch {
      issues.push({
        contentHash: hash,
        evidenceIds: evidence.map((item) => item.id),
        status: 'ERROR',
        message: 'Source store read failed.',
      });
      continue;
    }

    if (result.status !== 'AVAILABLE' || !result.source) {
      issues.push({
        contentHash: hash,
        evidenceIds: evidence.map((item) => item.id),
        status: result.status,
        message: result.error ?? `Source is ${result.status.toLowerCase()}.`,
      });
      continue;
    }

    const bytes = copyBytes(result.source.bytes);
    const actualHash = await hashBytes(bytes);
    if (actualHash !== hash || result.source.hash.trim().toLowerCase() !== hash) {
      issues.push({
        contentHash: hash,
        evidenceIds: evidence.map((item) => item.id),
        status: 'CORRUPT',
        message: 'Stored source hash does not match canonical evidence.',
      });
      continue;
    }
    if (
      byteLength(bytes) !== result.source.byteSize ||
      byteLength(bytes) > PORTABLE_BUNDLE_MAX_SOURCE_BYTES
    ) {
      issues.push({
        contentHash: hash,
        evidenceIds: evidence.map((item) => item.id),
        status: 'CORRUPT',
        message: 'Stored source byte size is invalid.',
      });
      continue;
    }

    const contentType = result.source.contentType.trim().toLowerCase();
    if (!contentType || contentType.length > PORTABLE_BUNDLE_MAX_MANIFEST_FIELD_LENGTH) {
      issues.push({
        contentHash: hash,
        evidenceIds: evidence.map((item) => item.id),
        status: 'CORRUPT',
        message: 'Stored source content type is missing.',
      });
      continue;
    }

    totalBytes += byteLength(bytes);
    if (totalBytes > PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES) {
      return {
        status: 'INVALID',
        error: `Total source bytes exceed ${PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES}.`,
      };
    }

    const descriptor = descriptorFor(hash, evidence, {
      hash,
      bytes,
      byteSize: byteLength(bytes),
      contentType,
    });
    sources.push({ ...descriptor, bytes });
  }

  if (issues.length > 0) {
    return {
      status: 'INCOMPLETE',
      issues: issues.sort((a, b) => a.contentHash.localeCompare(b.contentHash)),
    };
  }

  const manifest: PortableBundleManifest = {
    bundleFormatVersion: PORTABLE_BUNDLE_FORMAT_VERSION,
    projectSpecSchemaVersion: normalized.schemaVersion,
    canonicalDigest: canonicalDigest(normalized),
    projectId: normalized.project.id,
    sources: sortedDescriptors(sources),
  };

  return {
    status: 'COMPLETE',
    bundle: {
      manifest,
      projectSpec: normalized,
      sources: sortedSources(sources),
    },
  };
}

function validateManifest(value: unknown): {
  manifest: PortableBundleManifest | null;
  errors: string[];
} {
  const errors: string[] = [];
  if (!isRecord(value)) return { manifest: null, errors: ['manifest: expected object'] };

  if (value.bundleFormatVersion !== PORTABLE_BUNDLE_FORMAT_VERSION) {
    errors.push(`manifest.bundleFormatVersion: unsupported value`);
  }
  const projectSpecSchemaVersion = normalizedTextField(
    value.projectSpecSchemaVersion,
    'manifest.projectSpecSchemaVersion',
    errors
  );
  const canonical = normalizedTextField(value.canonicalDigest, 'manifest.canonicalDigest', errors);
  const projectId = normalizedTextField(value.projectId, 'manifest.projectId', errors);
  if (!Array.isArray(value.sources)) {
    errors.push('manifest.sources: expected array');
    return { manifest: null, errors };
  }
  if (value.sources.length > PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES) {
    errors.push(`manifest.sources: exceeds ${PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES} entries`);
  }

  const descriptors: PortableSourceDescriptor[] = [];
  const seenHashes = new Set<string>();
  for (const [index, raw] of value.sources
    .slice(0, PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES + 1)
    .entries()) {
    if (!isRecord(raw)) {
      errors.push(`manifest.sources[${index}]: expected object`);
      continue;
    }
    const contentHash = normalizedHash(raw.contentHash);
    if (!contentHash) errors.push(`manifest.sources[${index}].contentHash: expected SHA-256 hex`);
    const byteSize = raw.byteSize;
    if (
      typeof byteSize !== 'number' ||
      !Number.isSafeInteger(byteSize) ||
      byteSize <= 0 ||
      byteSize > PORTABLE_BUNDLE_MAX_SOURCE_BYTES
    ) {
      errors.push(`manifest.sources[${index}].byteSize: outside supported bounds`);
    }
    const contentType = normalizedContentType(
      raw.contentType,
      `manifest.sources[${index}].contentType`,
      errors
    );
    if (!Array.isArray(raw.evidenceIds)) {
      errors.push(`manifest.sources[${index}].evidenceIds: expected array`);
      continue;
    }
    if (raw.evidenceIds.length > PORTABLE_BUNDLE_MAX_EVIDENCE_IDS_PER_SOURCE) {
      errors.push(`manifest.sources[${index}].evidenceIds: exceeds bound`);
    }
    const evidenceIds = raw.evidenceIds
      .filter((id): id is string => typeof id === 'string')
      .map((id) => id.trim());
    if (
      evidenceIds.some(
        (id) => id.length === 0 || id.length > PORTABLE_BUNDLE_MAX_MANIFEST_FIELD_LENGTH
      )
    ) {
      errors.push(`manifest.sources[${index}].evidenceIds: contains invalid ID`);
    }
    if (new Set(evidenceIds).size !== evidenceIds.length) {
      errors.push(`manifest.sources[${index}].evidenceIds: contains duplicates`);
    }
    if (contentHash && seenHashes.has(contentHash))
      errors.push(`manifest.sources[${index}].contentHash: duplicate descriptor`);
    if (contentHash) seenHashes.add(contentHash);
    if (
      contentHash &&
      contentType &&
      typeof byteSize === 'number' &&
      Number.isSafeInteger(byteSize)
    ) {
      descriptors.push({
        contentHash,
        byteSize,
        contentType,
        evidenceIds: [...evidenceIds].sort((a, b) => a.localeCompare(b)),
      });
    }
  }

  if (
    !projectSpecSchemaVersion ||
    !canonical ||
    !projectId ||
    descriptors.length !== value.sources.length
  ) {
    return { manifest: null, errors };
  }

  return {
    manifest: {
      bundleFormatVersion: PORTABLE_BUNDLE_FORMAT_VERSION,
      projectSpecSchemaVersion,
      canonicalDigest: canonical,
      projectId,
      sources: sortedDescriptors(descriptors),
    },
    errors,
  };
}

function validateProjectSpec(value: unknown): {
  projectSpec: ProjectSpec | null;
  errors: string[];
} {
  const errors: string[] = [];
  if (!isRecord(value) || hasBinaryValue(value)) {
    return { projectSpec: null, errors: ['projectSpec: invalid or contains binary source data'] };
  }

  try {
    const serialized = stableStringify(value);
    if (serialized.length > PORTABLE_BUNDLE_MAX_PROJECT_SPEC_BYTES) {
      return {
        projectSpec: null,
        errors: [`projectSpec: exceeds ${PORTABLE_BUNDLE_MAX_PROJECT_SPEC_BYTES} bytes`],
      };
    }
    const parsed = parseProjectSpec(serialized);
    if (parsed.error || !parsed.spec || !isProjectSpec(parsed.spec)) {
      errors.push('projectSpec: schema validation failed');
      return { projectSpec: null, errors };
    }
    return { projectSpec: normalizeProjectSpec(parsed.spec), errors };
  } catch {
    return { projectSpec: null, errors: ['projectSpec: could not be parsed safely'] };
  }
}

function matchingEvidence(spec: ProjectSpec, hash: string): EvidenceItem[] {
  return spec.evidence.filter(
    (evidence) => evidenceRequiresSource(evidence) && evidence.hash.trim().toLowerCase() === hash
  );
}

export async function validatePortableBundle(
  bundle: unknown
): Promise<PortableBundleValidationResult> {
  const errors: string[] = [];
  if (!isRecord(bundle)) return { valid: false, errors: ['bundle: expected object'] };

  const manifestResult = validateManifest(bundle.manifest);
  errors.push(...manifestResult.errors);
  const projectResult = validateProjectSpec(bundle.projectSpec);
  errors.push(...projectResult.errors);
  if (!manifestResult.manifest || !projectResult.projectSpec || !Array.isArray(bundle.sources)) {
    if (!Array.isArray(bundle.sources)) errors.push('sources: expected array');
    return { valid: false, errors: [...new Set(errors)].sort() };
  }

  const manifest = manifestResult.manifest;
  const projectSpec = projectResult.projectSpec;
  if (manifest.projectSpecSchemaVersion !== projectSpec.schemaVersion)
    errors.push('manifest/projectSpec schema version mismatch');
  if (manifest.projectId !== projectSpec.project.id) errors.push('manifest/projectId mismatch');
  if (manifest.canonicalDigest !== canonicalDigest(projectSpec))
    errors.push('manifest canonicalDigest mismatch');
  if (bundle.sources.length !== manifest.sources.length)
    errors.push('sources/manifest count mismatch');
  if (bundle.sources.length > PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES)
    errors.push(`sources: exceeds ${PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES} entries`);

  const payloads = new Map<string, PortableBundleSource>();
  let totalBytes = 0;
  for (const [index, raw] of bundle.sources
    .slice(0, PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES + 1)
    .entries()) {
    if (!isRecord(raw)) {
      errors.push(`sources[${index}]: expected object`);
      continue;
    }
    const hash = normalizedHash(raw.contentHash);
    const bytesValue = raw.bytes;
    if (!hash) errors.push(`sources[${index}].contentHash: expected SHA-256 hex`);
    const binaryBytes = isArrayBuffer(bytesValue) || isUint8Array(bytesValue) ? bytesValue : null;
    if (!binaryBytes) errors.push(`sources[${index}].bytes: expected binary data`);
    const size = binaryBytes ? byteLength(binaryBytes) : null;
    if (size !== null) totalBytes += size;
    const byteSize = raw.byteSize;
    const contentType = normalizedContentType(
      raw.contentType,
      `sources[${index}].contentType`,
      errors
    );
    const evidenceIds = Array.isArray(raw.evidenceIds)
      ? raw.evidenceIds
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .sort((a, b) => a.localeCompare(b))
      : [];
    if (
      hash &&
      binaryBytes &&
      size !== null &&
      contentType &&
      typeof byteSize === 'number' &&
      Number.isSafeInteger(byteSize)
    ) {
      if (payloads.has(hash)) errors.push(`sources[${index}].contentHash: duplicate payload`);
      payloads.set(hash, {
        contentHash: hash,
        byteSize,
        contentType,
        evidenceIds,
        bytes: copyBytes(binaryBytes),
      });
    }
  }
  if (totalBytes > PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES)
    errors.push(`sources: total bytes exceed ${PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES}`);

  const manifestByHash = new Map(manifest.sources.map((source) => [source.contentHash, source]));
  for (const descriptor of manifest.sources) {
    const payload = payloads.get(descriptor.contentHash);
    if (!payload) {
      errors.push(`source ${descriptor.contentHash}: payload missing`);
      continue;
    }
    if (
      payload.byteSize !== descriptor.byteSize ||
      byteLength(payload.bytes) !== descriptor.byteSize
    ) {
      errors.push(`source ${descriptor.contentHash}: byte size mismatch`);
    }
    if (
      payload.contentType !== descriptor.contentType ||
      stableStringify(payload.evidenceIds) !== stableStringify(descriptor.evidenceIds)
    ) {
      errors.push(`source ${descriptor.contentHash}: descriptor mismatch`);
    }
    if ((await hashBytes(payload.bytes)) !== descriptor.contentHash)
      errors.push(`source ${descriptor.contentHash}: content hash mismatch`);
  }
  for (const hash of payloads.keys()) {
    if (!manifestByHash.has(hash)) errors.push(`source ${hash}: not declared in manifest`);
  }

  const groups = sourceEvidenceGroups(projectSpec);
  if (groups.size !== manifest.sources.length) errors.push('manifest source closure mismatch');
  for (const [hash, evidence] of groups.entries()) {
    const descriptor = manifestByHash.get(hash);
    if (!descriptor) {
      errors.push(`source ${hash}: required by ProjectSpec but not declared`);
      continue;
    }
    const expectedIds = evidence.map((item) => item.id).sort((a, b) => a.localeCompare(b));
    if (stableStringify(expectedIds) !== stableStringify(descriptor.evidenceIds))
      errors.push(`source ${hash}: evidence linkage mismatch`);
  }
  for (const descriptor of manifest.sources) {
    if (matchingEvidence(projectSpec, descriptor.contentHash).length === 0)
      errors.push(`source ${descriptor.contentHash}: not required by ProjectSpec`);
  }

  const uniqueErrors = [...new Set(errors)].sort();
  return uniqueErrors.length === 0
    ? {
        valid: true,
        projectSpec,
        manifest,
        sources: sortedSources([...payloads.values()]),
        errors: [],
      }
    : { valid: false, errors: uniqueErrors };
}

async function restoreSources(
  sources: PortableBundleSource[],
  sourceStore: PortableEvidenceSourceStore
): Promise<{ installed: string[]; error?: string }> {
  const installed: string[] = [];
  try {
    for (const source of sources) {
      const existing = await sourceStore.getEvidenceSource(source.contentHash);
      if (existing.status === 'AVAILABLE' && existing.source) {
        const existingBytes = copyBytes(existing.source.bytes);
        if (
          existing.source.hash.trim().toLowerCase() === source.contentHash &&
          existing.source.byteSize === existingBytes.byteLength &&
          existingBytes.byteLength === source.byteSize &&
          (await hashBytes(existingBytes)) === source.contentHash
        )
          continue;
      }

      const stored = await sourceStore.putEvidenceSource(source.contentHash, source.bytes, {
        contentType: source.contentType,
        byteSize: source.byteSize,
      });
      if (stored.status !== 'AVAILABLE')
        throw new Error(stored.error ?? `Source ${source.contentHash} was not stored.`);
      installed.push(source.contentHash);
      const verified = await sourceStore.getEvidenceSource(source.contentHash);
      if (
        verified.status !== 'AVAILABLE' ||
        !verified.source ||
        (await hashBytes(verified.source.bytes)) !== source.contentHash
      ) {
        throw new Error(`Source ${source.contentHash} failed post-write verification.`);
      }
    }
  } catch (error) {
    for (const hash of installed) {
      try {
        await sourceStore.deleteEvidenceSource(hash);
      } catch {
        // The original failure remains the deterministic import result.
      }
    }
    return {
      installed: [],
      error: error instanceof Error ? error.message : 'Source storage failed.',
    };
  }

  return { installed };
}

export async function importPortableBundle(
  bundle: unknown,
  options: { sourceStore: PortableEvidenceSourceStore; projectStore: PortableProjectSpecStore }
): Promise<PortableBundleImportResult> {
  const validation = await validatePortableBundle(bundle);
  if (!validation.valid || !validation.projectSpec || !validation.sources) {
    return { status: 'INVALID', errors: validation.errors };
  }

  let existing: ProjectSpec | null;
  try {
    existing = await options.projectStore.getProjectSpec();
  } catch {
    return { status: 'STORAGE_ERROR', error: 'ProjectSpec store read failed.' };
  }

  let identical = false;
  if (existing) {
    const normalizedExisting = canonicalProjectSpec(existing);
    if (!normalizedExisting)
      return { status: 'STORAGE_ERROR', error: 'Existing ProjectSpec is invalid.' };
    if (normalizedExisting.project.id !== validation.projectSpec.project.id) {
      return {
        status: 'CONFLICT',
        collision: 'DIFFERENT_PROJECT',
        error: 'A different project already exists.',
      };
    }
    if (canonicalDigest(normalizedExisting) !== canonicalDigest(validation.projectSpec)) {
      return {
        status: 'CONFLICT',
        collision: 'SAME_PROJECT_DIFFERENT_DIGEST',
        error: 'The project exists with a different canonical digest.',
      };
    }
    identical = true;
  }

  const restored = await restoreSources(validation.sources, options.sourceStore);
  if (restored.error) return { status: 'STORAGE_ERROR', error: restored.error };

  if (!identical) {
    try {
      await options.projectStore.putProjectSpec(validation.projectSpec);
    } catch {
      for (const hash of restored.installed) {
        try {
          await options.sourceStore.deleteEvidenceSource(hash);
        } catch {
          // The project store failure remains the import result.
        }
      }
      return { status: 'STORAGE_ERROR', error: 'ProjectSpec store write failed.' };
    }
  }

  return {
    status: identical ? 'ALREADY_PRESENT' : 'IMPORTED',
    projectSpec: validation.projectSpec,
  };
}
