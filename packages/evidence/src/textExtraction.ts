import { normalizeColourValue } from './colourParsing';
import type {
  EvidenceItem,
  TextCodeBlockFact,
  TextColourCodeFact,
  TextEvidenceFormat,
  TextExtractionResult,
  TextHeadingFact,
  TextListFact,
  TextUrlFact,
} from '../../project-spec/src/index';

export const TEXT_EXTRACTION_VERSION = '1.0.0';
export const TEXT_EXTRACTION_MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const TEXT_EXTRACTION_MAX_DECODED_CHARACTERS = 2_000_000;
export const TEXT_EXTRACTION_MAX_LINES = 100_000;
export const TEXT_EXTRACTION_MAX_HEADING_RECORDS = 512;
export const TEXT_EXTRACTION_MAX_LIST_RECORDS = 2_048;
export const TEXT_EXTRACTION_MAX_URL_RECORDS = 1_024;
export const TEXT_EXTRACTION_MAX_COLOUR_RECORDS = 1_024;
export const TEXT_EXTRACTION_MAX_CODE_BLOCK_RECORDS = 256;

const WORD_PATTERN = /[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/gu;
const COLOUR_PATTERN = /#[0-9a-f]{3,6}\b|rgb\([^\)\r\n]*\)|hsl\([^\)\r\n]*\)/gi;
const MARKDOWN_LINK_PATTERN =
  /\[([^\]\r\n]*)\]\(\s*(https?:\/\/[^\s\)<>"']+)(?:\s+["'][^\)\r\n]*["'])?\s*\)/gi;
