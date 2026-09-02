/**
 * Canonical Reticle ProjectSpec primitives.
 *
 * This package intentionally contains no React, storage, network, or model
 * provider dependencies. It is the semantic source of truth for every
 * compiler/exporter and can run in a browser, Node, tests, or a CLI.
 */

export const PROJECT_SPEC_SCHEMA_VERSION = '1.0.0';

export const RULESET_VERSIONS = {
  projectSpec: '1.0.0',
  questions: '1.0.0',
  technology: '1.0.0',
  compiler: '1.0.0',
} as const;

export type ProjectType = 'WEBSITE' | 'GAME' | 'MOBILE_APP';
export type ProjectLifecycle =
  'DRAFT' | 'INCOMPLETE' | 'NEEDS_DECISIONS' | 'CONFLICTING' | 'READY_TO_BUILD';
export type Authority =
  | 'OBSERVED'
  | 'EXTRACTED'
  | 'USER_STATED'
  | 'USER_CONFIRMED'
  | 'DERIVED'
  | 'RECOMMENDED'
  | 'UNRESOLVED'
  | 'REJECTED'
  | 'SUPERSEDED';
export type ItemStatus =
  | 'CAPTURED'
  | 'NEEDS_CLARIFICATION'
  | 'CONFIRMED'
  | 'CONFLICTING'
  | 'RECOMMENDED_NOT_ACCEPTED'
  | 'USER_CONFIRMED'
  | 'REJECTED'
  | 'SUPERSEDED'
  | 'UNRESOLVED';
export type RequirementCategory =
  | 'FUNCTIONAL'
  | 'VISUAL'
  | 'BEHAVIOURAL'
  | 'TECHNICAL'
  | 'PERFORMANCE'
  | 'ACCESSIBILITY'
  | 'SECURITY'
  | 'PRIVACY'
  | 'BUSINESS'
  | 'CONTENT'
  | 'PLATFORM'
  | 'OPERATIONAL';
export type RequirementPriority = 'MUST' | 'SHOULD' | 'COULD' | 'WONT';
export type RequirementPolarity = 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
export type RequirementLifecycle =
  'CAPTURED' | 'NEEDS_CLARIFICATION' | 'CONFIRMED' | 'CONFLICTING' | 'SUPERSEDED' | 'REJECTED';
export type EvidenceType =
  'IMAGE' | 'SCREENSHOT' | 'URL' | 'DOCUMENT' | 'SKETCH' | 'ARTWORK' | 'TEXT_STATEMENT' | 'ASSET';
export type EvidenceClassification =
  'LIKE' | 'DISLIKE' | 'REFERENCE' | 'MUST_MATCH_CHARACTER' | 'INSPIRATION_ONLY' | 'DO_NOT_COPY';
export type EvidenceArea =
  | 'LAYOUT'
  | 'COLOUR'
  | 'TYPOGRAPHY'
  | 'SPACING'
  | 'NAVIGATION'
  | 'COMPONENT_STYLE'
  | 'IMAGERY'
  | 'MOTION'
  | 'SCALE'
  | 'COMPOSITION'
  | 'GAMEPLAY'
  | 'CAMERA'
  | 'HUD'
  | 'ANIMATION'
  | 'OTHER';
export type PreferenceState =
  'REQUIRED' | 'PREFERRED' | 'DONT_MIND' | 'AVOID' | 'FORBIDDEN' | 'NOT_SURE';
export type PreferenceArea =
  | 'LANGUAGE'
  | 'FRONTEND_FRAMEWORK'
  | 'BACKEND_FRAMEWORK'
  | 'GAME_ENGINE'
  | 'DATABASE'
  | 'STYLING'
  | 'HOSTING'
  | 'CLOUD_PROVIDER'
  | 'MOBILE_FRAMEWORK'
  | 'DEPLOYMENT_MODEL'
  | 'OPERATING_SYSTEM'
  | 'LICENSE'
  | 'EXTERNAL_SERVICE';
export type ConstraintKind =
  | 'OFFLINE'
  | 'REMOTE_API'
  | 'ACCOUNTS'
  | 'PRIVATE_CLOUD_DATA'
  | 'PLATFORM'
  | 'TECHNOLOGY'
  | 'CUSTOM';
export type ConstraintMode = 'MUST' | 'MUST_NOT';

export type EvidenceCitation = TextEvidenceCitation | WholeEvidenceCitation | ImageFactCitation;

export interface TextEvidenceCitation {
  kind: 'TEXT_RANGE';
  evidenceId: string;
  sourceContentHash: string;
  extractorVersion: string;
  coordinateSpace: 'NORMALIZED_TEXT';
  startOffset: number;
  endOffset: number;
  startLine: number;
  endLine: number;
  surfaceText: string;
}

export interface WholeEvidenceCitation {
  kind: 'WHOLE_EVIDENCE';
  evidenceId: string;
  sourceContentHash: string;
  extractorVersion: string;
}

export interface ImageFactCitation {
  kind: 'IMAGE_FACT';
  evidenceId: string;
  sourceContentHash: string;
  extractorVersion: string;
  fact: 'OBSERVED_COLOUR';
  value: string;
}

export interface Trace {
  id: string;
  status: ItemStatus;
  authority: Authority;
  sourceIds: string[];
  /** Exact, deterministic evidence provenance for user-created project state. */
  sourceCitations?: EvidenceCitation[];
  priority?: RequirementPriority;
  notes?: string;
}

export interface Statement extends Trace {
  text: string;
}

export interface AcceptanceCriterion extends Trace {
  requirementId: string;
  text: string;
  status: 'UNRESOLVED' | 'CONFIRMED' | 'REJECTED';
}

export interface Requirement extends Trace {
  /** Stable identity for one requirement across wording revisions. */
  entityId: string;
  /** Digest of the current semantic content; deliberately changes on revision. */
  contentDigest: string;
  revision: number;
  previousContentDigest?: string;
  category: RequirementCategory;
  text: string;
  priority: RequirementPriority;
  polarity: RequirementPolarity;
  conflictKey?: string;
  lifecycle: RequirementLifecycle;
  acceptanceCriteria: AcceptanceCriterion[];
  tags: string[];
  wordingOrigin?: 'EXACT_EVIDENCE_SURFACE' | 'USER_EDITED_FROM_EVIDENCE';
}

export type ImageFileFormat = 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
export type ImageExtractionStatus = 'EXTRACTED' | 'UNSUPPORTED' | 'FAILED';

export interface ImageAspectRatio {
  numerator: number;
  denominator: number;
}

/**
 * Deterministic, non-semantic facts derived from one evidence byte stream.
 * This is a derived projection, not a human classification or requirement.
 */
export interface ImageExtractionResult {
  evidenceId: string;
  authority: 'EXTRACTED';
  extractorVersion: string;
  sourceContentHash: string;
  format: ImageFileFormat;
  byteSize: number;
  width?: number;
  height?: number;
  aspectRatio?: ImageAspectRatio;
  palette: string[];
  status: ImageExtractionStatus;
  warnings: string[];
  error?: string;
}

export type TextEvidenceFormat = 'TEXT' | 'MARKDOWN' | 'HTML' | 'UNKNOWN';
export type TextExtractionStatus = 'EXTRACTED' | 'UNSUPPORTED' | 'FAILED';
export type TextListKind = 'ORDERED' | 'UNORDERED';
export type TextUrlSource = 'PLAIN' | 'MARKDOWN_LINK';
export type TextColourSyntax = 'HEX' | 'RGB' | 'HSL';

