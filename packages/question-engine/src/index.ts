import {
  createEmptyProjectSpec,
  createRequirement,
  createStatement,
  stableId,
  type ImplementationPreference,
  type ProjectSpec,
  type ProjectType,
  type RequirementCategory,
} from '../../project-spec/src/index';

export type AnswerType =
  | 'single'
  | 'multiple'
  | 'boolean'
  | 'text'
  | 'number'
  | 'range'
  | 'ordered'
  | 'preference'
  | 'technology-preference';

export type QuestionCategory = RequirementCategory | 'PROJECT' | 'STRUCTURE';

export interface QuestionOption {
  label: string;
  value: string;
  helpText?: string;
}

export interface ApplicabilityCondition {
  questionId: string;
  equals?: string | number | boolean;
  oneOf?: Array<string | number | boolean>;
  notEquals?: string | number | boolean;
}

export interface QuestionDefinition {
  id: string;
  profile: ProjectType | 'COMMON';
  category: QuestionCategory;
  prompt: string;
  helpText?: string;
  answerType: AnswerType;
  options?: QuestionOption[];
  required: boolean;
  appliesWhen?: ApplicabilityCondition[];
  dependsOn?: string[];
  produces: string[];
  validation?: (value: unknown) => string | null;
  followUps?: string[];
}

export type QuestionAnswers = Record<string, unknown>;

export interface AnswerValidation {
  valid: boolean;
  message?: string;
}

function conditionMatches(condition: ApplicabilityCondition, answers: QuestionAnswers): boolean {
  const answer = answers[condition.questionId];
  if (condition.equals !== undefined) return answer === condition.equals;
  if (condition.notEquals !== undefined) return answer !== condition.notEquals;
  if (condition.oneOf) return condition.oneOf.includes(answer as never);
  return Boolean(answer);
}

function hasAnswer(value: unknown): boolean {
  return Array.isArray(value)
    ? value.length > 0
    : value !== undefined && value !== null && String(value).trim() !== '';
}

export function questionApplies(
  question: QuestionDefinition,
  answers: QuestionAnswers,
  profile: ProjectType
): boolean {
  if (question.profile !== 'COMMON' && question.profile !== profile) return false;
  const dependenciesSatisfied = (question.dependsOn ?? []).every((questionId) =>
    hasAnswer(answers[questionId])
  );
  return (
    dependenciesSatisfied &&
    (question.appliesWhen ?? []).every((condition) => conditionMatches(condition, answers))
  );
}

/** Remove answers to profile questions whose dependencies/applicability no longer hold. */
export function normalizeQuestionAnswers(
  definitions: QuestionDefinition[],
  answers: QuestionAnswers,
  profile: ProjectType
): QuestionAnswers {
  const normalized = { ...answers };
  let changed = true;
  while (changed) {
    changed = false;
    for (const question of definitions) {
      if (
        Object.prototype.hasOwnProperty.call(normalized, question.id) &&
        !questionApplies(question, normalized, profile)
      ) {
        delete normalized[question.id];
        changed = true;
      }
    }
  }
  return normalized;
}

export function validateAnswer(question: QuestionDefinition, value: unknown): AnswerValidation {
  if (question.answerType === 'multiple' || question.answerType === 'ordered') {
    if (!Array.isArray(value) || (question.required && value.length === 0)) {
      return { valid: false, message: 'Choose at least one option.' };
    }
  } else if (question.answerType === 'boolean') {
    if (question.required && typeof value !== 'boolean') {
      return { valid: false, message: 'Choose yes or no.' };
    }
  } else if (
    question.required &&
    (value === undefined || value === null || String(value).trim() === '')
  ) {
    return { valid: false, message: 'This answer is required.' };
  }

  const customMessage = question.validation?.(value);
  return customMessage ? { valid: false, message: customMessage } : { valid: true };
}

export function getRelevantQuestions(
  definitions: QuestionDefinition[],
  answers: QuestionAnswers,
  profile: ProjectType
): QuestionDefinition[] {
  return definitions.filter(
    (question) =>
      question.required &&
      questionApplies(question, answers, profile) &&
      !hasAnswer(answers[question.id])
  );
}

export function getNextQuestion(
  definitions: QuestionDefinition[],
  answers: QuestionAnswers,
  profile: ProjectType
): QuestionDefinition | null {
  return getRelevantQuestions(definitions, answers, profile)[0] ?? null;
}