const PLAIN_URL_PATTERN = /https?:\/\/[^\s<>["'(){}]+/gi;

export interface TextExtractionContext {
  evidenceId: string;
  sourceContentHash: string;
  format: TextEvidenceFormat;
}

interface SourceLine {
  text: string;
  line: number;
  startOffset: number;
  endOffset: number;
}

interface CodeRange {
  startOffset: number;
  endOffset: number;
}

interface MarkdownStructure {
  headings: TextHeadingFact[];
  lists: TextListFact[];
  codeBlocks: TextCodeBlockFact[];
  codeRanges: CodeRange[];
}

class TextBoundsError extends Error {}
class MalformedTextError extends Error {}
class UnsupportedTextError extends Error {}

function asBytes(input: ArrayBuffer | Uint8Array): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

function baseResult(
  context: TextExtractionContext,
  format: TextEvidenceFormat,
  byteSize: number,
  status: TextExtractionResult['status']
): TextExtractionResult {
  return {
    evidenceId: context.evidenceId.trim(),
    authority: 'EXTRACTED',
    extractorVersion: TEXT_EXTRACTION_VERSION,
    sourceContentHash: context.sourceContentHash.trim().toLowerCase(),
    format,
    byteSize,
    encoding: 'UTF-8',
    lineCount: 0,
    nonEmptyLineCount: 0,
    characterCount: 0,
    wordCount: 0,
    headings: [],
    lists: [],
    urls: [],
    colourCodes: [],
    codeBlocks: [],
    status,
    warnings: [],
  };
}

function failedResult(
  context: TextExtractionContext,
  format: TextEvidenceFormat,
  byteSize: number,
  error: string
): TextExtractionResult {
  return { ...baseResult(context, format, byteSize, 'FAILED'), error };
}

function unsupportedResult(
  context: TextExtractionContext,
  format: TextEvidenceFormat,
  byteSize: number,
  error: string
): TextExtractionResult {
  return { ...baseResult(context, format, byteSize, 'UNSUPPORTED'), error };
}

function appendBounded<T>(items: T[], item: T, maximum: number): void {
  if (items.length >= maximum) throw new TextBoundsError();
  items.push(item);
}

function normalizeLineEndings(decoded: string): string {
  return decoded.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function decodeUtf8(bytes: Uint8Array): {
  text: string;
  bomRemoved: boolean;
  lineEndingsNormalized: boolean;
} {
  if (typeof TextDecoder === 'undefined') {
    throw new UnsupportedTextError('UTF-8 decoding is not available on this local platform.');
  }
  let decoded: string;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new MalformedTextError();
  }
  const bomRemoved = decoded.startsWith('\ufeff');
  if (bomRemoved) decoded = decoded.slice(1);
  const lineEndingsNormalized = /\r/.test(decoded);
  if (decoded.length > TEXT_EXTRACTION_MAX_DECODED_CHARACTERS) {
    throw new TextBoundsError();
  }
  return { text: normalizeLineEndings(decoded), bomRemoved, lineEndingsNormalized };
}

/** Decode the same normalized UTF-8 coordinate text used by text extraction. */
export function decodeNormalizedText(input: ArrayBuffer | Uint8Array): string {
  return decodeUtf8(asBytes(input)).text;
}

function sourceLines(text: string): SourceLine[] {
  if (text.length === 0) return [];
  let lineCount = 1;
  for (const character of text) {
    if (character === '\n') lineCount += 1;
  }
  if (lineCount > TEXT_EXTRACTION_MAX_LINES) throw new TextBoundsError();

  const lines = text.split('\n');
  let offset = 0;
  return lines.map((line, index) => {
    const sourceLine = {
      text: line,
      line: index + 1,
      startOffset: offset,
      endOffset: offset + line.length,
    };
    offset += line.length + 1;
    return sourceLine;
  });
}

function lineNumberAt(lines: SourceLine[], offset: number): number {
  let low = 0;
  let high = lines.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const candidate = lines[middle];
    if (offset < candidate.startOffset) {
      high = middle - 1;
    } else if (offset > candidate.endOffset) {
      low = middle + 1;
    } else {
      return candidate.line;
    }
  }
  return lines.length > 0 ? lines[lines.length - 1].line : 1;
}

function isInsideCode(offset: number, ranges: CodeRange[]): boolean {
  return ranges.some((range) => offset >= range.startOffset && offset < range.endOffset);
}

function parseMarkdown(lines: SourceLine[]): MarkdownStructure {
  const headings: TextHeadingFact[] = [];
  const lists: TextListFact[] = [];
  const codeBlocks: TextCodeBlockFact[] = [];
  const codeRanges: CodeRange[] = [];
  let activeFence: {
    marker: '`' | '~';
    length: number;
    language: string | null;
    line: number;
    startOffset: number;
  } | null = null;

  for (const sourceLine of lines) {
    const fence = sourceLine.text.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (activeFence) {
      const closingFence = new RegExp(
        `^ {0,3}${activeFence.marker}{${activeFence.length},}[ \\t]*$`
      );
      if (closingFence.test(sourceLine.text)) {
        appendBounded(
          codeBlocks,
          {
            language: activeFence.language,
            line: activeFence.line,
            startOffset: activeFence.startOffset,
            endOffset: sourceLine.endOffset,
          },
          TEXT_EXTRACTION_MAX_CODE_BLOCK_RECORDS
        );
        codeRanges.push({
          startOffset: activeFence.startOffset,
          endOffset: sourceLine.endOffset,
        });
        activeFence = null;
      }
      continue;
    }

    if (fence) {
      activeFence = {
        marker: fence[1][0] as '`' | '~',
        length: fence[1].length,
        language: fence[2].trim() || null,
        line: sourceLine.line,
        startOffset: sourceLine.startOffset,
      };
      continue;
    }

    const heading = sourceLine.text.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*?)|[ \t]*)$/);
    if (heading) {
      const text = (heading[2] ?? '')
        .trim()
        .replace(/[ \t]+#+[ \t]*$/, '')
        .trim();
      appendBounded(
        headings,
        {
          level: heading[1].length,
          text,
          line: sourceLine.line,
          startOffset: sourceLine.startOffset,
          endOffset: sourceLine.endOffset,
        },
        TEXT_EXTRACTION_MAX_HEADING_RECORDS
      );
      continue;
    }

    const unordered = sourceLine.text.match(/^ {0,3}([-+*])(?:[ \t]+(.*)|[ \t]*)$/);
    if (unordered) {
      appendBounded(
        lists,
        {
          kind: 'UNORDERED',
          marker: unordered[1],
          text: (unordered[2] ?? '').trim(),
          line: sourceLine.line,
          startOffset: sourceLine.startOffset,
          endOffset: sourceLine.endOffset,
        },
        TEXT_EXTRACTION_MAX_LIST_RECORDS
      );
      continue;
    }

    const ordered = sourceLine.text.match(/^ {0,3}(\d+\.)(?:[ \t]+(.*)|[ \t]*)$/);
    if (ordered) {
      appendBounded(
        lists,
        {
          kind: 'ORDERED',
          marker: ordered[1],
          text: (ordered[2] ?? '').trim(),
          line: sourceLine.line,
          startOffset: sourceLine.startOffset,
          endOffset: sourceLine.endOffset,
        },
        TEXT_EXTRACTION_MAX_LIST_RECORDS
      );
    }
  }

  if (activeFence) throw new MalformedTextError();
  return { headings, lists, codeBlocks, codeRanges };
}

