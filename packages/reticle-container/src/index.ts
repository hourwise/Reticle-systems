import {
  PORTABLE_BUNDLE_MAX_PROJECT_SPEC_BYTES,
  PORTABLE_BUNDLE_MAX_SOURCE_BYTES,
  PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES,
  PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES,
  exportPortableBundle,
  importPortableBundle,
  serializePortableBundleManifest,
  validatePortableBundle,
  type PortableBundleExportResult,
  type PortableBundleImportResult,
  type PortableEvidenceSourceStore,
  type PortableProjectSpecStore,
  type ReticlePortableBundle,
} from '../../portable-bundle/src/index';
import { hashBytes } from '../../evidence/src/index';
import { stableStringify, type ProjectSpec } from '../../project-spec/src/index';

export const RETICLE_CONTAINER_VERSION = '1.0.0';
export const RETICLE_CONTAINER_EXTENSION = '.reticle';
export const RETICLE_CONTAINER_MIME_TYPE = 'application/vnd.reticle.project';
export const RETICLE_CONTAINER_MAX_BYTES = 110 * 1024 * 1024;
export const RETICLE_CONTAINER_MAX_ENTRIES = PORTABLE_BUNDLE_MAX_SOURCE_ENTRIES + 2;
export const RETICLE_CONTAINER_MAX_METADATA_ENTRY_BYTES = PORTABLE_BUNDLE_MAX_PROJECT_SPEC_BYTES;
export const RETICLE_CONTAINER_MAX_SOURCE_BYTES = PORTABLE_BUNDLE_MAX_SOURCE_BYTES;
export const RETICLE_CONTAINER_MAX_TOTAL_SOURCE_BYTES = PORTABLE_BUNDLE_MAX_TOTAL_SOURCE_BYTES;

const ZIP_LOCAL_HEADER_SIGNATURE = 0x04034b50;
const ZIP_CENTRAL_HEADER_SIGNATURE = 0x02014b50;
const ZIP_END_SIGNATURE = 0x06054b50;
const ZIP_VERSION_NEEDED = 10;
const ZIP_VERSION_MADE_BY = 20;
const ZIP_STORE_METHOD = 0;
const ZIP_END_SIZE = 22;
const ZIP_LOCAL_HEADER_SIZE = 30;
const ZIP_CENTRAL_HEADER_SIZE = 46;
const ZIP_MAX_U32 = 0xffffffff;
const ZIP_FIXED_TIME = 0;
const ZIP_FIXED_DATE = 0x0021;

const textEncoder = new TextEncoder();

export interface ReticleContainerEncoding {
  status: 'COMPLETE' | 'INCOMPLETE' | 'INVALID' | 'STORAGE_ERROR';
  containerBytes?: ArrayBuffer;
  containerSha256?: string;
  logicalBundle?: ReticlePortableBundle;
  issues?: PortableBundleExportResult['issues'];
  error?: string;
}

export interface ReticleContainerDecoding {
  status: 'VALID' | 'INVALID';
  containerBytes?: ArrayBuffer;
  containerSha256?: string;
  logicalBundle?: ReticlePortableBundle;
  error?: string;
}

interface StoredZipEntry {
  name: string;
  bytes: Uint8Array;
}

interface ParsedZipEntry extends StoredZipEntry {
  localOffset: number;
  centralOffset: number;
}

function copyBytes(value: ArrayBuffer | Uint8Array): Uint8Array {
  if (value instanceof Uint8Array) return value.slice();
  return new Uint8Array(value.slice(0));
}

function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer;
}

function writeU16(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value, true);
}

function writeU32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value, true);
}

function readU16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipNameBytes(name: string): Uint8Array {
  const bytes = textEncoder.encode(name);
  if (new TextDecoder('utf-8', { fatal: true }).decode(bytes) !== name) {
    throw new Error('Container entry names must be valid UTF-8.');
  }
  return bytes;
}