export interface TextHeadingFact {
  level: number;
  text: string;
  line: number;
  startOffset: number;
  endOffset: number;
}

export interface TextListFact {
  kind: TextListKind;
  marker: string;
  text: string;
  line: number;
  startOffset: number;
  endOffset: number;
}

export interface TextUrlFact {
  source: TextUrlSource;
  url: string;
  surfaceText?: string;
  line: number;
  startOffset: number;
  endOffset: number;
}

export interface TextColourCodeFact {
  syntax: TextColourSyntax;
  raw: string;
  canonical: string;
  line: number;
  startOffset: number;
  endOffset: number;
}

export interface TextCodeBlockFact {
  language: string | null;
  line: number;
  startOffset: number;
  endOffset: number;
}

/** Deterministic, non-semantic structure facts derived from textual evidence. */
export interface TextExtractionResult {
  evidenceId: string;
  authority: 'EXTRACTED';
  extractorVersion: string;
  sourceContentHash: string;
  format: TextEvidenceFormat;
  byteSize: number;
  encoding: 'UTF-8';
  lineCount: number;
  nonEmptyLineCount: number;
  characterCount: number;
  wordCount: number;
  headings: TextHeadingFact[];
  lists: TextListFact[];
  urls: TextUrlFact[];
  colourCodes: TextColourCodeFact[];
  codeBlocks: TextCodeBlockFact[];
  status: TextExtractionStatus;
  warnings: string[];
  error?: string;
}

export type HtmlExtractionStatus = 'EXTRACTED' | 'UNSUPPORTED' | 'FAILED';
export type HtmlLinkKind =
  | 'ABSOLUTE_HTTP'
  | 'ABSOLUTE_HTTPS'
  | 'RELATIVE'
  | 'FRAGMENT'
  | 'MAILTO'
  | 'TEL'
  | 'JAVASCRIPT'
  | 'DATA'
  | 'OTHER';
export type HtmlMediaTag = 'IMG' | 'PICTURE' | 'SOURCE' | 'VIDEO' | 'AUDIO';
export type HtmlControlTag = 'INPUT' | 'TEXTAREA' | 'SELECT' | 'BUTTON';
export type HtmlLandmarkTag =
  'HEADER' | 'NAV' | 'MAIN' | 'SECTION' | 'ARTICLE' | 'ASIDE' | 'FOOTER';
export type HtmlColourSource = 'STYLE_ATTRIBUTE' | 'STYLE_BLOCK';

export interface HtmlStructuralCounts {
  elements: number;
  headings: number;
  links: number;
  media: number;
  forms: number;
  controls: number;
  buttons: number;
  scripts: number;
  stylesheets: number;
  styleBlocks: number;
  landmarks: number;
  classAttributes: number;
  idAttributes: number;
  eventHandlerAttributes: number;
}

export interface HtmlHeadingFact {
  level: number;
  text: string;
  id?: string;
  order: number;
}

export interface HtmlLandmarkFact {
  tag: HtmlLandmarkTag;
  role?: string;
  order: number;
}

export interface HtmlAriaRoleFact {
  tag: string;
  role: string;
  order: number;
}

export interface HtmlLinkFact {
  text: string;
  href?: string;
  target?: string;
  rel?: string;
  kind?: HtmlLinkKind;
  order: number;
}

export interface HtmlMediaFact {
  tag: HtmlMediaTag;
  src?: string;
  srcset?: string;
  alt?: string;
  width?: string;
  height?: string;
  loading?: string;
  order: number;
}

export interface HtmlFormFact {
  method?: string;
  action?: string;
  controlCount: number;
  order: number;
}

export interface HtmlControlFact {
  tag: HtmlControlTag;
  type?: string;
  name?: string;
  required: boolean;
  autocomplete?: string;
  placeholder?: string;
  text?: string;
  formOrder?: number;
  order: number;
}

export interface HtmlButtonFact {
  text: string;
  type?: string;
  name?: string;
  formOrder?: number;
  order: number;
}

export interface HtmlScriptFact {
  src?: string;
  type?: string;
  module: boolean;
  inline: boolean;
  order: number;
}

export interface HtmlStylesheetFact {
  href?: string;
  order: number;
}

export interface HtmlColourLiteralFact {
  source: HtmlColourSource;
  raw: string;
  canonical: string;
  order: number;
}

/** Deterministic, non-executing facts derived from one local HTML byte stream. */
export interface HtmlExtractionResult {
  evidenceId: string;
  authority: 'EXTRACTED';
  extractorVersion: string;
  sourceContentHash: string;
  format: 'HTML';
  byteSize: number;
  encoding: 'UTF-8';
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
  status: HtmlExtractionStatus;
  warnings: string[];
  error?: string;
}

export interface EvidenceItem extends Trace {
  type: EvidenceType;
  hash: string;
  source: string;
  metadata: Record<string, string | number | boolean>;
  /** Canonical six-digit HEX values for explicitly supplied colour references. */
  palette?: string[];
  /** Optional deterministic facts derived from image bytes; never a human interpretation. */
  imageFacts?: ImageExtractionResult;
  /** Optional deterministic structure facts derived from text bytes; never a human interpretation. */
  textFacts?: TextExtractionResult;
  /** Optional deterministic HTML structure facts; never a human interpretation. */
  htmlFacts?: HtmlExtractionResult;
  annotations: string[];
  classifications: Array<{
    classification: EvidenceClassification;
    areas: EvidenceArea[];
    note?: string;
    authority: Authority;
  }>;
  relationships: string[];
}

export interface Constraint extends Trace {
  kind: ConstraintKind;
  mode: ConstraintMode;
  value: string;
}

export interface ImplementationPreference extends Trace {
  area: PreferenceArea;
  subject: string;
  state: PreferenceState;
  rationale?: string;
}

export interface TechnologyAlternative {
  name: string;
  score: number;
  reason: string;
  excludedBy?: string[];
}

export type TechnologyDecisionType =
  'ACCEPT_RECOMMENDATION' | 'REJECT_RECOMMENDATION' | 'ACCEPT_ALTERNATIVE';

export interface TechnologyUserDecision {
  type: TechnologyDecisionType;
  selected: string | null;
  authority: 'USER_CONFIRMED' | 'REJECTED';
}

export interface TechnologyDecision extends Trace {
  area: PreferenceArea;
  selected: string | null;
  score: number | null;
  reasons: string[];
  triggeredByRequirementIds: string[];
  excludedAlternatives: string[];
  alternatives: TechnologyAlternative[];
  rulesetVersion: string;
  catalogueVersion: string;
  userDecision?: TechnologyUserDecision;
}

export interface Decision extends Trace {
  prompt: string;
  options: string[];
  selected: string | null;
  resolution?: string;
}

export interface Conflict extends Trace {
  kind: string;
  message: string;
  relatedIds: string[];
  blocking: boolean;
  resolution?: string;
}

export interface UnresolvedItem extends Trace {
  category: string;
  prompt: string;
  blocking: boolean;
  relatedIds: string[];
}

export interface Asset extends Trace {
  name: string;
  type: string;
  sourceEvidenceIds: string[];
  required: boolean;
}

export interface ProjectNote extends Trace {
  text: string;
}

export interface PageDefinition extends Trace {
  name: string;
  route: string;
  purpose: string;
}

export interface UserFlow extends Trace {
  name: string;
  steps: string[];
  states: string[];
}

