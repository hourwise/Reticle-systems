import type {
  EvidenceItem,
  ImageAspectRatio,
  ImageExtractionResult,
  ImageFileFormat,
} from '../../project-spec/src/index';

export const IMAGE_EXTRACTION_VERSION = '1.0.0';
export const IMAGE_EXTRACTION_MAX_PALETTE_SIZE = 6;
export const IMAGE_EXTRACTION_MAX_SAMPLED_PIXELS = 4096;
export const IMAGE_EXTRACTION_MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const IMAGE_EXTRACTION_MAX_PIXELS = 4_000_000;
export const IMAGE_EXTRACTION_MAX_SCANLINE_BYTES = 16 * 1024 * 1024;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const TRANSPARENT_BACKGROUND = 255;

export interface ImageExtractionContext {
  evidenceId: string;
  sourceContentHash: string;
}

interface ParsedPng {
  width: number;
  height: number;
  bitDepth: number;
  colourType: number;
  interlaceMethod: number;
  palette?: Uint8Array;
  transparency?: Uint8Array;
  idat: Uint8Array[];
}

interface ColourBucket {
  key: number;
  count: number;
  red: number;
  green: number;
  blue: number;
}

class MalformedImageError extends Error {}
class UnsupportedImageError extends Error {}

function asBytes(input: ArrayBuffer | Uint8Array): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

function detectImageFormat(bytes: Uint8Array): ImageFileFormat {
  if (
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((value, index) => bytes[index] === value)
  ) {
    return 'PNG';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'WEBP';
  }
  return 'UNKNOWN';
}

function baseResult(
  context: ImageExtractionContext,
  format: ImageFileFormat,
  byteSize: number,
  status: ImageExtractionResult['status']
): ImageExtractionResult {
  return {
    evidenceId: context.evidenceId.trim(),
    authority: 'EXTRACTED',
    extractorVersion: IMAGE_EXTRACTION_VERSION,
    sourceContentHash: context.sourceContentHash.trim().toLowerCase(),
    format,
    byteSize,
    palette: [],
    status,
    warnings: [],
  };
}

function failedResult(
  context: ImageExtractionContext,
  format: ImageFileFormat,
  byteSize: number,
  error: string
): ImageExtractionResult {
  return { ...baseResult(context, format, byteSize, 'FAILED'), error };
}

function unsupportedResult(
  context: ImageExtractionContext,
  format: ImageFileFormat,
  byteSize: number,
  error: string
): ImageExtractionResult {
  return { ...baseResult(context, format, byteSize, 'UNSUPPORTED'), error };
}

