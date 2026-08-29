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

export type ProjectType = 'WEBSITE' | 'GAME';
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

export interface Trace {
  id: string;
  status: ItemStatus;
  authority: Authority;
  sourceIds: string[];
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
}

export interface EvidenceItem extends Trace {
  type: EvidenceType;
  hash: string;
  source: string;
  metadata: Record<string, string | number | boolean>;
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

export function normalizeProjectSpec(spec: ProjectSpec): ProjectSpec {
  const requirements = byId(
    spec.requirements.map((requirement) => ({
      ...requirement,
      sourceIds: [...requirement.sourceIds].sort(),
      tags: [...requirement.tags].sort(),
      acceptanceCriteria: byId(requirement.acceptanceCriteria),
    }))
  );
  const evidence = byId(
    spec.evidence.map((item) => ({
      ...item,
      sourceIds: [...item.sourceIds].sort(),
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
  const technologyDecisions = byId(
    spec.technologyDecisions.map((decision) => ({
      ...decision,
      sourceIds: [...decision.sourceIds].sort(),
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
    goals: byId(spec.goals),
    audience: byId(spec.audience),
    evidence,
    requirements,
    visual: {
      direction: byId(spec.visual.direction),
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
    assets: byId(spec.assets),
    constraints: byId(spec.constraints),
    implementationPreferences: byId(spec.implementationPreferences),
    technologyDecisions,
    decisions: byId(spec.decisions),
    conflicts: byId(spec.conflicts),
    unresolved: byId(spec.unresolved),
    acceptanceCriteria: byId(
      spec.acceptanceCriteria.length > 0
        ? spec.acceptanceCriteria
        : requirements.flatMap((requirement) => requirement.acceptanceCriteria)
    ),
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

export function isProjectSpec(value: unknown): value is ProjectSpec {
  if (!isRecord(value)) return false;
  const project = value.project;
  const profile = value.profile;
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
  const requirementsValid =
    Array.isArray(value.requirements) &&
    value.requirements.every(
      (requirement) =>
        isRecord(requirement) &&
        typeof requirement.entityId === 'string' &&
        typeof requirement.contentDigest === 'string' &&
        typeof requirement.revision === 'number' &&
        typeof requirement.text === 'string' &&
        Array.isArray(requirement.acceptanceCriteria) &&
        Array.isArray(requirement.tags)
    );
  const evidenceValid =
    Array.isArray(value.evidence) &&
    value.evidence.every(
      (evidence) =>
        isRecord(evidence) &&
        typeof evidence.hash === 'string' &&
        typeof evidence.source === 'string' &&
        Array.isArray(evidence.classifications)
    );
  const technologyDecisionsValid =
    Array.isArray(value.technologyDecisions) &&
    value.technologyDecisions.every(
      (decision) =>
        isRecord(decision) &&
        typeof decision.rulesetVersion === 'string' &&
        typeof decision.catalogueVersion === 'string'
    );
  return (
    value.schemaVersion === PROJECT_SPEC_SCHEMA_VERSION &&
    isRecord(value.rulesetVersions) &&
    isRecord(project) &&
    typeof project.id === 'string' &&
    typeof project.name === 'string' &&
    (project.type === 'WEBSITE' || project.type === 'GAME') &&
    typeof project.summary === 'string' &&
    typeof project.lifecycle === 'string' &&
    isRecord(profile) &&
    profile.id === project.type &&
    isRecord(profile.answers) &&
    isRecord(value.visual) &&
    Array.isArray(value.visual.direction) &&
    Array.isArray(value.visual.referenceEvidenceIds) &&
    isRecord(value.behaviour) &&
    Array.isArray(value.behaviour.flows) &&
    Array.isArray(value.behaviour.states) &&
    isRecord(value.structure) &&
    Array.isArray(value.structure.pages) &&
    Array.isArray(value.structure.targetPlatforms) &&
    isRecord(value.provenance) &&
    typeof value.provenance.normalizationVersion === 'string' &&
    (value.provenance.source === 'LOCAL' ||
      value.provenance.source === 'CLOUD' ||
      value.provenance.source === 'IMPORT') &&
    requiredCollections.every((key) => Array.isArray(value[key])) &&
    requirementsValid &&
    evidenceValid &&
    technologyDecisionsValid
  );
}

export function parseProjectSpec(raw: string): ProjectSpecParseResult {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isProjectSpec(parsed)) {
      return { spec: null, error: 'Saved draft is not a compatible ProjectSpec.' };
    }
    return { spec: normalizeProjectSpec(parsed), error: null };
  } catch {
    return { spec: null, error: 'Saved draft contains invalid JSON.' };
  }
}
