import { normalizeColourValue } from './colourParsing';
import type {
  EvidenceItem,
  HtmlAriaRoleFact,
  HtmlButtonFact,
  HtmlColourLiteralFact,
  HtmlControlFact,
  HtmlControlTag,
  HtmlExtractionResult,
  HtmlFormFact,
  HtmlHeadingFact,
  HtmlLandmarkFact,
  HtmlLandmarkTag,
  HtmlLinkFact,
  HtmlLinkKind,
  HtmlMediaFact,
  HtmlMediaTag,
  HtmlScriptFact,
  HtmlStylesheetFact,
  HtmlStructuralCounts,
} from '../../project-spec/src/index';

export const HTML_EXTRACTION_VERSION = '1.0.0';
export const HTML_EXTRACTION_MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const HTML_EXTRACTION_MAX_DECODED_CHARACTERS = 2_000_000;
export const HTML_EXTRACTION_MAX_ELEMENTS = 100_000;
export const HTML_EXTRACTION_MAX_HEADING_RECORDS = 512;
export const HTML_EXTRACTION_MAX_LINK_RECORDS = 2_048;
export const HTML_EXTRACTION_MAX_MEDIA_RECORDS = 1_024;
export const HTML_EXTRACTION_MAX_FORM_RECORDS = 256;
export const HTML_EXTRACTION_MAX_CONTROL_RECORDS = 2_048;
export const HTML_EXTRACTION_MAX_SCRIPT_RECORDS = 256;
export const HTML_EXTRACTION_MAX_STYLESHEET_RECORDS = 256;
export const HTML_EXTRACTION_MAX_STYLE_BLOCKS = 256;
export const HTML_EXTRACTION_MAX_COLOUR_RECORDS = 1_024;
export const HTML_EXTRACTION_MAX_ARIA_ROLE_RECORDS = 1_024;
export const HTML_EXTRACTION_MAX_LANDMARK_RECORDS = 1_024;
export const HTML_EXTRACTION_MAX_ATTRIBUTE_LENGTH = 4_096;

export interface HtmlExtractionContext {
  evidenceId: string;
  sourceContentHash: string;
}

const COLOUR_PATTERN = /#[0-9a-f]{3,6}\b|rgb\([^)\r\n]*\)|hsl\([^)]*\)/gi;
const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);
const LANDMARK_TAGS = new Set(['header', 'nav', 'main', 'section', 'article', 'aside', 'footer']);
const CONTROL_TAGS = new Set(['input', 'textarea', 'select', 'button']);
const MEDIA_TAGS = new Set(['img', 'picture', 'source', 'video', 'audio']);
const RAW_TEXT_TAGS = new Set(['script', 'style']);

class HtmlBoundsError extends Error {}
class HtmlMalformedError extends Error {}
class HtmlUnsupportedError extends Error {}

interface HtmlAttribute {
  value?: string;
}

interface HtmlNode {
  tag: string;
  attrs: Map<string, HtmlAttribute>;
  order: number;
  textParts: string[];
  headingIndex?: number;
  linkIndex?: number;
  mediaIndex?: number;
  formIndex?: number;
  controlIndex?: number;
  buttonIndex?: number;
}

interface HtmlParseResult {
  doctypePresent: boolean;
  title?: string;
  lang?: string;
  metaCharset?: string;
  metaViewport?: string;
  metaDescription?: string;
  canonicalLinkHref?: string;
  baseHref?: string;
  counts: HtmlStructuralCounts;
  headings: HtmlHeadingFact[];
  landmarks: HtmlLandmarkFact[];
  ariaRoles: HtmlAriaRoleFact[];
  links: HtmlLinkFact[];
  media: HtmlMediaFact[];
  forms: HtmlFormFact[];
  controls: HtmlControlFact[];
  buttons: HtmlButtonFact[];
  scripts: HtmlScriptFact[];
  stylesheets: HtmlStylesheetFact[];
  styleBlockCount: number;
  colourLiterals: HtmlColourLiteralFact[];
  warnings: string[];
}

function asBytes(input: ArrayBuffer | Uint8Array): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