export function applyQuestionAnswer(
  spec: ProjectSpec,
  question: QuestionDefinition,
  value: unknown,
  definitions: QuestionDefinition[] = []
): ProjectSpec {
  const answers = normalizeQuestionAnswers(
    definitions,
    { ...spec.profile.answers, [question.id]: value as never },
    spec.project.type
  ) as ProjectSpec['profile']['answers'];
  const next: ProjectSpec = { ...spec, profile: { ...spec.profile, answers } };

  switch (question.id) {
    case 'common.project-name':
      return {
        ...next,
        project: {
          ...next.project,
          id: stableId('project', next.project.type, String(value)),
          name: String(value).trim(),
        },
      };
    case 'common.project-summary':
      return { ...next, project: { ...next.project, summary: String(value).trim() } };
    case 'common.goal':
      return { ...next, goals: [createStatement(String(value), 'goal')] };
    case 'common.audience':
      return { ...next, audience: [createStatement(String(value), 'audience')] };
    case 'common.platforms':
      return {
        ...next,
        structure: {
          ...next.structure,
          targetPlatforms: Array.isArray(value) ? value.map(String) : [String(value)],
        },
      };
    case 'common.requirements': {
      const lines = String(value)
        .split(/\r?\n|;/)
        .map((line) => line.trim())
        .filter(Boolean);
      const requirements = lines.map((text) =>
        createRequirement({
          text,
          category: 'FUNCTIONAL',
          priority: 'MUST',
          authority: 'USER_STATED',
          sourceIds: [question.id],
        })
      );
      return {
        ...next,
        requirements,
        acceptanceCriteria: requirements.flatMap((requirement) => requirement.acceptanceCriteria),
      };
    }
    case 'website.pages': {
      const pages = String(value)
        .split(/\r?\n|,|;/)
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => ({
          id: stableId('page', name),
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [question.id],
          name,
          route: `/${name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '')}`,
          purpose: `${name} page`,
        }));
      return { ...next, structure: { ...next.structure, pages } };
    }
    case 'website.auth':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'Users can create an account and sign in.'
          : 'The product does not require user accounts.',
        'FUNCTIONAL',
        question.id
      );
    case 'website.data':
      return addCapturedRequirement(
        next,
        `The product stores this data: ${String(value)}.`,
        'TECHNICAL',
        question.id
      );
    case 'website.payments':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The product supports a payment flow.'
          : 'The product does not require payments.',
        'BUSINESS',
        question.id
      );
    case 'website.responsive':
      return addCapturedRequirement(
        next,
        `The interface supports these screen sizes: ${Array.isArray(value) ? value.join(', ') : String(value)}.`,
        'BEHAVIOURAL',
        question.id
      );
    case 'website.accessibility':
      return addCapturedRequirement(
        next,
        `The interface follows this accessibility target: ${String(value)}.`,
        'ACCESSIBILITY',
        question.id
      );
    case 'website.seo':
      return addCapturedRequirement(
        next,
        value === true
          ? 'The website is discoverable through search engines.'
          : 'Search visibility is not a first-release requirement.',
        'CONTENT',
        question.id
      );
    case 'game.multiplayer':
      return addCapturedRequirement(
        next,
        `The game supports ${String(value)}.`,
        'TECHNICAL',
        question.id
      );
    case 'game.art-direction':
      return {
        ...next,
        visual: { ...next.visual, direction: [createStatement(String(value), 'visual')] },
      };
    case 'game.engine': {
      const subject = String(value);
      const state = subject === 'DONT_MIND' ? 'DONT_MIND' : 'PREFERRED';
      const preference: ImplementationPreference = {
        id: stableId('preference', 'GAME_ENGINE', subject, state),
        status: 'CAPTURED',
        authority: 'USER_STATED',
        sourceIds: [question.id],
        area: 'GAME_ENGINE',
        subject: subject === 'DONT_MIND' ? 'Game engine' : subject,
        state,
      };
      return {
        ...next,
        implementationPreferences: [
          ...next.implementationPreferences.filter((item) => item.area !== 'GAME_ENGINE'),
          preference,
        ],
      };
    }
    case 'website.frontend': {
      const subject = String(value);
      const state = subject === 'DONT_MIND' ? 'DONT_MIND' : 'PREFERRED';
      const preference: ImplementationPreference = {
        id: stableId('preference', 'FRONTEND_FRAMEWORK', subject, state),
        status: 'CAPTURED',
        authority: 'USER_STATED',
        sourceIds: [question.id],
        area: 'FRONTEND_FRAMEWORK',
        subject: subject === 'DONT_MIND' ? 'Frontend framework' : subject,
        state,
      };
      return {
        ...next,
        implementationPreferences: [
          ...next.implementationPreferences.filter((item) => item.area !== 'FRONTEND_FRAMEWORK'),
          preference,
        ],
      };
    }
    case 'website.hosting': {
      const subject = String(value).trim();
      const state = /not sure/i.test(subject) ? 'NOT_SURE' : 'PREFERRED';
      const preference: ImplementationPreference = {
        id: stableId('preference', 'HOSTING', subject, state),
        status: 'CAPTURED',
        authority: 'USER_STATED',
        sourceIds: [question.id],
        area: 'HOSTING',
        subject,
        state,
      };
      return {
        ...next,
        implementationPreferences: [
          ...next.implementationPreferences.filter((item) => item.area !== 'HOSTING'),
          preference,
        ],
      };
    }
    default:
      return next;
  }
}