function encodeStoredZip(entries: StoredZipEntry[]): ArrayBuffer {
  const encoded = entries.map((entry) => ({
    ...entry,
    nameBytes: zipNameBytes(entry.name),
    crc: crc32(entry.bytes),
  }));
  let offset = 0;
  const localOffsets: number[] = [];
  for (const entry of encoded) {
    localOffsets.push(offset);
    offset += ZIP_LOCAL_HEADER_SIZE + entry.nameBytes.length + entry.bytes.length;
  }
  const centralOffset = offset;
  const centralSize = encoded.reduce(
    (total, entry) => total + ZIP_CENTRAL_HEADER_SIZE + entry.nameBytes.length,
    0
  );
  const totalSize = centralOffset + centralSize + ZIP_END_SIZE;
  if (totalSize > RETICLE_CONTAINER_MAX_BYTES || totalSize > ZIP_MAX_U32) {
    throw new Error('Container exceeds the supported physical size.');
  }

  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);
  let cursor = 0;
  for (const [index, entry] of encoded.entries()) {
    writeU32(view, cursor, ZIP_LOCAL_HEADER_SIGNATURE);
    writeU16(view, cursor + 4, ZIP_VERSION_NEEDED);
    writeU16(view, cursor + 6, 0);
    writeU16(view, cursor + 8, ZIP_STORE_METHOD);
    writeU16(view, cursor + 10, ZIP_FIXED_TIME);
    writeU16(view, cursor + 12, ZIP_FIXED_DATE);
    writeU32(view, cursor + 14, entry.crc);
    writeU32(view, cursor + 18, entry.bytes.length);
    writeU32(view, cursor + 22, entry.bytes.length);
    writeU16(view, cursor + 26, entry.nameBytes.length);
    writeU16(view, cursor + 28, 0);
    output.set(entry.nameBytes, cursor + ZIP_LOCAL_HEADER_SIZE);
    output.set(entry.bytes, cursor + ZIP_LOCAL_HEADER_SIZE + entry.nameBytes.length);
    cursor += ZIP_LOCAL_HEADER_SIZE + entry.nameBytes.length + entry.bytes.length;
    if (
      localOffsets[index] !==
      cursor - (ZIP_LOCAL_HEADER_SIZE + entry.nameBytes.length + entry.bytes.length)
    ) {
      throw new Error('Container local ordering became nondeterministic.');
    }
  }

  cursor = centralOffset;
  for (const [index, entry] of encoded.entries()) {
    writeU32(view, cursor, ZIP_CENTRAL_HEADER_SIGNATURE);
    writeU16(view, cursor + 4, ZIP_VERSION_MADE_BY);
    writeU16(view, cursor + 6, ZIP_VERSION_NEEDED);
    writeU16(view, cursor + 8, 0);
    writeU16(view, cursor + 10, ZIP_STORE_METHOD);
    writeU16(view, cursor + 12, ZIP_FIXED_TIME);
    writeU16(view, cursor + 14, ZIP_FIXED_DATE);
    writeU32(view, cursor + 16, entry.crc);
    writeU32(view, cursor + 20, entry.bytes.length);
    writeU32(view, cursor + 24, entry.bytes.length);
    writeU16(view, cursor + 28, entry.nameBytes.length);
    writeU16(view, cursor + 30, 0);
    writeU16(view, cursor + 32, 0);
    writeU16(view, cursor + 34, 0);
    writeU16(view, cursor + 36, 0);
    writeU32(view, cursor + 38, 0);
    writeU32(view, cursor + 42, localOffsets[index]);
    output.set(entry.nameBytes, cursor + ZIP_CENTRAL_HEADER_SIZE);
    cursor += ZIP_CENTRAL_HEADER_SIZE + entry.nameBytes.length;
  }

  writeU32(view, cursor, ZIP_END_SIGNATURE);
  writeU16(view, cursor + 4, 0);
  writeU16(view, cursor + 6, 0);
  writeU16(view, cursor + 8, entries.length);
  writeU16(view, cursor + 10, entries.length);
  writeU32(view, cursor + 12, centralSize);
  writeU32(view, cursor + 16, centralOffset);
  writeU16(view, cursor + 20, 0);
  return toArrayBuffer(output);
}