function emptyCounts(): HtmlStructuralCounts {
  return {
    elements: 0,
    headings: 0,
    links: 0,
    media: 0,
    forms: 0,
    controls: 0,
    buttons: 0,
    scripts: 0,
    stylesheets: 0,
    styleBlocks: 0,
    landmarks: 0,
    classAttributes: 0,
    idAttributes: 0,
    eventHandlerAttributes: 0,
  };
}

function baseResult(
  context: HtmlExtractionContext,
  byteSize: number,
  status: HtmlExtractionResult['status']
): HtmlExtractionResult {
  return {
    evidenceId: context.evidenceId.trim(),
    authority: 'EXTRACTED',
    extractorVersion: HTML_EXTRACTION_VERSION,
    sourceContentHash: context.sourceContentHash.trim().toLowerCase(),
    format: 'HTML',
    byteSize,
    encoding: 'UTF-8',
    doctypePresent: false,
    counts: emptyCounts(),
    headings: [],
    landmarks: [],
    ariaRoles: [],
    links: [],
    media: [],
    forms: [],
    controls: [],
    buttons: [],
    scripts: [],
    stylesheets: [],
    styleBlockCount: 0,
    colourLiterals: [],
    status,
    warnings: [],
  };
}

function failedResult(
  context: HtmlExtractionContext,
  byteSize: number,
  error: string
): HtmlExtractionResult {
  return { ...baseResult(context, byteSize, 'FAILED'), error };
}

function unsupportedResult(
  context: HtmlExtractionContext,
  byteSize: number,
  error: string
): HtmlExtractionResult {
  return { ...baseResult(context, byteSize, 'UNSUPPORTED'), error };
}

function appendBounded<T>(items: T[], item: T, maximum: number): number {
  if (items.length >= maximum) throw new HtmlBoundsError();
  items.push(item);
  return items.length - 1;
}

function compactText(value: string): string {
  return value.replace(/\s+/gu, ' ').trim();
}

function decodeUtf8(bytes: Uint8Array): { text: string; warnings: string[] } {
  if (typeof TextDecoder === 'undefined') {
    throw new HtmlUnsupportedError('UTF-8 decoding is not available on this local platform.');
  }
  let decoded: string;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new HtmlMalformedError();
  }
  const warnings: string[] = [];
  if (decoded.startsWith('\ufeff')) {
    decoded = decoded.slice(1);
    warnings.push('UTF-8 BOM removed before HTML parsing.');
  }
  if (/\r/.test(decoded)) {
    decoded = decoded.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    warnings.push('Line endings normalized to LF before HTML parsing.');
  }
  if (decoded.length > HTML_EXTRACTION_MAX_DECODED_CHARACTERS) {
    throw new HtmlBoundsError();
  }
  return { text: decoded, warnings };
}

function isNameCharacter(character: string): boolean {
  return /[A-Za-z0-9:_-]/.test(character);
}

function readName(
  source: string,
  start: number,
  end: number
): { name: string; next: number } | null {
  let cursor = start;
  while (cursor < end && /\s/.test(source[cursor])) cursor += 1;
  if (cursor >= end || !/[A-Za-z]/.test(source[cursor])) return null;
  const nameStart = cursor;
  while (cursor < end && isNameCharacter(source[cursor])) cursor += 1;
  return { name: source.slice(nameStart, cursor).toLowerCase(), next: cursor };
}

function findTagEnd(source: string, start: number): number {
  let quote = '';
  for (let cursor = start; cursor < source.length; cursor += 1) {
    const character = source[cursor];
    if (quote) {
      if (character === quote) quote = '';
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '>') {
      return cursor;
    }
  }
  return -1;
}