export interface ProjectProfile {
  id: ProjectType;
  answers: Record<string, string | number | boolean | string[]>;
}

export interface ProjectSpec {
  schemaVersion: string;
  rulesetVersions: typeof RULESET_VERSIONS;
  project: {
    id: string;
    name: string;
    type: ProjectType;
    summary: string;
    lifecycle: ProjectLifecycle;
  };
  goals: Statement[];
  audience: Statement[];
  evidence: EvidenceItem[];
  requirements: Requirement[];
  projectNotes?: ProjectNote[];
  visual: {
    direction: Statement[];
    referenceEvidenceIds: string[];
  };
  behaviour: {
    flows: UserFlow[];
    states: string[];
  };
  structure: {
    pages: PageDefinition[];
    targetPlatforms: string[];
  };
  assets: Asset[];
  constraints: Constraint[];
  implementationPreferences: ImplementationPreference[];
  technologyDecisions: TechnologyDecision[];
  decisions: Decision[];
  conflicts: Conflict[];
  unresolved: UnresolvedItem[];
  acceptanceCriteria: AcceptanceCriterion[];
  profile: ProjectProfile;
  provenance: {
    normalizationVersion: string;
    source: 'LOCAL' | 'CLOUD' | 'IMPORT';
  };
}

export interface NewProjectInput {
  name: string;
  type: ProjectType;
  summary?: string;
  source?: ProjectSpec['provenance']['source'];
}

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function deriveRequirementPolarity(text: string): {
  polarity: RequirementPolarity;
  conflictKey?: string;
} {
  const normalized = normalizeText(text).replace(
    /^the (?:project|product|app|application)\s+/i,
    ''
  );
  const negative = normalized.match(
    /\b(?:must not|should not|cannot|can't|does not|doesn't|mustn't|no)\s+(.+)$/i
  );
  const positive = normalized.match(/\b(?:must|should|can|required to)\s+(.+)$/i);
  const match = negative ?? positive;
  if (!match) return { polarity: 'NEUTRAL' };
  const conflictKey = normalizeText(match[1])
    .toLowerCase()
    .replace(/[.!?]+$/g, '')
    .replace(/^the (?:project|product|app|application)\s+/i, '');
  return { polarity: negative ? 'NEGATIVE' : 'POSITIVE', conflictKey };
}

export function stableHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function stableId(prefix: string, ...parts: string[]): string {
  return `${prefix}-${stableHash(parts.map((part) => normalizeText(part).toLowerCase()).join('|'))}`;
}

function emptyTrace(id: string, authority: Authority = 'USER_STATED'): Trace {
  return { id, status: 'CAPTURED', authority, sourceIds: [] };
}

export function createStatement(text: string, prefix = 'statement'): Statement {
  const normalized = normalizeText(text);
  return { ...emptyTrace(stableId(prefix, normalized)), text: normalized };
}

export function createAcceptanceCriterion(
  requirementId: string,
  text: string,
  status: AcceptanceCriterion['status'] = 'UNRESOLVED'
): AcceptanceCriterion {
  const normalized = normalizeText(text);
  return {
    ...emptyTrace(stableId('criterion', requirementId, normalized)),
    requirementId,
    text: normalized,
    status,
  };
}

/** Create a deterministic rule suggestion without presenting it as user-confirmed. */
export function createSuggestedAcceptanceCriterion(
  requirementId: string,
  text: string
): AcceptanceCriterion {
  return {
    ...createAcceptanceCriterion(requirementId, text, 'UNRESOLVED'),
    authority: 'DERIVED',
    sourceIds: [requirementId],
    notes: 'RULE_SUGGESTED',
  };
}

export function createRequirement(input: {
  text: string;
  category: RequirementCategory;
  priority?: RequirementPriority;
  lifecycle?: RequirementLifecycle;
  authority?: Authority;
  acceptanceCriteria?: string[];
  tags?: string[];
  sourceIds?: string[];
  entityId?: string;
  revision?: number;
  previousContentDigest?: string;
}): Requirement {
  const text = normalizeText(input.text);
  const entityId =
    input.entityId ?? stableId('req', input.category, input.priority ?? 'MUST', text);
  const id = entityId;
  const contentDigest = stableHash(
    stableStringify({
      category: input.category,
      priority: input.priority ?? 'MUST',
      text,
      acceptanceCriteria: input.acceptanceCriteria ?? [],
      tags: [...(input.tags ?? [])].map(normalizeText).sort(),
    })
  );
  const polarity = deriveRequirementPolarity(text);
  const lifecycle = input.lifecycle ?? 'CAPTURED';
  const acceptanceCriteria = (input.acceptanceCriteria ?? []).map((criterion) =>
    createAcceptanceCriterion(id, criterion, lifecycle === 'CONFIRMED' ? 'CONFIRMED' : 'UNRESOLVED')
  );
  return {
    ...emptyTrace(id, input.authority ?? 'USER_STATED'),
    status: lifecycle === 'CONFIRMED' ? 'CONFIRMED' : 'CAPTURED',
    sourceIds: [...(input.sourceIds ?? [])].sort(),
    entityId,
    contentDigest,
    revision: input.revision ?? 1,
    previousContentDigest: input.previousContentDigest,
    category: input.category,
    text,
    priority: input.priority ?? 'MUST',
    polarity: polarity.polarity,
    conflictKey: polarity.conflictKey,
    lifecycle,
    acceptanceCriteria,
    tags: [...(input.tags ?? [])].map(normalizeText).sort(),
  };
}

export function createEmptyProjectSpec(input: NewProjectInput): ProjectSpec {
  const name = normalizeText(input.name) || 'Untitled project';
  const id = stableId('project', input.type, name);
  return {
    schemaVersion: PROJECT_SPEC_SCHEMA_VERSION,
    rulesetVersions: RULESET_VERSIONS,
    project: {
      id,
      name,
      type: input.type,
      summary: normalizeText(input.summary ?? ''),
      lifecycle: 'DRAFT',
    },
    goals: [],
    audience: [],
    evidence: [],
    requirements: [],
    projectNotes: [],
    visual: { direction: [], referenceEvidenceIds: [] },
    behaviour: { flows: [], states: [] },
    structure: { pages: [], targetPlatforms: [] },
    assets: [],
    constraints: [],
    implementationPreferences: [],
    technologyDecisions: [],
    decisions: [],
    conflicts: [],
    unresolved: [],
    acceptanceCriteria: [],
    profile: { id: input.type, answers: {} },
    provenance: {
      normalizationVersion: PROJECT_SPEC_SCHEMA_VERSION,
      source: input.source ?? 'LOCAL',
    },
  };
}

function byId<T extends { id: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => left.id.localeCompare(right.id));
}

function normalizeImageFacts(
  imageFacts: ImageExtractionResult | undefined
): ImageExtractionResult | undefined {
  if (!imageFacts) return undefined;
  return {
    ...imageFacts,
    palette: [...imageFacts.palette],
    warnings: [...imageFacts.warnings],
    aspectRatio: imageFacts.aspectRatio ? { ...imageFacts.aspectRatio } : undefined,
  };
}