function readUint32(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 4 > bytes.length) throw new MalformedImageError();
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint16(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 2 > bytes.length) throw new MalformedImageError();
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function crc32(type: string, data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < type.length; index += 1) {
    crc ^= type.charCodeAt(index);
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  for (const value of data) {
    crc ^= value;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function parsePng(bytes: Uint8Array): ParsedPng {
  if (
    bytes.length < PNG_SIGNATURE.length ||
    !PNG_SIGNATURE.every((value, index) => bytes[index] === value)
  ) {
    throw new MalformedImageError();
  }

  let offset = PNG_SIGNATURE.length;
  let header: ParsedPng | null = null;
  let sawIend = false;
  let sawPalette = false;
  const idat: Uint8Array[] = [];

  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) throw new MalformedImageError();
    const length = readUint32(bytes, offset);
    offset += 4;
    if (length > bytes.length - offset - 8) throw new MalformedImageError();
    const type = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    offset += 4;
    const data = bytes.slice(offset, offset + length);
    offset += length;
    const expectedCrc = readUint32(bytes, offset);
    offset += 4;
    if (crc32(type, data) !== expectedCrc) throw new MalformedImageError();

    if (!header && type !== 'IHDR') throw new MalformedImageError();
    if (type === 'IHDR') {
      if (header || length !== 13) throw new MalformedImageError();
      header = {
        width: readUint32(data, 0),
        height: readUint32(data, 4),
        bitDepth: data[8],
        colourType: data[9],
        interlaceMethod: data[12],
        idat,
      };
      if (header.width === 0 || header.height === 0 || data[10] !== 0 || data[11] !== 0) {
        throw new MalformedImageError();
      }
    } else if (type === 'PLTE') {
      if (!header || sawPalette || length === 0 || length % 3 !== 0 || length > 768) {
        throw new MalformedImageError();
      }
      header.palette = data;
      sawPalette = true;
    } else if (type === 'tRNS') {
      if (!header || header.transparency) throw new MalformedImageError();
      header.transparency = data;
    } else if (type === 'IDAT') {
      if (!header || sawIend) throw new MalformedImageError();
      idat.push(data);
    } else if (type === 'IEND') {
      if (!header || length !== 0 || sawIend) throw new MalformedImageError();
      sawIend = true;
      if (offset !== bytes.length) throw new MalformedImageError();
      break;
    }
  }

  if (!header || !sawIend || idat.length === 0) throw new MalformedImageError();
  return header;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

async function inflatePngData(compressed: Uint8Array, expectedLength: number): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new UnsupportedImageError('PNG decoding requires the local platform deflate decoder.');
  }

  const sourceBuffer = compressed.buffer.slice(
    compressed.byteOffset,
    compressed.byteOffset + compressed.byteLength
  ) as ArrayBuffer;
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(sourceBuffer));
      controller.close();
    },
  });
  const decoder = new DecompressionStream('deflate') as unknown as TransformStream<
    Uint8Array,
    Uint8Array
  >;
  const stream = source.pipeThrough(decoder);
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      const chunk = next.value;
      total += chunk.byteLength;
      if (total > expectedLength) throw new MalformedImageError();
      chunks.push(chunk);
    }
  } catch (cause) {
    if (cause instanceof UnsupportedImageError || cause instanceof MalformedImageError) throw cause;
    throw new MalformedImageError();
  } finally {
    reader.releaseLock();
  }
  if (total !== expectedLength) throw new MalformedImageError();
  return concatBytes(chunks);
}

function paeth(left: number, above: number, upperLeft: number): number {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const upperLeftDistance = Math.abs(estimate - upperLeft);
  if (leftDistance <= aboveDistance && leftDistance <= upperLeftDistance) return left;
  if (aboveDistance <= upperLeftDistance) return above;
  return upperLeft;
}

function unfilterRow(
  encoded: Uint8Array,
  previous: Uint8Array,
  bytesPerPixel: number,
  filter: number
): Uint8Array {
  if (filter > 4) throw new MalformedImageError();
  const row = new Uint8Array(encoded.length);
  for (let index = 0; index < encoded.length; index += 1) {
    const left = index >= bytesPerPixel ? row[index - bytesPerPixel] : 0;
    const above = previous[index] ?? 0;
    const upperLeft = index >= bytesPerPixel ? (previous[index - bytesPerPixel] ?? 0) : 0;
    const predictor =
      filter === 0
        ? 0
        : filter === 1
          ? left
          : filter === 2
            ? above
            : filter === 3
              ? Math.floor((left + above) / 2)
              : paeth(left, above, upperLeft);
    row[index] = (encoded[index] + predictor) & 0xff;
  }
  return row;
}

function aspectRatio(width: number, height: number): ImageAspectRatio {
  let left = width;
  let right = height;
  while (right !== 0) {
    const remainder = left % right;
    left = right;
    right = remainder;
  }
  return { numerator: width / left, denominator: height / left };
}

function rgbaAt(row: Uint8Array, column: number, png: ParsedPng): [number, number, number, number] {
  const palette = png.palette;
  const transparency = png.transparency;
  if (png.colourType === 0) {
    const grey = row[column];
    const alpha =
      transparency && transparency.length >= 2 && grey === readUint16(transparency, 0) ? 0 : 255;
    return [grey, grey, grey, alpha];
  }
  if (png.colourType === 2) {
    const offset = column * 3;
    const red = row[offset];
    const green = row[offset + 1];
    const blue = row[offset + 2];
    const transparent =
      transparency &&
      transparency.length >= 6 &&
      red === readUint16(transparency, 0) &&
      green === readUint16(transparency, 2) &&
      blue === readUint16(transparency, 4);
    return [red, green, blue, transparent ? 0 : 255];
  }
  if (png.colourType === 3) {
    if (!palette) throw new MalformedImageError();
    const paletteIndex = row[column];
    const offset = paletteIndex * 3;
    if (offset + 2 >= palette.length) throw new MalformedImageError();
    return [
      palette[offset],
      palette[offset + 1],
      palette[offset + 2],
      transparency?.[paletteIndex] ?? 255,
    ];
  }
  if (png.colourType === 4) {
    const offset = column * 2;
    const grey = row[offset];
    return [grey, grey, grey, row[offset + 1]];
  }
  const offset = column * 4;
  return [row[offset], row[offset + 1], row[offset + 2], row[offset + 3]];
}