function parseStartTag(
  source: string,
  start: number,
  end: number
): {
  tag: string;
  attrs: Map<string, HtmlAttribute>;
  selfClosing: boolean;
} | null {
  const name = readName(source, start + 1, end);
  if (!name) return null;
  const attrs = new Map<string, HtmlAttribute>();
  let cursor = name.next;
  let selfClosing = false;
  while (cursor < end) {
    while (cursor < end && /\s/.test(source[cursor])) cursor += 1;
    if (cursor >= end) break;
    if (source[cursor] === '/') {
      selfClosing = true;
      cursor += 1;
      continue;
    }
    const attribute = readName(source, cursor, end);
    if (!attribute) {
      cursor += 1;
      continue;
    }
    cursor = attribute.next;
    while (cursor < end && /\s/.test(source[cursor])) cursor += 1;
    let value: string | undefined;
    if (source[cursor] === '=') {
      cursor += 1;
      while (cursor < end && /\s/.test(source[cursor])) cursor += 1;
      const quote = source[cursor] === '"' || source[cursor] === "'" ? source[cursor] : '';
      if (quote) cursor += 1;
      const valueStart = cursor;
      if (quote) {
        while (cursor < end && source[cursor] !== quote) cursor += 1;
      } else {
        while (cursor < end && !/\s/.test(source[cursor])) cursor += 1;
      }
      value = source.slice(valueStart, cursor);
      if (value.length > HTML_EXTRACTION_MAX_ATTRIBUTE_LENGTH) throw new HtmlBoundsError();
      if (quote && source[cursor] === quote) cursor += 1;
    }
    if (!attrs.has(attribute.name)) attrs.set(attribute.name, { value });
  }
  return { tag: name.name, attrs, selfClosing };
}

function getAttribute(node: HtmlNode, name: string): string | undefined {
  return node.attrs.get(name)?.value;
}

function hasAttribute(node: HtmlNode, name: string): boolean {
  return node.attrs.has(name);
}

function classifyLink(value: string): HtmlLinkKind {
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith('http://')) return 'ABSOLUTE_HTTP';
  if (normalized.startsWith('https://')) return 'ABSOLUTE_HTTPS';
  if (normalized.startsWith('#')) return 'FRAGMENT';
  if (normalized.startsWith('mailto:')) return 'MAILTO';
  if (normalized.startsWith('tel:')) return 'TEL';
  if (normalized.startsWith('javascript:')) return 'JAVASCRIPT';
  if (normalized.startsWith('data:')) return 'DATA';
  if (/^[a-z][a-z0-9+.-]*:/i.test(normalized)) return 'OTHER';
  return 'RELATIVE';
}

function landmarkTag(tag: string): HtmlLandmarkTag {
  return tag.toUpperCase() as HtmlLandmarkTag;
}

function mediaTag(tag: string): HtmlMediaTag {
  return tag.toUpperCase() as HtmlMediaTag;
}

function controlTag(tag: string): HtmlControlTag {
  return tag.toUpperCase() as HtmlControlTag;
}

function hasRelToken(value: string | undefined, token: string): boolean {
  return value?.toLowerCase().split(/\s+/).includes(token) ?? false;
}

function rawClose(
  sourceLower: string,
  tag: string,
  start: number
): { start: number; end: number } | null {
  const needle = `</${tag}`;
  let cursor = sourceLower.indexOf(needle, start);
  while (cursor >= 0) {
    const following = sourceLower[cursor + needle.length] ?? '';
    if (!following || /\s|[>\/]/.test(following)) {
      const end = findTagEnd(sourceLower, cursor + needle.length);
      return end >= 0 ? { start: cursor, end: end + 1 } : null;
    }
    cursor = sourceLower.indexOf(needle, cursor + needle.length);
  }
  return null;
}