function normalizeTextFacts(
  textFacts: TextExtractionResult | undefined
): TextExtractionResult | undefined {
  if (!textFacts) return undefined;
  const byPosition = <T extends { startOffset: number; endOffset: number }>(items: T[]): T[] =>
    [...items].sort(
      (left, right) => left.startOffset - right.startOffset || left.endOffset - right.endOffset
    );
  return {
    ...textFacts,
    headings: byPosition(textFacts.headings.map((heading) => ({ ...heading }))),
    lists: byPosition(textFacts.lists.map((list) => ({ ...list }))),
    urls: byPosition(textFacts.urls.map((url) => ({ ...url }))),
    colourCodes: byPosition(textFacts.colourCodes.map((colour) => ({ ...colour }))),
    codeBlocks: byPosition(textFacts.codeBlocks.map((codeBlock) => ({ ...codeBlock }))),
    warnings: [...textFacts.warnings],
  };
}

function normalizeHtmlFacts(
  htmlFacts: HtmlExtractionResult | undefined
): HtmlExtractionResult | undefined {
  if (!htmlFacts) return undefined;
  const byOrder = <T extends { order: number }>(items: T[]): T[] =>
    [...items].sort((left, right) => left.order - right.order);
  return {
    ...htmlFacts,
    counts: { ...htmlFacts.counts },
    headings: byOrder(htmlFacts.headings.map((heading) => ({ ...heading }))),
    landmarks: byOrder(htmlFacts.landmarks.map((landmark) => ({ ...landmark }))),
    ariaRoles: byOrder(htmlFacts.ariaRoles.map((role) => ({ ...role }))),
    links: byOrder(htmlFacts.links.map((link) => ({ ...link }))),
    media: byOrder(htmlFacts.media.map((media) => ({ ...media }))),
    forms: byOrder(htmlFacts.forms.map((form) => ({ ...form }))),
    controls: byOrder(htmlFacts.controls.map((control) => ({ ...control }))),
    buttons: byOrder(htmlFacts.buttons.map((button) => ({ ...button }))),
    scripts: byOrder(htmlFacts.scripts.map((script) => ({ ...script }))),
    stylesheets: byOrder(htmlFacts.stylesheets.map((stylesheet) => ({ ...stylesheet }))),
    colourLiterals: byOrder(htmlFacts.colourLiterals.map((colour) => ({ ...colour }))),
    warnings: [...htmlFacts.warnings],
  };
}

function normalizeSourceCitations(
  citations: EvidenceCitation[] | undefined
): EvidenceCitation[] | undefined {
  if (!citations) return undefined;
  return [...citations]
    .map((citation) => ({ ...citation }))
    .sort((left, right) => stableStringify(left).localeCompare(stableStringify(right)));
}

export function normalizeProjectSpec(spec: ProjectSpec): ProjectSpec {
  const requirements = byId(
    spec.requirements.map((requirement) => ({
      ...requirement,
      sourceIds: [...requirement.sourceIds].sort(),
      sourceCitations: normalizeSourceCitations(requirement.sourceCitations),
      tags: [...requirement.tags].sort(),
      acceptanceCriteria: byId(requirement.acceptanceCriteria),
    }))
  );
  const evidence = byId(
    spec.evidence.map((item) => ({
      ...item,
      sourceIds: [...item.sourceIds].sort(),
      sourceCitations: normalizeSourceCitations(item.sourceCitations),
      palette: item.palette ? [...new Set(item.palette)] : undefined,
      imageFacts: normalizeImageFacts(item.imageFacts),
      textFacts: normalizeTextFacts(item.textFacts),
      htmlFacts: normalizeHtmlFacts(item.htmlFacts),
      annotations: [...item.annotations].sort(),
      relationships: [...item.relationships].sort(),
      classifications: [...item.classifications]
        .map((classification) => ({
          ...classification,
          areas: [...classification.areas].sort(),
        }))
        .sort((left, right) =>
          `${left.classification}:${left.areas.join(',')}`.localeCompare(
            `${right.classification}:${right.areas.join(',')}`
          )
        ),
    }))
  );
  const projectNotes = byId(
    (spec.projectNotes ?? []).map((note) => ({
      ...note,
      sourceIds: [...note.sourceIds].sort(),
      sourceCitations: normalizeSourceCitations(note.sourceCitations),
    }))
  );
  const technologyDecisions = byId(
    spec.technologyDecisions.map((decision) => ({
      ...decision,
      sourceIds: [...decision.sourceIds].sort(),
      sourceCitations: normalizeSourceCitations(decision.sourceCitations),
      reasons: [...decision.reasons].sort(),
      triggeredByRequirementIds: [...decision.triggeredByRequirementIds].sort(),
      excludedAlternatives: [...decision.excludedAlternatives].sort(),
      alternatives: [...decision.alternatives]
        .map((alternative) => ({
          ...alternative,
          excludedBy: alternative.excludedBy ? [...alternative.excludedBy].sort() : undefined,
        }))
        .sort(
          (left, right) =>
            right.score - left.score ||
            left.name.localeCompare(right.name) ||
            left.reason.localeCompare(right.reason)
        ),
    }))
  );
  return {
    ...spec,
    schemaVersion: spec.schemaVersion || PROJECT_SPEC_SCHEMA_VERSION,
    rulesetVersions: { ...RULESET_VERSIONS, ...spec.rulesetVersions },
    project: {
      ...spec.project,
      id: normalizeText(spec.project.id),
      name: normalizeText(spec.project.name),
      summary: normalizeText(spec.project.summary),
    },
    goals: byId(
      spec.goals.map((statement) => ({
        ...statement,
        sourceCitations: normalizeSourceCitations(statement.sourceCitations),
      }))
    ),
    audience: byId(
      spec.audience.map((statement) => ({
        ...statement,
        sourceCitations: normalizeSourceCitations(statement.sourceCitations),
      }))
    ),
    evidence,
    requirements,
    projectNotes,
    visual: {
      direction: byId(
        spec.visual.direction.map((statement) => ({
          ...statement,
          sourceCitations: normalizeSourceCitations(statement.sourceCitations),
        }))
      ),
      referenceEvidenceIds: [...spec.visual.referenceEvidenceIds].sort(),
    },
    behaviour: {
      flows: byId(spec.behaviour.flows),
      states: [...spec.behaviour.states].map(normalizeText).sort(),
    },
    structure: {
      pages: byId(spec.structure.pages),
      targetPlatforms: [...spec.structure.targetPlatforms].map(normalizeText).sort(),
    },
    assets: byId(
      spec.assets.map((asset) => ({
        ...asset,
        sourceCitations: normalizeSourceCitations(asset.sourceCitations),
      }))
    ),
    constraints: byId(
      spec.constraints.map((constraint) => ({
        ...constraint,
        sourceCitations: normalizeSourceCitations(constraint.sourceCitations),
      }))
    ),
    implementationPreferences: byId(
      spec.implementationPreferences.map((preference) => ({
        ...preference,
        sourceCitations: normalizeSourceCitations(preference.sourceCitations),
      }))
    ),
    technologyDecisions,
    decisions: byId(
      spec.decisions.map((decision) => ({
        ...decision,
        sourceCitations: normalizeSourceCitations(decision.sourceCitations),
      }))
    ),
    conflicts: byId(
      spec.conflicts.map((conflict) => ({
        ...conflict,
        sourceCitations: normalizeSourceCitations(conflict.sourceCitations),
      }))
    ),
    unresolved: byId(
      spec.unresolved.map((item) => ({
        ...item,
        sourceCitations: normalizeSourceCitations(item.sourceCitations),
      }))
    ),
    acceptanceCriteria: byId(
      spec.acceptanceCriteria.length > 0
        ? spec.acceptanceCriteria
        : requirements.flatMap((requirement) => requirement.acceptanceCriteria)
    ).map((criterion) => ({
      ...criterion,
      sourceCitations: normalizeSourceCitations(criterion.sourceCitations),
    })),
    profile: {
      id: spec.profile.id,
      answers: Object.fromEntries(
        Object.entries(spec.profile.answers).sort(([left], [right]) => left.localeCompare(right))
      ),
    },
  };
}