function trimUrl(raw: string): string {
  return raw.replace(/[.,;:!?]+$/g, '');
}

function extractUrls(
  text: string,
  lines: SourceLine[],
  format: TextEvidenceFormat,
  codeRanges: CodeRange[]
): TextUrlFact[] {
  const urls: TextUrlFact[] = [];
  const markdownRanges: CodeRange[] = [];
  if (format === 'MARKDOWN') {
    for (const match of text.matchAll(MARKDOWN_LINK_PATTERN)) {
      const startOffset = match.index ?? 0;
      if (isInsideCode(startOffset, codeRanges)) continue;
      const url = trimUrl(match[2]);
      if (!url) continue;
      const endOffset = startOffset + match[0].length;
      appendBounded(
        urls,
        {
          source: 'MARKDOWN_LINK',
          url,
          surfaceText: match[1],
          line: lineNumberAt(lines, startOffset),
          startOffset,
          endOffset,
        },
        TEXT_EXTRACTION_MAX_URL_RECORDS
      );
      markdownRanges.push({ startOffset, endOffset });
    }
  }

  for (const match of text.matchAll(PLAIN_URL_PATTERN)) {
    const startOffset = match.index ?? 0;
    if (
      format === 'MARKDOWN' &&
      markdownRanges.some(
        (range) => startOffset >= range.startOffset && startOffset < range.endOffset
      )
    ) {
      continue;
    }
    const url = trimUrl(match[0]);
    if (!url) continue;
    const endOffset = startOffset + url.length;
    appendBounded(
      urls,
      {
        source: 'PLAIN',
        url,
        line: lineNumberAt(lines, startOffset),
        startOffset,
        endOffset,
      },
      TEXT_EXTRACTION_MAX_URL_RECORDS
    );
  }

  return urls.sort(
    (left, right) =>
      left.startOffset - right.startOffset ||
      left.endOffset - right.endOffset ||
      left.source.localeCompare(right.source)
  );
}

function colourSyntax(raw: string): TextColourCodeFact['syntax'] {
  const normalized = raw.toLowerCase();
  if (normalized.startsWith('rgb(')) return 'RGB';
  if (normalized.startsWith('hsl(')) return 'HSL';
  return 'HEX';
}

function extractColourCodes(text: string, lines: SourceLine[]): TextColourCodeFact[] {
  const colours: TextColourCodeFact[] = [];
  for (const match of text.matchAll(COLOUR_PATTERN)) {
    const raw = match[0];
    const canonical = normalizeColourValue(raw);
    if (!canonical) continue;
    const startOffset = match.index ?? 0;
    appendBounded(
      colours,
      {
        syntax: colourSyntax(raw),
        raw,
        canonical,
        line: lineNumberAt(lines, startOffset),
        startOffset,
        endOffset: startOffset + raw.length,
      },
      TEXT_EXTRACTION_MAX_COLOUR_RECORDS
    );
  }
  return colours;
}

function countWords(text: string): number {
  let count = 0;
  for (const _match of text.matchAll(WORD_PATTERN)) count += 1;
  return count;
}

function inferTextFormat(evidence: Pick<EvidenceItem, 'source' | 'metadata'>): TextEvidenceFormat {
  const mimeType = typeof evidence.metadata.mimeType === 'string' ? evidence.metadata.mimeType : '';
  const source = evidence.source.toLowerCase();
  if (mimeType.startsWith('text/markdown') || /\.(md|markdown)$/.test(source)) return 'MARKDOWN';
  if (mimeType.startsWith('text/plain') || /\.txt$/.test(source)) return 'TEXT';
  if (mimeType.startsWith('text/html') || /\.html?$/.test(source)) return 'HTML';
  return 'UNKNOWN';
}