function isAllowedEntryName(name: string): boolean {
  return (
    name === 'manifest.json' || name === 'project-spec.json' || /^sources\/[0-9a-f]{64}$/.test(name)
  );
}

function decodeUtf8(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return null;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return textEncoder.encode(text).every((byte, index) => byte === bytes[index]) &&
      textEncoder.encode(text).length === bytes.length
      ? text
      : null;
  } catch {
    return null;
  }
}

function invalidContainer(error: string): ReticleContainerDecoding {
  return { status: 'INVALID', error };
}

function parseZip(bytesInput: ArrayBuffer | Uint8Array): {
  entries: ParsedZipEntry[];
  error?: string;
} {
  const bytes = copyBytes(bytesInput);
  if (bytes.length < ZIP_END_SIZE || bytes.length > RETICLE_CONTAINER_MAX_BYTES) {
    return { entries: [], error: 'Container size is outside supported bounds.' };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endOffset = bytes.length - ZIP_END_SIZE;
  if (readU32(view, endOffset) !== ZIP_END_SIGNATURE || readU16(view, endOffset + 20) !== 0) {
    return { entries: [], error: 'Container must end with a zero-comment ZIP end record.' };
  }
  const disk = readU16(view, endOffset + 4);
  const centralDisk = readU16(view, endOffset + 6);
  const entriesOnDisk = readU16(view, endOffset + 8);
  const entryCount = readU16(view, endOffset + 10);
  const centralSize = readU32(view, endOffset + 12);
  const centralOffset = readU32(view, endOffset + 16);
  if (
    disk !== 0 ||
    centralDisk !== 0 ||
    entriesOnDisk !== entryCount ||
    entryCount > RETICLE_CONTAINER_MAX_ENTRIES ||
    centralOffset > endOffset ||
    centralSize > endOffset - centralOffset ||
    centralOffset + centralSize !== endOffset
  ) {
    return { entries: [], error: 'Container central-directory bounds are invalid.' };
  }

  const entries: ParsedZipEntry[] = [];
  const names = new Set<string>();
  let cursor = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (
      cursor > endOffset - ZIP_CENTRAL_HEADER_SIZE ||
      readU32(view, cursor) !== ZIP_CENTRAL_HEADER_SIGNATURE
    ) {
      return { entries: [], error: 'Container central directory is malformed.' };
    }
    const versionMadeBy = readU16(view, cursor + 4);
    const versionNeeded = readU16(view, cursor + 6);
    const flags = readU16(view, cursor + 8);
    const method = readU16(view, cursor + 10);
    const modTime = readU16(view, cursor + 12);
    const modDate = readU16(view, cursor + 14);
    const compressedSize = readU32(view, cursor + 20);
    const uncompressedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const diskStart = readU16(view, cursor + 34);
    const internalAttributes = readU16(view, cursor + 36);
    const externalAttributes = readU32(view, cursor + 38);
    const localOffset = readU32(view, cursor + 42);
    const recordSize = ZIP_CENTRAL_HEADER_SIZE + nameLength + extraLength + commentLength;
    if (recordSize > endOffset - cursor)
      return { entries: [], error: 'Container central entry is truncated.' };
    if (
      versionMadeBy !== ZIP_VERSION_MADE_BY ||
      versionNeeded !== ZIP_VERSION_NEEDED ||
      flags !== 0 ||
      method !== ZIP_STORE_METHOD ||
      modTime !== ZIP_FIXED_TIME ||
      modDate !== ZIP_FIXED_DATE ||
      compressedSize !== uncompressedSize ||
      diskStart !== 0 ||
      internalAttributes !== 0 ||
      externalAttributes !== 0 ||
      extraLength !== 0 ||
      commentLength !== 0
    ) {
      return { entries: [], error: 'Container ZIP metadata is not canonical v1 STORE metadata.' };
    }
    const nameBytes = bytes.slice(
      cursor + ZIP_CENTRAL_HEADER_SIZE,
      cursor + ZIP_CENTRAL_HEADER_SIZE + nameLength
    );
    const name = decodeUtf8(nameBytes);
    if (!name || !isAllowedEntryName(name) || names.has(name)) {
      return {
        entries: [],
        error: 'Container contains an invalid, unexpected, or duplicate entry name.',
      };
    }
    names.add(name);
    entries.push({
      name,
      bytes: new Uint8Array(),
      localOffset,
      centralOffset: cursor,
    });
    cursor += recordSize;
  }
  if (cursor !== endOffset)
    return { entries: [], error: 'Container has unparsed central-directory bytes.' };

  const localRanges: Array<{ start: number; end: number }> = [];
  for (const entry of entries) {
    if (
      entry.localOffset > centralOffset ||
      entry.localOffset > bytes.length - ZIP_LOCAL_HEADER_SIZE
    ) {
      return { entries: [], error: 'Container local entry offset is invalid.' };
    }
    const local = entry.localOffset;
    if (readU32(view, local) !== ZIP_LOCAL_HEADER_SIGNATURE) {
      return { entries: [], error: 'Container local entry header is malformed.' };
    }
    const versionNeeded = readU16(view, local + 4);
    const flags = readU16(view, local + 6);
    const method = readU16(view, local + 8);
    const modTime = readU16(view, local + 10);
    const modDate = readU16(view, local + 12);
    const crc = readU32(view, local + 14);
    const compressedSize = readU32(view, local + 18);
    const uncompressedSize = readU32(view, local + 22);
    const nameLength = readU16(view, local + 26);
    const extraLength = readU16(view, local + 28);
    const central = view;
    const centralEntry = entries.find((candidate) => candidate === entry)!;
    const centralCursor = centralEntry.centralOffset;
    const centralCrc = readU32(central, centralCursor + 16);
    const centralCompressedSize = readU32(central, centralCursor + 20);
    const centralUncompressedSize = readU32(central, centralCursor + 24);
    if (
      versionNeeded !== ZIP_VERSION_NEEDED ||
      flags !== 0 ||
      method !== ZIP_STORE_METHOD ||
      modTime !== ZIP_FIXED_TIME ||
      modDate !== ZIP_FIXED_DATE ||
      crc !== centralCrc ||
      compressedSize !== centralCompressedSize ||
      uncompressedSize !== centralUncompressedSize ||
      nameLength !== textEncoder.encode(entry.name).length ||
      extraLength !== 0
    ) {
      return { entries: [], error: 'Container local and central entry metadata disagree.' };
    }
    const localNameBytes = bytes.slice(
      local + ZIP_LOCAL_HEADER_SIZE,
      local + ZIP_LOCAL_HEADER_SIZE + nameLength
    );
    const localName = decodeUtf8(localNameBytes);
    const dataStart = local + ZIP_LOCAL_HEADER_SIZE + nameLength;
    const dataEnd = dataStart + compressedSize;
    const metadataLimit = entry.name.startsWith('sources/')
      ? RETICLE_CONTAINER_MAX_SOURCE_BYTES
      : RETICLE_CONTAINER_MAX_METADATA_ENTRY_BYTES;
    if (
      localName !== entry.name ||
      compressedSize > metadataLimit ||
      dataStart > centralOffset ||
      dataEnd > centralOffset ||
      dataEnd < dataStart
    ) {
      return {
        entries: [],
        error: 'Container entry bytes exceed bounds or local name is invalid.',
      };
    }
    const data = bytes.slice(dataStart, dataEnd);
    if (crc32(data) !== crc) return { entries: [], error: 'Container entry CRC does not verify.' };
    entry.bytes = data;
    localRanges.push({ start: local, end: dataEnd });
  }
  localRanges.sort((a, b) => a.start - b.start);
  for (let index = 1; index < localRanges.length; index += 1) {
    if (localRanges[index - 1].end > localRanges[index].start) {
      return { entries: [], error: 'Container local entries overlap.' };
    }
  }
  const namesInOrder = entries.map((entry) => entry.name);
  if (namesInOrder[0] !== 'manifest.json' || namesInOrder[1] !== 'project-spec.json') {
    return { entries: [], error: 'Container entries are not in the canonical order.' };
  }
  const sourceNames = namesInOrder.slice(2);
  if (
    sourceNames.some((name, index) => index > 0 && sourceNames[index - 1].localeCompare(name) >= 0)
  ) {
    return { entries: [], error: 'Container source entries are not lexicographically ordered.' };
  }
  if (entries.length < 2)
    return { entries: [], error: 'Container is missing required JSON entries.' };
  let totalSourceBytes = 0;
  for (const entry of entries.filter((item) => item.name.startsWith('sources/')))
    totalSourceBytes += entry.bytes.byteLength;
  if (totalSourceBytes > RETICLE_CONTAINER_MAX_TOTAL_SOURCE_BYTES) {
    return { entries: [], error: 'Container aggregate source bytes exceed the supported bound.' };
  }
  return { entries };
}