export function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalizeValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalizeValue(entry)])
    );
  }
  return value;
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value), null, 2);
}

export function canonicalDigest(spec: ProjectSpec): string {
  return stableHash(stableStringify(normalizeProjectSpec(spec)));
}

export interface ProjectSpecParseResult {
  spec: ProjectSpec | null;
  error: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

const ITEM_STATUSES = [
  'CAPTURED',
  'NEEDS_CLARIFICATION',
  'CONFIRMED',
  'CONFLICTING',
  'RECOMMENDED_NOT_ACCEPTED',
  'USER_CONFIRMED',
  'REJECTED',
  'SUPERSEDED',
  'UNRESOLVED',
] as const;
const AUTHORITIES = [
  'OBSERVED',
  'EXTRACTED',
  'USER_STATED',
  'USER_CONFIRMED',
  'DERIVED',
  'RECOMMENDED',
  'UNRESOLVED',
  'REJECTED',
  'SUPERSEDED',
] as const;
const REQUIREMENT_CATEGORIES = [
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
] as const;
const REQUIREMENT_PRIORITIES = ['MUST', 'SHOULD', 'COULD', 'WONT'] as const;
const REQUIREMENT_LIFECYCLES = [
  'CAPTURED',
  'NEEDS_CLARIFICATION',
  'CONFIRMED',
  'CONFLICTING',
  'SUPERSEDED',
  'REJECTED',
] as const;
const EVIDENCE_TYPES = [
  'IMAGE',
  'SCREENSHOT',
  'URL',
  'DOCUMENT',
  'SKETCH',
  'ARTWORK',
  'TEXT_STATEMENT',
  'ASSET',
] as const;
const IMAGE_FILE_FORMATS = ['PNG', 'JPEG', 'WEBP', 'UNKNOWN'] as const;
const IMAGE_EXTRACTION_STATUSES = ['EXTRACTED', 'UNSUPPORTED', 'FAILED'] as const;
const TEXT_EVIDENCE_FORMATS = ['TEXT', 'MARKDOWN', 'HTML', 'UNKNOWN'] as const;
const TEXT_EXTRACTION_STATUSES = ['EXTRACTED', 'UNSUPPORTED', 'FAILED'] as const;
const TEXT_LIST_KINDS = ['ORDERED', 'UNORDERED'] as const;
const TEXT_URL_SOURCES = ['PLAIN', 'MARKDOWN_LINK'] as const;
const TEXT_COLOUR_SYNTAXES = ['HEX', 'RGB', 'HSL'] as const;
const HTML_EXTRACTION_STATUSES = ['EXTRACTED', 'UNSUPPORTED', 'FAILED'] as const;
const HTML_LINK_KINDS = [
  'ABSOLUTE_HTTP',
  'ABSOLUTE_HTTPS',
  'RELATIVE',
  'FRAGMENT',
  'MAILTO',
  'TEL',
  'JAVASCRIPT',
  'DATA',
  'OTHER',
] as const;
const HTML_MEDIA_TAGS = ['IMG', 'PICTURE', 'SOURCE', 'VIDEO', 'AUDIO'] as const;
const HTML_CONTROL_TAGS = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'] as const;
const HTML_LANDMARK_TAGS = [
  'HEADER',
  'NAV',
  'MAIN',
  'SECTION',
  'ARTICLE',
  'ASIDE',
  'FOOTER',
] as const;
const HTML_COLOUR_SOURCES = ['STYLE_ATTRIBUTE', 'STYLE_BLOCK'] as const;
const EVIDENCE_CLASSIFICATIONS = [
  'LIKE',
  'DISLIKE',
  'REFERENCE',
  'MUST_MATCH_CHARACTER',
  'INSPIRATION_ONLY',
  'DO_NOT_COPY',
] as const;
const EVIDENCE_AREAS = [
  'LAYOUT',
  'COLOUR',
  'TYPOGRAPHY',
  'SPACING',
  'NAVIGATION',
  'COMPONENT_STYLE',
  'IMAGERY',
  'MOTION',
  'SCALE',
  'COMPOSITION',
  'GAMEPLAY',
  'CAMERA',
  'HUD',
  'ANIMATION',
  'OTHER',
] as const;
const PREFERENCE_AREAS = [
  'LANGUAGE',
  'FRONTEND_FRAMEWORK',
  'BACKEND_FRAMEWORK',
  'GAME_ENGINE',
  'DATABASE',
  'STYLING',
  'HOSTING',
  'CLOUD_PROVIDER',
  'MOBILE_FRAMEWORK',
  'DEPLOYMENT_MODEL',
  'OPERATING_SYSTEM',
  'LICENSE',
  'EXTERNAL_SERVICE',
] as const;
const PREFERENCE_STATES = [
  'REQUIRED',
  'PREFERRED',
  'DONT_MIND',
  'AVOID',
  'FORBIDDEN',
  'NOT_SURE',
] as const;
const CONSTRAINT_KINDS = [
  'OFFLINE',
  'REMOTE_API',
  'ACCOUNTS',
  'PRIVATE_CLOUD_DATA',
  'PLATFORM',
  'TECHNOLOGY',
  'CUSTOM',
] as const;

function isOneOf<T extends readonly string[]>(value: unknown, values: T): value is T[number] {
  return typeof value === 'string' && values.includes(value as T[number]);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isEvidenceCitation(value: unknown): value is EvidenceCitation {
  if (!isRecord(value)) return false;
  const shared =
    typeof value.evidenceId === 'string' &&
    value.evidenceId.length > 0 &&
    typeof value.sourceContentHash === 'string' &&
    value.sourceContentHash.length > 0 &&
    typeof value.extractorVersion === 'string' &&
    value.extractorVersion.length > 0;
  if (!shared) return false;
  if (value.kind === 'TEXT_RANGE') {
    const startOffset = value.startOffset;
    const endOffset = value.endOffset;
    const startLine = value.startLine;
    const endLine = value.endLine;
    return (
      value.coordinateSpace === 'NORMALIZED_TEXT' &&
      typeof startOffset === 'number' &&
      Number.isInteger(startOffset) &&
      startOffset >= 0 &&
      typeof endOffset === 'number' &&
      Number.isInteger(endOffset) &&
      endOffset > startOffset &&
      typeof startLine === 'number' &&
      Number.isInteger(startLine) &&
      startLine > 0 &&
      typeof endLine === 'number' &&
      Number.isInteger(endLine) &&
      endLine >= startLine &&
      typeof value.surfaceText === 'string' &&
      value.surfaceText.length > 0
    );
  }
  if (value.kind === 'WHOLE_EVIDENCE') return true;
  return (
    value.kind === 'IMAGE_FACT' &&
    value.fact === 'OBSERVED_COLOUR' &&
    typeof value.value === 'string' &&
    /^#[0-9A-F]{6}$/.test(value.value)
  );
}

function isPrimitiveRecord(value: unknown): boolean {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
    )
  );
}