function parseHtml(source: string, initialWarnings: string[]): HtmlParseResult {
  const sourceLower = source.toLowerCase();
  const warnings = [...initialWarnings];
  const warningSet = new Set(warnings);
  const addWarning = (warning: string): void => {
    if (!warningSet.has(warning)) {
      warningSet.add(warning);
      warnings.push(warning);
    }
  };
  const counts = emptyCounts();
  const headings: HtmlHeadingFact[] = [];
  const landmarks: HtmlLandmarkFact[] = [];
  const ariaRoles: HtmlAriaRoleFact[] = [];
  const links: HtmlLinkFact[] = [];
  const media: HtmlMediaFact[] = [];
  const forms: HtmlFormFact[] = [];
  const controls: HtmlControlFact[] = [];
  const buttons: HtmlButtonFact[] = [];
  const scripts: HtmlScriptFact[] = [];
  const stylesheets: HtmlStylesheetFact[] = [];
  const colourLiterals: HtmlColourLiteralFact[] = [];
  const stack: HtmlNode[] = [];
  let doctypePresent = false;
  let title: string | undefined;
  let lang: string | undefined;
  let metaCharset: string | undefined;
  let metaViewport: string | undefined;
  let metaDescription: string | undefined;
  let canonicalLinkHref: string | undefined;
  let baseHref: string | undefined;
  let styleBlockCount = 0;
  let colourOrder = 0;

  const scanColours = (value: string, sourceType: HtmlColourLiteralFact['source']): void => {
    for (const match of value.matchAll(COLOUR_PATTERN)) {
      const raw = match[0];
      const canonical = normalizeColourValue(raw);
      if (!canonical) continue;
      appendBounded(
        colourLiterals,
        { source: sourceType, raw, canonical, order: colourOrder },
        HTML_EXTRACTION_MAX_COLOUR_RECORDS
      );
      colourOrder += 1;
    }
  };

  const nearestForm = (): HtmlNode | undefined =>
    [...stack].reverse().find((node) => node.tag === 'form');

  const finalize = (node: HtmlNode): void => {
    const text = compactText(node.textParts.join(''));
    if (node.tag === 'title' && title === undefined) title = text;
    if (node.headingIndex !== undefined) headings[node.headingIndex].text = text;
    if (node.linkIndex !== undefined) links[node.linkIndex].text = text;
    if (node.controlIndex !== undefined && (node.tag === 'textarea' || node.tag === 'select')) {
      controls[node.controlIndex].text = text;
    }
    if (node.buttonIndex !== undefined) buttons[node.buttonIndex].text = text;
  };

  const processStart = (node: HtmlNode): void => {
    const { tag } = node;
    counts.elements += 1;
    if (counts.elements > HTML_EXTRACTION_MAX_ELEMENTS) throw new HtmlBoundsError();
    if (hasAttribute(node, 'class')) counts.classAttributes += 1;
    if (hasAttribute(node, 'id')) counts.idAttributes += 1;
    for (const attributeName of node.attrs.keys()) {
      if (attributeName.startsWith('on') && attributeName.length > 2) {
        counts.eventHandlerAttributes += 1;
        addWarning('INLINE_EVENT_HANDLERS_PRESENT');
      }
    }
    const role = getAttribute(node, 'role');
    if (role !== undefined) {
      appendBounded(
        ariaRoles,
        { tag, role, order: node.order },
        HTML_EXTRACTION_MAX_ARIA_ROLE_RECORDS
      );
    }
    if (tag === 'html' && lang === undefined && hasAttribute(node, 'lang')) {
      lang = getAttribute(node, 'lang');
    }
    if (LANDMARK_TAGS.has(tag)) {
      counts.landmarks += 1;
      appendBounded(
        landmarks,
        { tag: landmarkTag(tag), role, order: node.order },
        HTML_EXTRACTION_MAX_LANDMARK_RECORDS
      );
    }
    if (/^h[1-6]$/.test(tag)) {
      counts.headings += 1;
      node.headingIndex = appendBounded(
        headings,
        {
          level: Number(tag.slice(1)),
          text: '',
          ...(hasAttribute(node, 'id') ? { id: getAttribute(node, 'id') } : {}),
          order: node.order,
        },
        HTML_EXTRACTION_MAX_HEADING_RECORDS
      );
    }
    if (tag === 'a') {
      counts.links += 1;
      const href = getAttribute(node, 'href');
      node.linkIndex = appendBounded(
        links,
        {
          text: '',
          ...(href !== undefined ? { href, kind: classifyLink(href) } : {}),
          ...(hasAttribute(node, 'target') ? { target: getAttribute(node, 'target') } : {}),
          ...(hasAttribute(node, 'rel') ? { rel: getAttribute(node, 'rel') } : {}),
          order: node.order,
        },
        HTML_EXTRACTION_MAX_LINK_RECORDS
      );
    }
    if (MEDIA_TAGS.has(tag)) {
      counts.media += 1;
      node.mediaIndex = appendBounded(
        media,
        {
          tag: mediaTag(tag),
          ...(hasAttribute(node, 'src') ? { src: getAttribute(node, 'src') } : {}),
          ...(hasAttribute(node, 'srcset') ? { srcset: getAttribute(node, 'srcset') } : {}),
          ...(hasAttribute(node, 'alt') ? { alt: getAttribute(node, 'alt') } : {}),
          ...(hasAttribute(node, 'width') ? { width: getAttribute(node, 'width') } : {}),
          ...(hasAttribute(node, 'height') ? { height: getAttribute(node, 'height') } : {}),
          ...(hasAttribute(node, 'loading') ? { loading: getAttribute(node, 'loading') } : {}),
          order: node.order,
        },
        HTML_EXTRACTION_MAX_MEDIA_RECORDS
      );
    }
    if (tag === 'form') {
      counts.forms += 1;
      node.formIndex = appendBounded(
        forms,
        {
          ...(hasAttribute(node, 'method') ? { method: getAttribute(node, 'method') } : {}),
          ...(hasAttribute(node, 'action') ? { action: getAttribute(node, 'action') } : {}),
          controlCount: 0,
          order: node.order,
        },
        HTML_EXTRACTION_MAX_FORM_RECORDS
      );
    }
    if (CONTROL_TAGS.has(tag)) {
      counts.controls += 1;
      if (tag === 'button') counts.buttons += 1;
      const form = nearestForm();
      const formOrder = form?.order;
      node.controlIndex = appendBounded(
        controls,
        {
          tag: controlTag(tag),
          ...(hasAttribute(node, 'type') ? { type: getAttribute(node, 'type') } : {}),
          ...(hasAttribute(node, 'name') ? { name: getAttribute(node, 'name') } : {}),
          required: hasAttribute(node, 'required'),
          ...(hasAttribute(node, 'autocomplete')
            ? { autocomplete: getAttribute(node, 'autocomplete') }
            : {}),
          ...(hasAttribute(node, 'placeholder')
            ? { placeholder: getAttribute(node, 'placeholder') }
            : {}),
          ...(formOrder !== undefined ? { formOrder } : {}),
          order: node.order,
        },
        HTML_EXTRACTION_MAX_CONTROL_RECORDS
      );
      if (form?.formIndex !== undefined) forms[form.formIndex].controlCount += 1;
      if (tag === 'button') {
        node.buttonIndex = appendBounded(
          buttons,
          {
            text: '',
            ...(hasAttribute(node, 'type') ? { type: getAttribute(node, 'type') } : {}),
            ...(hasAttribute(node, 'name') ? { name: getAttribute(node, 'name') } : {}),
            ...(formOrder !== undefined ? { formOrder } : {}),
            order: node.order,
          },
          HTML_EXTRACTION_MAX_CONTROL_RECORDS
        );
      }
    }
    if (tag === 'script') {
      counts.scripts += 1;
      appendBounded(
        scripts,
        {
          ...(hasAttribute(node, 'src') ? { src: getAttribute(node, 'src') } : {}),
          ...(hasAttribute(node, 'type') ? { type: getAttribute(node, 'type') } : {}),
          module:
            getAttribute(node, 'type')?.trim().toLowerCase() === 'module' ||
            hasAttribute(node, 'module'),
          inline: !hasAttribute(node, 'src'),
          order: node.order,
        },
        HTML_EXTRACTION_MAX_SCRIPT_RECORDS
      );
      addWarning('SCRIPT_ELEMENTS_PRESENT');
    }
    if (tag === 'style') {
      styleBlockCount += 1;
      counts.styleBlocks += 1;
      if (styleBlockCount > HTML_EXTRACTION_MAX_STYLE_BLOCKS) throw new HtmlBoundsError();
    }
    if (tag === 'link' && hasRelToken(getAttribute(node, 'rel'), 'stylesheet')) {
      counts.stylesheets += 1;
      appendBounded(
        stylesheets,
        {
          ...(hasAttribute(node, 'href') ? { href: getAttribute(node, 'href') } : {}),
          order: node.order,
        },
        HTML_EXTRACTION_MAX_STYLESHEET_RECORDS
      );
    }
    if (tag === 'meta') {
      const metaName = getAttribute(node, 'name')?.trim().toLowerCase();
      if (metaCharset === undefined && hasAttribute(node, 'charset')) {
        metaCharset = getAttribute(node, 'charset');
      }
      if (metaViewport === undefined && metaName === 'viewport' && hasAttribute(node, 'content')) {
        metaViewport = getAttribute(node, 'content');
      }
      if (
        metaDescription === undefined &&
        metaName === 'description' &&
        hasAttribute(node, 'content')
      ) {
        metaDescription = getAttribute(node, 'content');
      }
      if (getAttribute(node, 'http-equiv')?.trim().toLowerCase() === 'refresh') {
        addWarning('META_REFRESH_PRESENT');
      }
    }
    if (tag === 'base' && baseHref === undefined && hasAttribute(node, 'href')) {
      baseHref = getAttribute(node, 'href');
    }
    if (
      tag === 'link' &&
      canonicalLinkHref === undefined &&
      hasRelToken(getAttribute(node, 'rel'), 'canonical') &&
      hasAttribute(node, 'href')
    ) {
      canonicalLinkHref = getAttribute(node, 'href');
    }
    if (hasAttribute(node, 'style'))
      scanColours(getAttribute(node, 'style') ?? '', 'STYLE_ATTRIBUTE');
    for (const attribute of ['href', 'src', 'action']) {
      const value = getAttribute(node, attribute);
      if (value && classifyLink(value) === 'JAVASCRIPT') addWarning('JAVASCRIPT_URL_PRESENT');
      if (value && classifyLink(value) === 'DATA') addWarning('DATA_URL_PRESENT');
    }
    if (tag === 'iframe') addWarning('IFRAME_ELEMENTS_PRESENT');
    if (tag === 'object' || tag === 'embed') addWarning('OBJECT_OR_EMBED_ELEMENTS_PRESENT');
  };

  const appendText = (value: string): void => {
    if (!value) return;
    for (const node of stack) node.textParts.push(value);
  };

  let cursor = 0;
  let nextOrder = 1;
  while (cursor < source.length) {
    const open = source.indexOf('<', cursor);
    if (open < 0) {
      appendText(source.slice(cursor));
      break;
    }
    if (open > cursor) appendText(source.slice(cursor, open));
    if (source.startsWith('<!--', open)) {
      const commentEnd = source.indexOf('-->', open + 4);
      if (commentEnd < 0) {
        addWarning('UNTERMINATED_COMMENT_IGNORED');
        break;
      }
      cursor = commentEnd + 3;
      continue;
    }
    if (/^<!doctype\b/i.test(source.slice(open, open + 12))) {
      const doctypeEnd = findTagEnd(source, open + 2);
      if (doctypeEnd < 0) {
        addWarning('UNTERMINATED_DECLARATION_IGNORED');
        break;
      }
      doctypePresent = true;
      cursor = doctypeEnd + 1;
      continue;
    }
    if (source[open + 1] === '!' || source[open + 1] === '?') {
      const declarationEnd = findTagEnd(source, open + 2);
      if (declarationEnd < 0) {
        addWarning('UNTERMINATED_DECLARATION_IGNORED');
        break;
      }
      cursor = declarationEnd + 1;
      continue;
    }
    if (source.startsWith('</', open)) {
      const closeEnd = findTagEnd(source, open + 2);
      if (closeEnd < 0) {
        appendText(source.slice(open));
        break;
      }
      const closeName = readName(source, open + 2, closeEnd);
      if (!closeName) {
        addWarning('MALFORMED_END_TAG_IGNORED');
        cursor = closeEnd + 1;
        continue;
      }
      const matchingIndex = [...stack].map((node) => node.tag).lastIndexOf(closeName.name);
      if (matchingIndex < 0) {
        addWarning('UNMATCHED_END_TAG_IGNORED');
      } else {
        if (matchingIndex !== stack.length - 1) addWarning('MISMATCHED_END_TAG_REPAIRED');
        while (stack.length > matchingIndex) finalize(stack.pop() as HtmlNode);
      }
      cursor = closeEnd + 1;
      continue;
    }
    const tagEnd = findTagEnd(source, open + 1);
    if (tagEnd < 0) {
      appendText(source.slice(open));
      addWarning('UNTERMINATED_TAG_TREATED_AS_TEXT');
      break;
    }
    const parsed = parseStartTag(source, open, tagEnd);
    if (!parsed) {
      appendText('<');
      cursor = open + 1;
      continue;
    }
    const node: HtmlNode = {
      tag: parsed.tag,
      attrs: parsed.attrs,
      order: nextOrder,
      textParts: [],
    };
    nextOrder += 1;
    processStart(node);
    if (RAW_TEXT_TAGS.has(node.tag) && !parsed.selfClosing) {
      const close = rawClose(sourceLower, node.tag, tagEnd + 1);
      if (!close) {
        if (node.tag === 'style') scanColours(source.slice(tagEnd + 1), 'STYLE_BLOCK');
        addWarning(`UNTERMINATED_${node.tag.toUpperCase()}_ELEMENT`);
        finalize(node);
        break;
      }
      if (node.tag === 'style') scanColours(source.slice(tagEnd + 1, close.start), 'STYLE_BLOCK');
      finalize(node);
      cursor = close.end;
      continue;
    }
    if (VOID_TAGS.has(node.tag) || parsed.selfClosing) {
      finalize(node);
    } else {
      stack.push(node);
    }
    cursor = tagEnd + 1;
  }
  if (stack.length > 0) {
    addWarning('UNCLOSED_ELEMENTS_FINALIZED_AT_END');
    while (stack.length > 0) finalize(stack.pop() as HtmlNode);
  }
  return {
    doctypePresent,
    title,
    lang,
    metaCharset,
    metaViewport,
    metaDescription,
    canonicalLinkHref,
    baseHref,
    counts,
    headings,
    landmarks,
    ariaRoles,
    links,
    media,
    forms,
    controls,
    buttons,
    scripts,
    stylesheets,
    styleBlockCount,
    colourLiterals,
    warnings,
  };
}