function compositeChannel(channel: number, alpha: number): number {
  if (alpha === 255) return channel;
  return Math.floor((channel * alpha + TRANSPARENT_BACKGROUND * (255 - alpha) + 127) / 255);
}

function addSample(
  bucketMap: Map<number, ColourBucket>,
  red: number,
  green: number,
  blue: number
): void {
  const key = (red >> 3) * 1024 + (green >> 3) * 32 + (blue >> 3);
  const existing = bucketMap.get(key);
  if (existing) {
    existing.count += 1;
    existing.red += red;
    existing.green += green;
    existing.blue += blue;
    return;
  }
  bucketMap.set(key, { key, count: 1, red, green, blue });
}

function hexChannel(value: number): string {
  return value.toString(16).padStart(2, '0').toUpperCase();
}

function paletteFromBuckets(bucketMap: Map<number, ColourBucket>): string[] {
  return [...bucketMap.values()]
    .sort((left, right) => right.count - left.count || left.key - right.key)
    .slice(0, IMAGE_EXTRACTION_MAX_PALETTE_SIZE)
    .map(
      (bucket) =>
        `#${hexChannel(Math.round(bucket.red / bucket.count))}${hexChannel(
          Math.round(bucket.green / bucket.count)
        )}${hexChannel(Math.round(bucket.blue / bucket.count))}`
    );
}

async function extractPngFacts(
  bytes: Uint8Array,
  context: ImageExtractionContext
): Promise<ImageExtractionResult> {
  const png = parsePng(bytes);
  if (png.bitDepth !== 8) {
    throw new UnsupportedImageError('Only 8-bit PNG colour data is supported by this extractor.');
  }
  if (png.interlaceMethod !== 0) {
    throw new UnsupportedImageError('Interlaced PNG data is not supported by this extractor.');
  }
  if (![0, 2, 3, 4, 6].includes(png.colourType)) {
    throw new UnsupportedImageError('This PNG colour mode is not supported by this extractor.');
  }
  if (png.colourType === 3 && !png.palette) {
    throw new MalformedImageError();
  }

  const channels =
    png.colourType === 0
      ? 1
      : png.colourType === 2
        ? 3
        : png.colourType === 3
          ? 1
          : png.colourType === 4
            ? 2
            : 4;
  const totalPixels = png.width * png.height;
  const rowBytes = png.width * channels;
  if (totalPixels > IMAGE_EXTRACTION_MAX_PIXELS || rowBytes > IMAGE_EXTRACTION_MAX_SCANLINE_BYTES) {
    throw new UnsupportedImageError('Image dimensions exceed the deterministic extraction bound.');
  }
  const expectedInflatedLength = (rowBytes + 1) * png.height;
  const inflated = await inflatePngData(concatBytes(png.idat), expectedInflatedLength);
  const sampleCount = Math.min(totalPixels, IMAGE_EXTRACTION_MAX_SAMPLED_PIXELS);
  const samplesByRow = new Map<number, number[]>();
  for (let index = 0; index < sampleCount; index += 1) {
    const pixelIndex = Math.floor((index * totalPixels) / sampleCount);
    const row = Math.floor(pixelIndex / png.width);
    const column = pixelIndex % png.width;
    samplesByRow.set(row, [...(samplesByRow.get(row) ?? []), column]);
  }

  const bucketMap = new Map<number, ColourBucket>();
  let offset = 0;
  let previous: Uint8Array<ArrayBufferLike> = new Uint8Array(rowBytes);
  for (let rowIndex = 0; rowIndex < png.height; rowIndex += 1) {
    const filter = inflated[offset];
    const encoded = inflated.slice(offset + 1, offset + 1 + rowBytes);
    offset += rowBytes + 1;
    const row = unfilterRow(encoded, previous, channels, filter);
    for (const column of samplesByRow.get(rowIndex) ?? []) {
      const [red, green, blue, alpha] = rgbaAt(row, column, png);
      if (alpha === 0) continue;
      addSample(
        bucketMap,
        compositeChannel(red, alpha),
        compositeChannel(green, alpha),
        compositeChannel(blue, alpha)
      );
    }
    previous = row;
  }

  const result: ImageExtractionResult = {
    ...baseResult(context, 'PNG', bytes.byteLength, 'EXTRACTED'),
    width: png.width,
    height: png.height,
    aspectRatio: aspectRatio(png.width, png.height),
    palette: paletteFromBuckets(bucketMap),
  };
  if (sampleCount < totalPixels) {
    result.warnings.push(`Palette sampled from ${sampleCount} of ${totalPixels} pixels.`);
  }
  if (result.palette.length === 0) {
    result.warnings.push('No visible pixels were available for palette extraction.');
  }
  return result;
}