function isTrace(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isOneOf(value.status, ITEM_STATUSES) &&
    isOneOf(value.authority, AUTHORITIES) &&
    isStringArray(value.sourceIds) &&
    (value.sourceCitations === undefined ||
      (Array.isArray(value.sourceCitations) && value.sourceCitations.every(isEvidenceCitation))) &&
    (value.priority === undefined || isOneOf(value.priority, REQUIREMENT_PRIORITIES)) &&
    (value.notes === undefined || typeof value.notes === 'string')
  );
}

function isStatement(value: unknown): value is Statement {
  return isRecord(value) && isTrace(value) && typeof value.text === 'string';
}

function isAcceptanceCriterion(value: unknown): value is AcceptanceCriterion {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.requirementId === 'string' &&
    typeof value.text === 'string' &&
    isOneOf(value.status, ['UNRESOLVED', 'CONFIRMED', 'REJECTED'] as const)
  );
}

function isRequirement(value: unknown): value is Requirement {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.entityId === 'string' &&
    typeof value.contentDigest === 'string' &&
    Number.isInteger(value.revision) &&
    (value.previousContentDigest === undefined ||
      typeof value.previousContentDigest === 'string') &&
    isOneOf(value.category, REQUIREMENT_CATEGORIES) &&
    typeof value.text === 'string' &&
    isOneOf(value.priority, REQUIREMENT_PRIORITIES) &&
    isOneOf(value.polarity, ['POSITIVE', 'NEGATIVE', 'NEUTRAL'] as const) &&
    (value.conflictKey === undefined || typeof value.conflictKey === 'string') &&
    isOneOf(value.lifecycle, REQUIREMENT_LIFECYCLES) &&
    Array.isArray(value.acceptanceCriteria) &&
    value.acceptanceCriteria.every(isAcceptanceCriterion) &&
    isStringArray(value.tags) &&
    (value.wordingOrigin === undefined ||
      isOneOf(value.wordingOrigin, [
        'EXACT_EVIDENCE_SURFACE',
        'USER_EDITED_FROM_EVIDENCE',
      ] as const))
  );
}

function isProjectNote(value: unknown): value is ProjectNote {
  return isRecord(value) && isTrace(value) && typeof value.text === 'string';
}