function addCapturedRequirement(
  spec: ProjectSpec,
  text: string,
  category: RequirementCategory,
  sourceId: string
): ProjectSpec {
  const requirement = createRequirement({
    text,
    category,
    priority: 'MUST',
    authority: 'USER_STATED',
    sourceIds: [sourceId],
  });
  const requirements = [
    ...spec.requirements.filter((item) => item.id !== requirement.id),
    requirement,
  ];
  return {
    ...spec,
    requirements,
    acceptanceCriteria: requirements.flatMap((item) => item.acceptanceCriteria),
  };
}

/**
 * Rebuild answer-derived semantic state from the canonical answer set. This
 * is the safe backtracking primitive: an answer made irrelevant is removed,
 * and requirements/preferences derived from it are not carried forward.
 */
export function rebuildProjectFromAnswers(
  baseSpec: ProjectSpec,
  answers: QuestionAnswers,
  profile: ProjectType,
  definitions: QuestionDefinition[]
): ProjectSpec {
  const normalizedAnswers = normalizeQuestionAnswers(definitions, answers, profile);
  let rebuilt = createEmptyProjectSpec({
    name: 'Untitled project',
    type: profile,
    source: baseSpec.provenance.source,
  });
  for (const question of definitions) {
    const value = normalizedAnswers[question.id];
    if (!hasAnswer(value) || !questionApplies(question, normalizedAnswers, profile)) continue;
    rebuilt = applyQuestionAnswer(rebuilt, question, value, []);
  }

  const questionIds = new Set(definitions.map((question) => question.id));
  const preservedRequirements = baseSpec.requirements.filter((requirement) =>
    requirement.sourceIds.every((sourceId) => !questionIds.has(sourceId))
  );
  const preservedPreferences = baseSpec.implementationPreferences.filter((preference) =>
    preference.sourceIds.every((sourceId) => !questionIds.has(sourceId))
  );
  const existingRequirements = new Map(
    baseSpec.requirements.map((requirement) => [requirement.id, requirement])
  );
  const requirements = [
    ...new Map(
      [...preservedRequirements, ...rebuilt.requirements].map((requirement) => [
        requirement.id,
        (() => {
          const existing = existingRequirements.get(requirement.id);
          return existing &&
            (existing.contentDigest === requirement.contentDigest ||
              existing.revision > requirement.revision)
            ? existing
            : requirement;
        })(),
      ])
    ).values(),
  ];
  const existingPreferences = new Map(
    baseSpec.implementationPreferences.map((preference) => [preference.id, preference])
  );
  const implementationPreferences = [
    ...new Map(
      [...preservedPreferences, ...rebuilt.implementationPreferences].map((preference) => [
        preference.id,
        existingPreferences.get(preference.id) ?? preference,
      ])
    ).values(),
  ];
  return {
    ...rebuilt,
    project: { ...rebuilt.project, lifecycle: 'DRAFT' },
    requirements,
    acceptanceCriteria: requirements.flatMap((requirement) => requirement.acceptanceCriteria),
    implementationPreferences,
    evidence: baseSpec.evidence,
    assets: baseSpec.assets,
    constraints: baseSpec.constraints,
    decisions: baseSpec.decisions,
    visual: {
      ...rebuilt.visual,
      referenceEvidenceIds: baseSpec.visual.referenceEvidenceIds,
    },
  };
}

export function switchProjectProfile(
  spec: ProjectSpec,
  profile: ProjectType,
  definitions: QuestionDefinition[]
): ProjectSpec {
  const commonAnswers = Object.fromEntries(
    Object.entries(spec.profile.answers).filter(([questionId]) => questionId.startsWith('common.'))
  );
  return rebuildProjectFromAnswers(spec, commonAnswers, profile, definitions);
}
