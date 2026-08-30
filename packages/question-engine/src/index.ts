import {
  createEmptyProjectSpec,
  createSuggestedAcceptanceCriterion,
  createRequirement,
  createStatement,
  stableId,
  type Decision,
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

export type AnswerPresentation =
  | 'SINGLE_CHOICE'
  | 'MULTI_SELECT'
  | 'YES_NO_UNRESOLVED'
  | 'FREE_TEXT'
  | 'LONG_TEXT'
  | 'TECHNICAL_GUIDED_CHOICE';

export type QuestionOptionMeaning = 'ASSERTION' | 'UNRESOLVED' | 'DELEGATED' | 'CUSTOM';

export type QuestionCategory = RequirementCategory | 'PROJECT' | 'STRUCTURE';

export interface QuestionOption {
  label: string;
  value: string;
  helpText?: string;
  humanLabel?: string;
  shortHelp?: string;
  semanticMeaning?: QuestionOptionMeaning;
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
  mainQuestion?: string;
  helpText?: string;
  whyThisMatters?: string;
  answerType: AnswerType;
  presentation?: AnswerPresentation;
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

/** An unresolved answer is a deliberate open decision, never requirement content. */
export function isUnresolvedAnswer(question: QuestionDefinition, value: unknown): boolean {
  const values = Array.isArray(value) ? value : [value];
  if (
    question.options?.some(
      (option) => values.includes(option.value) && option.semanticMeaning === 'UNRESOLVED'
    )
  ) {
    return true;
  }
  if (question.answerType === 'text' || question.answerType === 'number') return false;
  return values.some((item) =>
    /^(?:unsure|unknown|not sure|i haven't decided|i have not decided|haven't decided|tbd)$/i.test(
      String(item).trim()
    )
  );
}

/** Delegation is distinct from uncertainty: the user explicitly permits a deterministic choice. */
export function isDelegatedAnswer(question: QuestionDefinition, value: unknown): boolean {
  const values = Array.isArray(value) ? value : [value];
  return Boolean(
    question.options?.some(
      (option) => values.includes(option.value) && option.semanticMeaning === 'DELEGATED'
    ) ||
    values.some((item) => /^(?:DONT_MIND|I don't mind|no preference)$/i.test(String(item).trim()))
  );
}

function withoutQuestionUnresolved(spec: ProjectSpec, questionId: string): ProjectSpec {
  return {
    ...spec,
    unresolved: spec.unresolved.filter((item) => !item.sourceIds.includes(questionId)),
    decisions: spec.decisions.filter((item) => !item.sourceIds.includes(questionId)),
  };
}

function unresolvedAnswer(question: QuestionDefinition): ProjectSpec['unresolved'][number] {
  return {
    id: stableId('unresolved-answer', question.id),
    status: 'UNRESOLVED',
    authority: 'UNRESOLVED',
    sourceIds: [question.id],
    category: question.category,
    prompt: question.mainQuestion ?? question.prompt,
    blocking: question.required,
    relatedIds: [question.id],
  };
}

function delegatedDecision(question: QuestionDefinition, value: unknown): Decision {
  return {
    id: stableId('decision', question.id, String(value)),
    status: 'CAPTURED',
    authority: 'USER_STATED',
    sourceIds: [question.id],
    prompt: question.mainQuestion ?? question.prompt,
    options: (question.options ?? []).map((option) => option.humanLabel ?? option.label),
    selected: String(value),
    resolution: 'The user delegated this choice to the deterministic ruleset.',
  };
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
  let next: ProjectSpec = { ...spec, profile: { ...spec.profile, answers } };
  next = withoutQuestionUnresolved(next, question.id);
  if (isUnresolvedAnswer(question, value)) {
    return {
      ...next,
      unresolved: [...next.unresolved, unresolvedAnswer(question)],
    };
  }
  if (isDelegatedAnswer(question, value)) {
    next = {
      ...next,
      decisions: [...next.decisions, delegatedDecision(question, value)],
    };
    if (question.id === 'game.camera') return next;
  }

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
    case 'website.visitor-actions': {
      const actions = (Array.isArray(value) ? value : [value])
        .map(String)
        .map((action) => action.replace(/^custom:/i, '').trim())
        .filter(Boolean)
        .filter((action) => action.toLowerCase() !== 'other');
      return addCapturedRequirements(
        next,
        actions.map((action) => [
          `Visitors can ${humanizeChoice(action)}.`,
          'FUNCTIONAL' as const,
          `A visitor can ${humanizeChoice(action)} in the first-release flow.`,
        ]),
        question.id
      );
    }
    case 'website.content-ownership':
      if (value === 'admins') {
        return addCapturedRequirement(
          next,
          'Site administrators can add and manage content.',
          'CONTENT',
          question.id
        );
      }
      if (value === 'visitors') {
        return addCapturedRequirement(
          next,
          'Visitors can add and manage content.',
          'CONTENT',
          question.id
        );
      }
      return addCapturedRequirement(
        next,
        'Site administrators and visitors can add and manage content.',
        'CONTENT',
        question.id
      );
    case 'website.auth':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'Visitors can create an account and sign in.'
          : value === 'partial'
            ? 'Some visitor features require an account.'
            : 'The product does not require visitor accounts.',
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
        `The interface supports these screen sizes: ${Array.isArray(value) ? value.map(humanizeChoice).join(', ') : humanizeChoice(String(value))}.`,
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
    case 'game.controls':
      return addCapturedRequirement(
        next,
        `Players can use these controls: ${Array.isArray(value) ? value.map(humanizeChoice).join(', ') : humanizeChoice(String(value))}.`,
        'BEHAVIOURAL',
        question.id
      );
    case 'game.player-verbs': {
      const verbs = (Array.isArray(value) ? value : [value])
        .map(String)
        .map((verb) => verb.replace(/^custom:/i, '').trim())
        .filter(Boolean)
        .filter((verb) => verb.toLowerCase() !== 'other');
      return addCapturedRequirements(
        next,
        verbs.map((verb) => [
          `Players can ${verb}.`,
          'FUNCTIONAL' as const,
          `A player can ${verb} during a playable session.`,
        ]),
        question.id
      );
    }
    case 'game.camera':
      return addCapturedRequirement(
        next,
        `The game uses a ${humanizeChoice(String(value))} camera perspective.`,
        'VISUAL',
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
      const state =
        subject === 'DONT_MIND'
          ? 'DONT_MIND'
          : /not sure|haven't decided/i.test(subject)
            ? 'NOT_SURE'
            : 'PREFERRED';
      const preference: ImplementationPreference = {
        id: stableId('preference', 'HOSTING', subject, state),
        status: 'CAPTURED',
        authority: 'USER_STATED',
        sourceIds: [question.id],
        area: 'HOSTING',
        subject: subject === 'DONT_MIND' ? 'Hosting' : subject,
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

function humanizeChoice(value: string): string {
  const humanized = value
    .replace(/^custom:/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return humanized ? `${humanized[0].toLowerCase()}${humanized.slice(1)}` : humanized;
}

function addCapturedRequirements(
  spec: ProjectSpec,
  entries: Array<[text: string, category: RequirementCategory, criterion?: string]>,
  sourceId: string
): ProjectSpec {
  return entries.reduce(
    (current, [text, category, criterion]) =>
      addCapturedRequirement(current, text, category, sourceId, criterion),
    spec
  );
}

function addCapturedRequirement(
  spec: ProjectSpec,
  text: string,
  category: RequirementCategory,
  sourceId: string,
  suggestedCriterion?: string
): ProjectSpec {
  const created = createRequirement({
    text,
    category,
    priority: 'MUST',
    authority: 'USER_STATED',
    sourceIds: [sourceId],
  });
  const requirement = suggestedCriterion
    ? {
        ...created,
        acceptanceCriteria: [createSuggestedAcceptanceCriterion(created.id, suggestedCriterion)],
      }
    : created;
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
  const preservedDecisions = baseSpec.decisions.filter((decision) =>
    decision.sourceIds.every((sourceId) => !questionIds.has(sourceId))
  );
  const preservedUnresolved = baseSpec.unresolved.filter((item) =>
    item.sourceIds.every((sourceId) => !questionIds.has(sourceId))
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
  const existingDecisions = new Map(baseSpec.decisions.map((decision) => [decision.id, decision]));
  const decisions = [
    ...new Map(
      [...preservedDecisions, ...rebuilt.decisions].map((decision) => [
        decision.id,
        existingDecisions.get(decision.id) ?? decision,
      ])
    ).values(),
  ];
  const existingUnresolved = new Map(baseSpec.unresolved.map((item) => [item.id, item]));
  const unresolved = [
    ...new Map(
      [...preservedUnresolved, ...rebuilt.unresolved].map((item) => [
        item.id,
        existingUnresolved.get(item.id) ?? item,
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
    decisions,
    unresolved,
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