function isImageExtractionResult(value: unknown): value is ImageExtractionResult {
  if (!isRecord(value)) return false;
  const aspectRatio = value.aspectRatio;
  const aspectRatioNumerator = isRecord(aspectRatio) ? aspectRatio.numerator : undefined;
  const aspectRatioDenominator = isRecord(aspectRatio) ? aspectRatio.denominator : undefined;
  const positiveInteger = (candidate: unknown): candidate is number =>
    typeof candidate === 'number' && Number.isInteger(candidate) && candidate > 0;
  const aspectRatioValid =
    aspectRatio === undefined ||
    (positiveInteger(aspectRatioNumerator) && positiveInteger(aspectRatioDenominator));
  const byteSizeValid =
    typeof value.byteSize === 'number' && Number.isInteger(value.byteSize) && value.byteSize >= 0;
  return (
    typeof value.evidenceId === 'string' &&
    value.evidenceId.length > 0 &&
    value.authority === 'EXTRACTED' &&
    typeof value.extractorVersion === 'string' &&
    value.extractorVersion.length > 0 &&
    typeof value.sourceContentHash === 'string' &&
    value.sourceContentHash.length > 0 &&
    isOneOf(value.format, IMAGE_FILE_FORMATS) &&
    byteSizeValid &&
    (value.width === undefined || positiveInteger(value.width)) &&
    (value.height === undefined || positiveInteger(value.height)) &&
    aspectRatioValid &&
    isStringArray(value.palette) &&
    value.palette.every((colour) => /^#[0-9A-F]{6}$/.test(colour)) &&
    isOneOf(value.status, IMAGE_EXTRACTION_STATUSES) &&
    isStringArray(value.warnings) &&
    (value.error === undefined || typeof value.error === 'string')
  );
}

function isTextExtractionResult(value: unknown): value is TextExtractionResult {
  if (!isRecord(value)) return false;
  const nonNegativeInteger = (candidate: unknown): candidate is number =>
    typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= 0;
  const positiveInteger = (candidate: unknown): candidate is number =>
    typeof candidate === 'number' && Number.isInteger(candidate) && candidate > 0;
  const positioned = (candidate: unknown): candidate is Record<string, unknown> =>
    isRecord(candidate) &&
    positiveInteger(candidate.line) &&
    nonNegativeInteger(candidate.startOffset) &&
    nonNegativeInteger(candidate.endOffset) &&
    candidate.endOffset >= candidate.startOffset;
  const headingsValid =
    Array.isArray(value.headings) &&
    value.headings.every(
      (heading: unknown) =>
        positioned(heading) &&
        typeof heading.level === 'number' &&
        Number.isInteger(heading.level) &&
        heading.level >= 1 &&
        heading.level <= 6 &&
        typeof heading.text === 'string'
    );
  const listsValid =
    Array.isArray(value.lists) &&
    value.lists.every(
      (list: unknown) =>
        positioned(list) &&
        isOneOf(list.kind, TEXT_LIST_KINDS) &&
        typeof list.marker === 'string' &&
        typeof list.text === 'string'
    );
  const urlsValid =
    Array.isArray(value.urls) &&
    value.urls.every(
      (url: unknown) =>
        positioned(url) &&
        isOneOf(url.source, TEXT_URL_SOURCES) &&
        typeof url.url === 'string' &&
        (url.surfaceText === undefined || typeof url.surfaceText === 'string')
    );
  const coloursValid =
    Array.isArray(value.colourCodes) &&
    value.colourCodes.every(
      (colour: unknown) =>
        positioned(colour) &&
        isOneOf(colour.syntax, TEXT_COLOUR_SYNTAXES) &&
        typeof colour.raw === 'string' &&
        /^#[0-9A-F]{6}$/.test(String(colour.canonical))
    );
  const codeBlocksValid =
    Array.isArray(value.codeBlocks) &&
    value.codeBlocks.every(
      (codeBlock: unknown) =>
        positioned(codeBlock) &&
        (codeBlock.language === null || typeof codeBlock.language === 'string')
    );
  return (
    typeof value.evidenceId === 'string' &&
    value.evidenceId.length > 0 &&
    value.authority === 'EXTRACTED' &&
    typeof value.extractorVersion === 'string' &&
    value.extractorVersion.length > 0 &&
    typeof value.sourceContentHash === 'string' &&
    value.sourceContentHash.length > 0 &&
    isOneOf(value.format, TEXT_EVIDENCE_FORMATS) &&
    nonNegativeInteger(value.byteSize) &&
    value.encoding === 'UTF-8' &&
    nonNegativeInteger(value.lineCount) &&
    nonNegativeInteger(value.nonEmptyLineCount) &&
    nonNegativeInteger(value.characterCount) &&
    nonNegativeInteger(value.wordCount) &&
    headingsValid &&
    listsValid &&
    urlsValid &&
    coloursValid &&
    codeBlocksValid &&
    isOneOf(value.status, TEXT_EXTRACTION_STATUSES) &&
    isStringArray(value.warnings) &&
    (value.error === undefined || typeof value.error === 'string')
  );
}

function isHtmlExtractionResult(value: unknown): value is HtmlExtractionResult {
  if (!isRecord(value)) return false;
  const nonNegativeInteger = (candidate: unknown): candidate is number =>
    typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= 0;
  const optionalString = (candidate: unknown): boolean =>
    candidate === undefined || typeof candidate === 'string';
  const ordered = (candidate: unknown): candidate is Record<string, unknown> =>
    isRecord(candidate) && nonNegativeInteger(candidate.order);
  const counts = value.counts;
  const countsValid =
    isRecord(counts) &&
    [
      'elements',
      'headings',
      'links',
      'media',
      'forms',
      'controls',
      'buttons',
      'scripts',
      'stylesheets',
      'styleBlocks',
      'landmarks',
      'classAttributes',
      'idAttributes',
      'eventHandlerAttributes',
    ].every((key) => nonNegativeInteger(counts[key]));
  const headingsValid =
    Array.isArray(value.headings) &&
    value.headings.every(
      (heading: unknown) =>
        ordered(heading) &&
        typeof heading.level === 'number' &&
        Number.isInteger(heading.level) &&
        heading.level >= 1 &&
        heading.level <= 6 &&
        typeof heading.text === 'string' &&
        optionalString(heading.id)
    );
  const landmarksValid =
    Array.isArray(value.landmarks) &&
    value.landmarks.every(
      (landmark: unknown) =>
        ordered(landmark) &&
        isOneOf(landmark.tag, HTML_LANDMARK_TAGS) &&
        optionalString(landmark.role)
    );
  const ariaRolesValid =
    Array.isArray(value.ariaRoles) &&
    value.ariaRoles.every(
      (role: unknown) =>
        ordered(role) && typeof role.tag === 'string' && typeof role.role === 'string'
    );
  const linksValid =
    Array.isArray(value.links) &&
    value.links.every(
      (link: unknown) =>
        ordered(link) &&
        typeof link.text === 'string' &&
        optionalString(link.href) &&
        optionalString(link.target) &&
        optionalString(link.rel) &&
        (link.kind === undefined || isOneOf(link.kind, HTML_LINK_KINDS))
    );
  const mediaValid =
    Array.isArray(value.media) &&
    value.media.every(
      (media: unknown) =>
        ordered(media) &&
        isOneOf(media.tag, HTML_MEDIA_TAGS) &&
        optionalString(media.src) &&
        optionalString(media.srcset) &&
        optionalString(media.alt) &&
        optionalString(media.width) &&
        optionalString(media.height) &&
        optionalString(media.loading)
    );
  const formsValid =
    Array.isArray(value.forms) &&
    value.forms.every(
      (form: unknown) =>
        ordered(form) &&
        optionalString(form.method) &&
        optionalString(form.action) &&
        nonNegativeInteger(form.controlCount)
    );
  const controlsValid =
    Array.isArray(value.controls) &&
    value.controls.every(
      (control: unknown) =>
        ordered(control) &&
        isOneOf(control.tag, HTML_CONTROL_TAGS) &&
        optionalString(control.type) &&
        optionalString(control.name) &&
        typeof control.required === 'boolean' &&
        optionalString(control.autocomplete) &&
        optionalString(control.placeholder) &&
        optionalString(control.text) &&
        (control.formOrder === undefined || nonNegativeInteger(control.formOrder))
    );
  const buttonsValid =
    Array.isArray(value.buttons) &&
    value.buttons.every(
      (button: unknown) =>
        ordered(button) &&
        typeof button.text === 'string' &&
        optionalString(button.type) &&
        optionalString(button.name) &&
        (button.formOrder === undefined || nonNegativeInteger(button.formOrder))
    );
  const scriptsValid =
    Array.isArray(value.scripts) &&
    value.scripts.every(
      (script: unknown) =>
        ordered(script) &&
        optionalString(script.src) &&
        optionalString(script.type) &&
        typeof script.module === 'boolean' &&
        typeof script.inline === 'boolean'
    );
  const stylesheetsValid =
    Array.isArray(value.stylesheets) &&
    value.stylesheets.every(
      (stylesheet: unknown) => ordered(stylesheet) && optionalString(stylesheet.href)
    );
  const coloursValid =
    Array.isArray(value.colourLiterals) &&
    value.colourLiterals.every(
      (colour: unknown) =>
        ordered(colour) &&
        isOneOf(colour.source, HTML_COLOUR_SOURCES) &&
        typeof colour.raw === 'string' &&
        /^#[0-9A-F]{6}$/.test(String(colour.canonical))
    );
  const byteSizeValid =
    typeof value.byteSize === 'number' && Number.isInteger(value.byteSize) && value.byteSize >= 0;
  return (
    typeof value.evidenceId === 'string' &&
    value.evidenceId.length > 0 &&
    value.authority === 'EXTRACTED' &&
    typeof value.extractorVersion === 'string' &&
    value.extractorVersion.length > 0 &&
    typeof value.sourceContentHash === 'string' &&
    value.sourceContentHash.length > 0 &&
    value.format === 'HTML' &&
    byteSizeValid &&
    value.encoding === 'UTF-8' &&
    typeof value.doctypePresent === 'boolean' &&
    optionalString(value.title) &&
    optionalString(value.lang) &&
    optionalString(value.metaCharset) &&
    optionalString(value.metaViewport) &&
    optionalString(value.metaDescription) &&
    optionalString(value.canonicalLinkHref) &&
    optionalString(value.baseHref) &&
    countsValid &&
    headingsValid &&
    landmarksValid &&
    ariaRolesValid &&
    linksValid &&
    mediaValid &&
    formsValid &&
    controlsValid &&
    buttonsValid &&
    scriptsValid &&
    stylesheetsValid &&
    nonNegativeInteger(value.styleBlockCount) &&
    coloursValid &&
    isOneOf(value.status, HTML_EXTRACTION_STATUSES) &&
    isStringArray(value.warnings) &&
    (value.error === undefined || typeof value.error === 'string')
  );
}

function isEvidence(value: unknown): value is EvidenceItem {
  return (
    isRecord(value) &&
    isTrace(value) &&
    isOneOf(value.type, EVIDENCE_TYPES) &&
    typeof value.hash === 'string' &&
    typeof value.source === 'string' &&
    isPrimitiveRecord(value.metadata) &&
    (value.palette === undefined || isStringArray(value.palette)) &&
    (value.imageFacts === undefined ||
      (isImageExtractionResult(value.imageFacts) &&
        value.imageFacts.evidenceId === value.id &&
        value.imageFacts.sourceContentHash === value.hash)) &&
    (value.textFacts === undefined ||
      (isTextExtractionResult(value.textFacts) &&
        value.textFacts.evidenceId === value.id &&
        value.textFacts.sourceContentHash === value.hash)) &&
    (value.htmlFacts === undefined ||
      (isHtmlExtractionResult(value.htmlFacts) &&
        value.htmlFacts.evidenceId === value.id &&
        value.htmlFacts.sourceContentHash === value.hash)) &&
    isStringArray(value.annotations) &&
    isStringArray(value.relationships) &&
    Array.isArray(value.classifications) &&
    value.classifications.every(
      (classification: unknown) =>
        isRecord(classification) &&
        isOneOf(classification.classification, EVIDENCE_CLASSIFICATIONS) &&
        Array.isArray(classification.areas) &&
        classification.areas.every((area) => isOneOf(area, EVIDENCE_AREAS)) &&
        (classification.note === undefined || typeof classification.note === 'string') &&
        isOneOf(classification.authority, AUTHORITIES)
    )
  );
}

function isAsset(value: unknown): value is Asset {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.name === 'string' &&
    typeof value.type === 'string' &&
    isStringArray(value.sourceEvidenceIds) &&
    typeof value.required === 'boolean'
  );
}