/**
 * Extract only observable image facts. Unsupported or malformed input returns
 * a stable failure result so the caller can retain the underlying evidence.
 */
export async function extractImageFacts(
  input: ArrayBuffer | Uint8Array,
  context: ImageExtractionContext
): Promise<ImageExtractionResult> {
  const bytes = asBytes(input);
  const format = detectImageFormat(bytes);
  if (!context.evidenceId.trim() || !context.sourceContentHash.trim()) {
    return failedResult(
      context,
      format,
      bytes.byteLength,
      'Image extraction requires an evidence ID and content hash.'
    );
  }
  if (bytes.byteLength === 0) {
    return failedResult(context, format, 0, 'Image data is empty.');
  }
  if (bytes.byteLength > IMAGE_EXTRACTION_MAX_INPUT_BYTES) {
    return failedResult(
      context,
      format,
      bytes.byteLength,
      'Image data exceeds the extraction byte limit.'
    );
  }
  if (format === 'JPEG' || format === 'WEBP') {
    return unsupportedResult(
      context,
      format,
      bytes.byteLength,
      `${format} is recognized but has no bundled deterministic decoder in extractor ${IMAGE_EXTRACTION_VERSION}.`
    );
  }
  if (format !== 'PNG') {
    return unsupportedResult(
      context,
      format,
      bytes.byteLength,
      `Image format is not supported by extractor ${IMAGE_EXTRACTION_VERSION}.`
    );
  }

  try {
    return await extractPngFacts(bytes, context);
  } catch (cause) {
    if (cause instanceof UnsupportedImageError) {
      return unsupportedResult(context, format, bytes.byteLength, cause.message);
    }
    return failedResult(
      context,
      format,
      bytes.byteLength,
      'PNG data is malformed or could not be decoded safely.'
    );
  }
}

export async function extractImageFactsForEvidence(
  evidence: Pick<EvidenceItem, 'id' | 'hash'>,
  input: ArrayBuffer | Uint8Array
): Promise<ImageExtractionResult> {
  return extractImageFacts(input, {
    evidenceId: evidence.id,
    sourceContentHash: evidence.hash,
  });
}

export function imageExtractionFailureMessage(
  imageFacts: Pick<ImageExtractionResult, 'status' | 'error'> | undefined
): string | null {
  if (!imageFacts || imageFacts.status === 'EXTRACTED') return null;
  return (
    imageFacts.error ?? 'The image was saved, but its observable facts could not be extracted.'
  );
}

/** Attach derived facts without changing identity, source hash, or classification. */
export function attachImageExtraction(
  evidence: EvidenceItem,
  extraction: ImageExtractionResult
): EvidenceItem {
  if (extraction.evidenceId !== evidence.id || extraction.sourceContentHash !== evidence.hash) {
    throw new Error('Image extraction does not belong to this evidence item.');
  }
  if (extraction.authority !== 'EXTRACTED') {
    throw new Error('Image extraction must remain EXTRACTED authority.');
  }
  return { ...evidence, imageFacts: extraction };
}