async function extractSupportedHtml(
  bytes: Uint8Array,
  context: HtmlExtractionContext
): Promise<HtmlExtractionResult> {
  const decoded = decodeUtf8(bytes);
  const parsed = parseHtml(decoded.text, decoded.warnings);
  return {
    ...baseResult(context, bytes.byteLength, 'EXTRACTED'),
    ...parsed,
    status: 'EXTRACTED',
  };
}

/** Extract bounded, non-executing structure facts from local HTML bytes. */
export async function extractHtmlFacts(
  input: ArrayBuffer | Uint8Array,
  context: HtmlExtractionContext
): Promise<HtmlExtractionResult> {
  const bytes = asBytes(input);
  if (!context.evidenceId.trim() || !context.sourceContentHash.trim()) {
    return failedResult(
      context,
      bytes.byteLength,
      'HTML extraction requires an evidence ID and content hash.'
    );
  }
  if (bytes.byteLength > HTML_EXTRACTION_MAX_INPUT_BYTES) {
    return failedResult(context, bytes.byteLength, 'HTML data exceeds the extraction byte limit.');
  }
  try {
    return await extractSupportedHtml(bytes, context);
  } catch (cause) {
    if (cause instanceof HtmlUnsupportedError) {
      return unsupportedResult(context, bytes.byteLength, cause.message);
    }
    if (cause instanceof HtmlBoundsError) {
      return failedResult(
        context,
        bytes.byteLength,
        'HTML structure exceeds the deterministic extraction bounds.'
      );
    }
    if (cause instanceof HtmlMalformedError) {
      return failedResult(context, bytes.byteLength, 'HTML data is not valid UTF-8.');
    }
    return failedResult(context, bytes.byteLength, 'HTML data could not be extracted safely.');
  }
}

export async function extractHtmlFactsForEvidence(
  evidence: Pick<EvidenceItem, 'id' | 'hash'>,
  input: ArrayBuffer | Uint8Array
): Promise<HtmlExtractionResult> {
  return extractHtmlFacts(input, {
    evidenceId: evidence.id,
    sourceContentHash: evidence.hash,
  });
}

export function htmlExtractionFailureMessage(
  htmlFacts: Pick<HtmlExtractionResult, 'status' | 'error'> | undefined
): string | null {
  if (!htmlFacts || htmlFacts.status === 'EXTRACTED') return null;
  return htmlFacts.error ?? 'The HTML was saved, but its observable facts could not be extracted.';
}

/** Attach derived HTML facts without changing identity, source hash, or classification. */
export function attachHtmlExtraction(
  evidence: EvidenceItem,
  extraction: HtmlExtractionResult
): EvidenceItem {
  if (extraction.evidenceId !== evidence.id || extraction.sourceContentHash !== evidence.hash) {
    throw new Error('HTML extraction does not belong to this evidence item.');
  }
  if (extraction.authority !== 'EXTRACTED') {
    throw new Error('HTML extraction must remain EXTRACTED authority.');
  }
  return { ...evidence, htmlFacts: extraction };
}