function isConstraint(value: unknown): value is Constraint {
  return (
    isRecord(value) &&
    isTrace(value) &&
    isOneOf(value.kind, CONSTRAINT_KINDS) &&
    isOneOf(value.mode, ['MUST', 'MUST_NOT'] as const) &&
    typeof value.value === 'string'
  );
}

function isImplementationPreference(value: unknown): value is ImplementationPreference {
  return (
    isRecord(value) &&
    isTrace(value) &&
    isOneOf(value.area, PREFERENCE_AREAS) &&
    typeof value.subject === 'string' &&
    isOneOf(value.state, PREFERENCE_STATES) &&
    (value.rationale === undefined || typeof value.rationale === 'string')
  );
}

function isTechnologyDecision(value: unknown): value is TechnologyDecision {
  return (
    isRecord(value) &&
    isTrace(value) &&
    isOneOf(value.area, PREFERENCE_AREAS) &&
    (typeof value.selected === 'string' || value.selected === null) &&
    (typeof value.score === 'number' || value.score === null) &&
    isStringArray(value.reasons) &&
    isStringArray(value.triggeredByRequirementIds) &&
    isStringArray(value.excludedAlternatives) &&
    Array.isArray(value.alternatives) &&
    value.alternatives.every(
      (alternative: unknown) =>
        isRecord(alternative) &&
        typeof alternative.name === 'string' &&
        typeof alternative.score === 'number' &&
        typeof alternative.reason === 'string' &&
        (alternative.excludedBy === undefined || isStringArray(alternative.excludedBy))
    ) &&
    typeof value.rulesetVersion === 'string' &&
    typeof value.catalogueVersion === 'string' &&
    (value.userDecision === undefined ||
      (isRecord(value.userDecision) &&
        isOneOf(value.userDecision.type, [
          'ACCEPT_RECOMMENDATION',
          'REJECT_RECOMMENDATION',
          'ACCEPT_ALTERNATIVE',
        ] as const) &&
        (typeof value.userDecision.selected === 'string' || value.userDecision.selected === null) &&
        isOneOf(value.userDecision.authority, ['USER_CONFIRMED', 'REJECTED'] as const)))
  );
}

function isPage(value: unknown): value is PageDefinition {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.name === 'string' &&
    typeof value.route === 'string' &&
    typeof value.purpose === 'string'
  );
}

function isUserFlow(value: unknown): value is UserFlow {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.name === 'string' &&
    isStringArray(value.steps) &&
    isStringArray(value.states)
  );
}

function isDecision(value: unknown): value is Decision {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.prompt === 'string' &&
    isStringArray(value.options) &&
    (typeof value.selected === 'string' || value.selected === null) &&
    (value.resolution === undefined || typeof value.resolution === 'string')
  );
}

function isConflict(value: unknown): value is Conflict {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.kind === 'string' &&
    typeof value.message === 'string' &&
    isStringArray(value.relatedIds) &&
    typeof value.blocking === 'boolean' &&
    (value.resolution === undefined || typeof value.resolution === 'string')
  );
}

function isUnresolved(value: unknown): value is UnresolvedItem {
  return (
    isRecord(value) &&
    isTrace(value) &&
    typeof value.category === 'string' &&
    typeof value.prompt === 'string' &&
    typeof value.blocking === 'boolean' &&
    isStringArray(value.relatedIds)
  );
}

function isArrayOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard);
}

export function isProjectSpec(value: unknown): value is ProjectSpec {
  if (!isRecord(value)) return false;
  const project = value.project;
  const profile = value.profile;
  const rulesets = value.rulesetVersions;
  const requiredCollections = [
    'goals',
    'audience',
    'evidence',
    'requirements',
    'assets',
    'constraints',
    'implementationPreferences',
    'technologyDecisions',
    'decisions',
    'conflicts',
    'unresolved',
    'acceptanceCriteria',
  ];
  const rulesetsValid =
    isRecord(rulesets) &&
    Object.keys(RULESET_VERSIONS).every(
      (key) => rulesets[key] === RULESET_VERSIONS[key as keyof typeof RULESET_VERSIONS]
    ) &&
    Object.keys(rulesets).every((key) => key in RULESET_VERSIONS);
  const profileAnswersValid =
    isRecord(profile) &&
    isRecord(profile.answers) &&
    Object.values(profile.answers).every(
      (answer) =>
        typeof answer === 'string' ||
        typeof answer === 'number' ||
        typeof answer === 'boolean' ||
        isStringArray(answer)
    );
  return (
    value.schemaVersion === PROJECT_SPEC_SCHEMA_VERSION &&
    rulesetsValid &&
    isRecord(project) &&
    typeof project.id === 'string' &&
    typeof project.name === 'string' &&
    (project.type === 'WEBSITE' || project.type === 'GAME' || project.type === 'MOBILE_APP') &&
    typeof project.summary === 'string' &&
    isOneOf(project.lifecycle, [
      'DRAFT',
      'INCOMPLETE',
      'NEEDS_DECISIONS',
      'CONFLICTING',
      'READY_TO_BUILD',
    ] as const) &&
    isRecord(profile) &&
    profile.id === project.type &&
    profileAnswersValid &&
    isRecord(value.visual) &&
    isArrayOf(value.visual.direction, isStatement) &&
    isStringArray(value.visual.referenceEvidenceIds) &&
    isRecord(value.behaviour) &&
    isArrayOf(value.behaviour.flows, isUserFlow) &&
    isStringArray(value.behaviour.states) &&
    isRecord(value.structure) &&
    isArrayOf(value.structure.pages, isPage) &&
    isStringArray(value.structure.targetPlatforms) &&
    isRecord(value.provenance) &&
    value.provenance.normalizationVersion === PROJECT_SPEC_SCHEMA_VERSION &&
    (value.provenance.source === 'LOCAL' ||
      value.provenance.source === 'CLOUD' ||
      value.provenance.source === 'IMPORT') &&
    requiredCollections.every((key) => Array.isArray(value[key])) &&
    isArrayOf(value.goals, isStatement) &&
    isArrayOf(value.audience, isStatement) &&
    isArrayOf(value.evidence, isEvidence) &&
    isArrayOf(value.requirements, isRequirement) &&
    (value.projectNotes === undefined || isArrayOf(value.projectNotes, isProjectNote)) &&
    isArrayOf(value.assets, isAsset) &&
    isArrayOf(value.constraints, isConstraint) &&
    isArrayOf(value.implementationPreferences, isImplementationPreference) &&
    isArrayOf(value.technologyDecisions, isTechnologyDecision) &&
    isArrayOf(value.decisions, isDecision) &&
    isArrayOf(value.conflicts, isConflict) &&
    isArrayOf(value.unresolved, isUnresolved) &&
    isArrayOf(value.acceptanceCriteria, isAcceptanceCriterion)
  );
}

export function parseProjectSpec(raw: string): ProjectSpecParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { spec: null, error: 'Saved draft contains invalid JSON.' };
  }
  if (!isProjectSpec(parsed)) {
    return { spec: null, error: 'Saved draft is not a compatible ProjectSpec.' };
  }
  try {
    return { spec: normalizeProjectSpec(parsed), error: null };
  } catch {
    return { spec: null, error: 'Saved draft is structurally invalid.' };
  }
}