function parseJsonEntry(entry: ParsedZipEntry): unknown | null {
  const text = decodeUtf8(entry.bytes);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function encodeReticleContainer(
  bundle: ReticlePortableBundle
): Promise<ReticleContainerEncoding> {
  const validation = await validatePortableBundle(bundle);
  if (!validation.valid || !validation.manifest || !validation.projectSpec || !validation.sources) {
    return { status: 'INVALID', error: validation.errors.join(' ') };
  }
  const normalizedBundle: ReticlePortableBundle = {
    manifest: validation.manifest,
    projectSpec: validation.projectSpec,
    sources: validation.sources,
  };
  try {
    const entries: StoredZipEntry[] = [
      {
        name: 'manifest.json',
        bytes: textEncoder.encode(serializePortableBundleManifest(normalizedBundle.manifest)),
      },
      {
        name: 'project-spec.json',
        bytes: textEncoder.encode(stableStringify(normalizedBundle.projectSpec)),
      },
      ...normalizedBundle.sources
        .slice()
        .sort((a, b) => a.contentHash.localeCompare(b.contentHash))
        .map((source) => ({
          name: `sources/${source.contentHash}`,
          bytes: copyBytes(source.bytes),
        })),
    ];
    if (entries.length > RETICLE_CONTAINER_MAX_ENTRIES) {
      return { status: 'INVALID', error: 'Container entry count exceeds the supported bound.' };
    }
    const metadataEntries = entries.slice(0, 2);
    const sourceEntries = entries.slice(2);
    const totalSourceBytes = sourceEntries.reduce((total, entry) => total + entry.bytes.byteLength, 0);
    if (
      metadataEntries.some((entry) => entry.bytes.byteLength > RETICLE_CONTAINER_MAX_METADATA_ENTRY_BYTES) ||
      sourceEntries.some((entry) => entry.bytes.byteLength > RETICLE_CONTAINER_MAX_SOURCE_BYTES) ||
      totalSourceBytes > RETICLE_CONTAINER_MAX_TOTAL_SOURCE_BYTES
    ) {
      return { status: 'INVALID', error: 'Container entry bytes exceed the supported bounds.' };
    }
    const containerBytes = encodeStoredZip(entries);
    const containerSha256 = await hashBytes(containerBytes);
    return { status: 'COMPLETE', containerBytes, containerSha256, logicalBundle: normalizedBundle };
  } catch (error) {
    return {
      status: 'INVALID',
      error: error instanceof Error ? error.message : 'Container encoding failed.',
    };
  }
}

export async function exportReticleContainer(
  spec: ProjectSpec,
  sourceStore: PortableEvidenceSourceStore
): Promise<ReticleContainerEncoding> {
  const logical = await exportPortableBundle(spec, sourceStore);
  if (logical.status !== 'COMPLETE' || !logical.bundle) {
    return {
      status: logical.status,
      issues: logical.issues,
      error: logical.error,
    };
  }
  return encodeReticleContainer(logical.bundle);
}

export async function decodeReticleContainer(
  input: ArrayBuffer | Uint8Array
): Promise<ReticleContainerDecoding> {
  if (input.byteLength < ZIP_END_SIZE || input.byteLength > RETICLE_CONTAINER_MAX_BYTES) {
    return invalidContainer('Container size is outside supported bounds.');
  }
  const containerBytes = toArrayBuffer(copyBytes(input));
  const parsed = parseZip(containerBytes);
  if (parsed.error) return invalidContainer(parsed.error);
  const manifestEntry = parsed.entries.find((entry) => entry.name === 'manifest.json');
  const projectSpecEntry = parsed.entries.find((entry) => entry.name === 'project-spec.json');
  if (!manifestEntry || !projectSpecEntry)
    return invalidContainer('Container is missing required JSON entries.');
  const manifest = parseJsonEntry(manifestEntry);
  const projectSpec = parseJsonEntry(projectSpecEntry);
  if (
    !manifest ||
    !projectSpec ||
    typeof manifest !== 'object' ||
    typeof projectSpec !== 'object'
  ) {
    return invalidContainer('Container JSON entries are invalid.');
  }
  const rawSources = Array.isArray((manifest as Record<string, unknown>).sources)
    ? ((manifest as Record<string, unknown>).sources as unknown[])
    : [];
  const sourceEntries = parsed.entries.filter((entry) => entry.name.startsWith('sources/'));
  if (rawSources.length !== sourceEntries.length)
    return invalidContainer('Manifest/source entry closure does not match.');
  const sources = sourceEntries.map((entry) => {
    const contentHash = entry.name.slice('sources/'.length);
    const descriptor = rawSources.find(
      (source): source is Record<string, unknown> =>
        typeof source === 'object' &&
        source !== null &&
        !Array.isArray(source) &&
        (source as Record<string, unknown>).contentHash === contentHash
    );
    return descriptor
      ? {
          ...descriptor,
          contentHash,
          bytes: toArrayBuffer(entry.bytes),
        }
      : null;
  });
  if (sources.some((source) => source === null))
    return invalidContainer('Source path/hash does not match the manifest.');
  const logical: ReticlePortableBundle = {
    manifest: manifest as ReticlePortableBundle['manifest'],
    projectSpec: projectSpec as ProjectSpec,
    sources: sources as ReticlePortableBundle['sources'],
  };
  const validation = await validatePortableBundle(logical);
  if (!validation.valid || !validation.manifest || !validation.projectSpec || !validation.sources) {
    return invalidContainer(`C5A logical bundle validation failed: ${validation.errors.join(' ')}`);
  }
  const normalizedBundle: ReticlePortableBundle = {
    manifest: validation.manifest,
    projectSpec: validation.projectSpec,
    sources: validation.sources,
  };
  const decodedManifest = decodeUtf8(manifestEntry.bytes);
  const decodedProjectSpec = decodeUtf8(projectSpecEntry.bytes);
  if (
    decodedManifest !== serializePortableBundleManifest(normalizedBundle.manifest) ||
    decodedProjectSpec !== stableStringify(normalizedBundle.projectSpec)
  ) {
    return invalidContainer('Container JSON entries are not canonical C5A serialization.');
  }
  return {
    status: 'VALID',
    containerBytes,
    containerSha256: await hashBytes(containerBytes),
    logicalBundle: normalizedBundle,
  };
}

export async function importReticleContainer(
  input: ArrayBuffer | Uint8Array,
  options: { sourceStore: PortableEvidenceSourceStore; projectStore: PortableProjectSpecStore }
): Promise<PortableBundleImportResult & { containerSha256?: string }> {
  const decoded = await decodeReticleContainer(input);
  if (decoded.status !== 'VALID' || !decoded.logicalBundle) {
    return { status: 'INVALID', errors: [decoded.error ?? 'Container is invalid.'] };
  }
  const imported = await importPortableBundle(decoded.logicalBundle, options);
  return { ...imported, containerSha256: decoded.containerSha256 };
}