async function extractSupportedText(
  bytes: Uint8Array,
  context: TextExtractionContext
): Promise<TextExtractionResult> {
  const decoded = decodeUtf8(bytes);
  const text = decoded.text;
  const lines = sourceLines(text);
  const structure =
    context.format === 'MARKDOWN'
      ? parseMarkdown(lines)
      : ({ headings: [], lists: [], codeBlocks: [], codeRanges: [] } satisfies MarkdownStructure);
  const result: TextExtractionResult = {
    ...baseResult(context, context.format, bytes.byteLength, 'EXTRACTED'),
    lineCount: lines.length,
    nonEmptyLineCount: lines.filter((line) => line.text.trim().length > 0).length,
    characterCount: text.length,
    wordCount: countWords(text),
    headings: structure.headings,
    lists: structure.lists,
    urls: extractUrls(text, lines, context.format, structure.codeRanges),
    colourCodes: extractColourCodes(text, lines),
    codeBlocks: structure.codeBlocks,
  };
  if (decoded.bomRemoved) result.warnings.push('UTF-8 BOM removed before structural extraction.');
  if (text.includes('\u0000')) result.warnings.push('NUL character present in decoded text.');
  if (decoded.lineEndingsNormalized) {
    result.warnings.push('Line endings normalized to LF before structural extraction.');
  }
  return result;
}

/** Extract only local, observable text/document structure facts. */
export async function extractTextFacts(
  input: ArrayBuffer | Uint8Array,
  context: TextExtractionContext
): Promise<TextExtractionResult> {
  const bytes = asBytes(input);
  const format = context.format;
  if (!context.evidenceId.trim() || !context.sourceContentHash.trim()) {
    return failedResult(
      context,
      format,
      bytes.byteLength,
      'Text extraction requires an evidence ID and content hash.'
    );
  }
  if (!['TEXT', 'MARKDOWN', 'HTML', 'UNKNOWN'].includes(format)) {
    return unsupportedResult(context, 'UNKNOWN', bytes.byteLength, 'Text format is not supported.');
  }
  if (bytes.byteLength > TEXT_EXTRACTION_MAX_INPUT_BYTES) {
    return failedResult(
      context,
      format,
      bytes.byteLength,
      'Text data exceeds the extraction byte limit.'
    );
  }
  if (format === 'HTML') {
    return unsupportedResult(
      context,
      format,
      bytes.byteLength,
      `HTML structure extraction is not enabled in extractor ${TEXT_EXTRACTION_VERSION}.`
    );
  }
  if (format === 'UNKNOWN') {
    return unsupportedResult(
      context,
      format,
      bytes.byteLength,
      `Text format is not supported by extractor ${TEXT_EXTRACTION_VERSION}.`
    );
  }
  try {
    return await extractSupportedText(bytes, context);
  } catch (cause) {
    if (cause instanceof UnsupportedTextError) {
      return unsupportedResult(context, format, bytes.byteLength, cause.message);
    }
    if (cause instanceof TextBoundsError) {
      return failedResult(
        context,
        format,
        bytes.byteLength,
        'Text structure exceeds the deterministic extraction bounds.'
      );
    }
    if (cause instanceof MalformedTextError) {
      return failedResult(
        context,
        format,
        bytes.byteLength,
        'Text data is not valid UTF-8 or its Markdown structure is malformed.'
      );
    }
    return failedResult(
      context,
      format,
      bytes.byteLength,
      'Text data could not be extracted safely.'
    );
  }
}

export async function extractTextFactsForEvidence(
  evidence: Pick<EvidenceItem, 'id' | 'hash' | 'source' | 'metadata'>,
  input: ArrayBuffer | Uint8Array,
  format = inferTextFormat(evidence)
): Promise<TextExtractionResult> {
  return extractTextFacts(input, {
    evidenceId: evidence.id,
    sourceContentHash: evidence.hash,
    format,
  });
}

export function textExtractionFailureMessage(
  textFacts: Pick<TextExtractionResult, 'status' | 'error'> | undefined
): string | null {
  if (!textFacts || textFacts.status === 'EXTRACTED') return null;
  return (
    textFacts.error ??
    'The text evidence was saved, but its observable facts could not be extracted.'
  );
}

/** Attach derived text facts without changing identity, source hash, or classification. */
export function attachTextExtraction(
  evidence: EvidenceItem,
  extraction: TextExtractionResult
): EvidenceItem {
  if (extraction.evidenceId !== evidence.id || extraction.sourceContentHash !== evidence.hash) {
    throw new Error('Text extraction does not belong to this evidence item.');
  }
  if (extraction.authority !== 'EXTRACTED') {
    throw new Error('Text extraction must remain EXTRACTED authority.');
  }
  return { ...evidence, textFacts: extraction };
}
