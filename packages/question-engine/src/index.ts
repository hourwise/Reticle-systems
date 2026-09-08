import {
  createEmptyProjectSpec,
  createSuggestedAcceptanceCriterion,
  createRequirement,
  createStatement,
  stableId,
  type Decision,
  type Authority,
  type ImplementationPreference,
  type ProjectSpec,
  type ProjectType,
  type RequirementCategory,
} from '../../project-spec/src/index';
import { getProfileDefinition } from '../../profiles/src/index';

export type AnswerType =
  | 'single'
  | 'multiple'
  | 'boolean'
  | 'text'
  | 'number'
  | 'range'
  | 'ordered'
  | 'preference'
  | 'technology-preference'
  | 'proposal';

export type AnswerPresentation =
  | 'SINGLE_CHOICE'
  | 'MULTI_SELECT'
  | 'YES_NO_UNRESOLVED'
  | 'FREE_TEXT'
  | 'LONG_TEXT'
  | 'TECHNICAL_GUIDED_CHOICE'
  | 'PROPOSAL_CONFIRMATION';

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
  /** Profiles that may see this question when it is part of the shared kernel. */
  visibleForProfiles?: ProjectType[];
  category: QuestionCategory;
  prompt: string;
  mainQuestion?: string;
  /** Consumer-only wording. Canonical records continue to use prompt/mainQuestion. */
  consumerQuestion?: string;
  helpText?: string;
  whyThisMatters?: string;
  answerType: AnswerType;
  presentation?: AnswerPresentation;
  options?: QuestionOption[];
  required: boolean;
  appliesWhen?: ApplicabilityCondition[];
  appliesWhenAny?: ApplicabilityCondition[];
  dependsOn?: string[];
  /** Retained only so older imported answer sets can be rebuilt safely. */
  legacy?: boolean;
  proposalKind?: 'WEBSITE_PAGES' | 'WEBSITE_STORED_DATA';
  produces: string[];
  validation?: (value: unknown) => string | null;
  followUps?: string[];
}

export type QuestionAnswers = Record<string, unknown>;

export type QuestionAnswerState = 'UNANSWERED' | 'ANSWERED' | 'DEFERRED';

const LEGACY_QUESTION_IDS = new Set([
  'common.project-name',
  'common.project-summary',
  'common.goal',
  'common.audience',
  'common.requirements',
  'common.platforms',
  'website.pages',
  'website.visitor-actions',
  'website.content-ownership',
  'website.auth',
  'website.data',
  'website.payments',
  'website.responsive',
  'website.accessibility',
  'website.seo',
  'website.hosting',
  'website.frontend',
  'game.genre',
  'game.dimensions',
  'game.camera',
  'game.controls',
  'game.player-verbs',
  'game.multiplayer',
  'game.progression',
  'game.art-direction',
  'game.engine',
]);

function isPreC3CAnswerSet(answers: QuestionAnswers): boolean {
  return (
    answers['common.primary-purpose'] === undefined &&
    answers['common.project-summary'] !== undefined
  );
}

export interface AnswerValidation {
  valid: boolean;
  message?: string;
}

function conditionMatches(condition: ApplicabilityCondition, answers: QuestionAnswers): boolean {
  const answer = answers[condition.questionId];
  if (condition.equals !== undefined) return answer === condition.equals;
  if (condition.notEquals !== undefined) return answer !== condition.notEquals;
  if (condition.oneOf) {
    return Array.isArray(answer)
      ? answer.some((item) => condition.oneOf?.includes(item as never))
      : condition.oneOf.includes(answer as never);
  }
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

/**
 * Return the semantic state of an answer. The explicit unresolved collection on
 * ProjectSpec is the durable deferred record; this helper also recognises the
 * historical answer marker while an older ProjectSpec is being rebuilt.
 */
export function getQuestionAnswerState(
  question: QuestionDefinition,
  value: unknown
): QuestionAnswerState {
  if (!hasAnswer(value)) return 'UNANSWERED';
  return isUnresolvedAnswer(question, value) ? 'DEFERRED' : 'ANSWERED';
}

/**
 * Canonicalise a newly selected multi-value answer without changing the shape
 * of historical scalar answers. Known options follow their definition order;
 * custom values are deduplicated and sorted deterministically afterwards.
 */
export function normalizeQuestionValue(question: QuestionDefinition, value: unknown): unknown {
  if (!Array.isArray(value) || !['multiple', 'ordered'].includes(question.answerType)) {
    return value;
  }
  const optionOrder = new Map(
    (question.options ?? []).map((option, index) => [option.value, index])
  );
  const unique = [...new Set(value.map((item) => String(item)))];
  const unresolvedValues = new Set(
    (question.options ?? [])
      .filter((option) => option.semanticMeaning === 'UNRESOLVED')
      .map((option) => option.value)
  );
  if (unique.some((item) => unresolvedValues.has(item))) {
    return unique.filter((item) => unresolvedValues.has(item)).slice(0, 1);
  }
  return unique.sort((left, right) => {
    const leftIndex = optionOrder.get(left);
    const rightIndex = optionOrder.get(right);
    if (leftIndex !== undefined && rightIndex !== undefined) return leftIndex - rightIndex;
    if (leftIndex !== undefined) return -1;
    if (rightIndex !== undefined) return 1;
    return left.localeCompare(right);
  });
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
  if (question.visibleForProfiles && !question.visibleForProfiles.includes(profile)) return false;
  const compatibilityAnswer =
    answers['common.primary-purpose'] === undefined &&
    answers['common.project-summary'] !== undefined &&
    answers[question.id] !== undefined;
  const compatibilityTechnicalQuestion =
    question.legacy !== true &&
    (question.id === 'website.frontend' ||
      question.id === 'website.hosting' ||
      question.id === 'game.engine') &&
    answers[question.id] !== undefined &&
    answers['common.guidance'] === undefined;
  const guidanceAllowsTechnicalQuestion =
    !['website.frontend', 'website.hosting', 'game.engine'].includes(question.id) ||
    answers['common.guidance'] === 'GUIDANCE_EXPERT' ||
    compatibilityTechnicalQuestion;
  const dependenciesSatisfied = (question.dependsOn ?? []).every((questionId) =>
    hasAnswer(answers[questionId])
  );
  const conditionsSatisfied =
    (question.appliesWhen ?? []).every((condition) => conditionMatches(condition, answers)) &&
    ((question.appliesWhenAny ?? []).length === 0 ||
      Boolean(question.appliesWhenAny?.some((condition) => conditionMatches(condition, answers))));
  return (
    guidanceAllowsTechnicalQuestion &&
    (compatibilityAnswer || dependenciesSatisfied) &&
    (compatibilityAnswer || conditionsSatisfied)
  );
}

/** Remove answers to profile questions whose dependencies/applicability no longer hold. */
export function normalizeQuestionAnswers(
  definitions: QuestionDefinition[],
  answers: QuestionAnswers,
  profile: ProjectType
): QuestionAnswers {
  const normalized = { ...answers };
  for (const question of definitions) {
    if (Object.prototype.hasOwnProperty.call(normalized, question.id)) {
      normalized[question.id] = normalizeQuestionValue(question, normalized[question.id]);
    }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const question of definitions) {
      if (
        Object.prototype.hasOwnProperty.call(normalized, question.id) &&
        (!question.visibleForProfiles || question.visibleForProfiles.includes(profile)) &&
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
  const legacy = isPreC3CAnswerSet(answers);
  return definitions.filter(
    (question) =>
      (legacy
        ? LEGACY_QUESTION_IDS.has(question.id) ||
          (profile === 'GAME' && ['game.experience', 'game.audience'].includes(question.id))
        : question.required) &&
      questionApplies(question, answers, profile) &&
      getQuestionAnswerState(question, answers[question.id]) === 'UNANSWERED'
  );
}

/**
 * Return question-backed deferred choices separately from the next-question
 * queue. Deferred choices should not immediately loop back into the interview,
 * but they must remain available for direct resumption from the summary.
 */
export function getDeferredQuestions(
  definitions: QuestionDefinition[],
  answers: QuestionAnswers,
  profile: ProjectType
): QuestionDefinition[] {
  return definitions.filter(
    (question) =>
      questionApplies(question, answers, profile) &&
      getQuestionAnswerState(question, answers[question.id]) === 'DEFERRED'
  );
}

export function getNextQuestion(
  definitions: QuestionDefinition[],
  answers: QuestionAnswers,
  profile: ProjectType
): QuestionDefinition | null {
  return getRelevantQuestions(definitions, answers, profile)[0] ?? null;
}

export type GuidanceMode = 'GUIDANCE_ASSISTED' | 'GUIDANCE_EXPLAINED' | 'GUIDANCE_EXPERT';

export interface DeterministicProposal {
  label: string;
  reason: string;
  sourceIds: string[];
}

function answerValues(answers: QuestionAnswers, questionId: string): string[] {
  const value = answers[questionId];
  return (Array.isArray(value) ? value : [value])
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.replace(/^custom:/i, '').trim())
    .filter(Boolean);
}

function hasAnswerValue(answers: QuestionAnswers, questionId: string, value: string): boolean {
  return answerValues(answers, questionId).includes(value);
}

function proposal(
  label: string,
  reason: string,
  sourceIds: string[] = ['website.visitor-actions']
): DeterministicProposal {
  return { label, reason, sourceIds: [...new Set(sourceIds)].sort() };
}

/**
 * Produce only page candidates justified by explicit Website capabilities.
 * The candidates are not part of the canonical spec until the user confirms
 * the proposal through the page-proposal question.
 */
export function deriveWebsitePageProposal(answers: QuestionAnswers): DeterministicProposal[] {
  const actions = answerValues(answers, 'website.visitor-actions');
  const result: DeterministicProposal[] = [
    proposal('Home', 'Every website needs a stable starting point.', ['common.primary-purpose']),
  ];
  if (actions.some((action) => ['browse-content', 'search', 'filter-sort'].includes(action))) {
    result.push(proposal('Browse', 'A browse page gives visitors a place to explore content.'));
  }
  if (actions.includes('search')) {
    result.push(proposal('Search', 'Search was selected as a first-version visitor action.'));
  }
  if (actions.includes('upload-something')) {
    result.push(proposal('Upload', 'Visitors need a place to add the content they selected.'));
  }
  if (
    actions.some((action) => ['save-favourites', 'sign-in', 'comment-interact'].includes(action)) ||
    ['yes', 'partial'].includes(String(answers['website.auth']))
  ) {
    result.push(
      proposal(
        'Sign in / account',
        'An account page supports the selected account-dependent features.',
        ['website.visitor-actions', 'website.auth']
      )
    );
  }
  if (actions.includes('contact-someone')) {
    result.push(proposal('Contact', 'Visitors selected a way to contact someone.'));
  }
  if (actions.includes('watch-media')) {
    result.push(proposal('Media', 'Visitors selected media as part of the first version.'));
  }
  return result.filter(
    (item, index, items) => items.findIndex((candidate) => candidate.label === item.label) === index
  );
}

/**
 * Produce stored-information candidates only from capabilities that actually
 * require persistence. No domain entities are invented from a vague idea.
 */
export function deriveWebsiteStoredDataProposal(answers: QuestionAnswers): DeterministicProposal[] {
  const actions = answerValues(answers, 'website.visitor-actions');
  const result: DeterministicProposal[] = [];
  if (actions.includes('upload-something')) {
    result.push(
      proposal('Uploaded content', 'Upload requires the product to remember what was added.')
    );
    result.push(
      proposal('Who uploaded it', 'The upload flow needs provenance for each contributed item.')
    );
  }
  if (actions.includes('save-favourites')) {
    result.push(
      proposal('Saved favourites', 'Saving favourites requires a remembered shortlist.', [
        'website.visitor-actions',
        'website.auth',
      ])
    );
  }
  if (actions.includes('comment-interact')) {
    result.push(
      proposal('Visitor interactions', 'Comments or other interactions need a stored record.')
    );
  }
  if (['yes', 'partial'].includes(String(answers['website.auth']))) {
    result.push(
      proposal(
        'Account details',
        'Sign-in features require the account information needed to use them.',
        ['website.auth']
      )
    );
  }
  return result.filter(
    (item, index, items) => items.findIndex((candidate) => candidate.label === item.label) === index
  );
}

export function encodeProposalConfirmation(labels: string[]): string {
  return `CONFIRM:${labels
    .map((label) => label.replace(/[|:]/g, '').trim())
    .filter(Boolean)
    .join('|')}`;
}

export function decodeProposalConfirmation(value: unknown): string[] {
  if (typeof value !== 'string' || !value.startsWith('CONFIRM:')) return [];
  return value
    .slice('CONFIRM:'.length)
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function pagesFromProposal(
  answers: QuestionAnswers,
  labels: string[],
  authority: 'DERIVED' | 'USER_CONFIRMED'
): ProjectSpec['structure']['pages'] {
  const proposals = deriveWebsitePageProposal(answers);
  const sourceIds = [
    ...new Set(proposals.flatMap((item) => item.sourceIds).concat('website.page-proposal')),
  ].sort();
  return labels.map((name) => ({
    id: stableId('page', name),
    status: authority === 'USER_CONFIRMED' ? ('CONFIRMED' as const) : ('CAPTURED' as const),
    authority,
    sourceIds,
    name,
    route: `/${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}`,
    purpose: `${name} page`,
  }));
}

function storedDataRequirementText(labels: string[]): string {
  return labels.length === 0
    ? 'The website does not need to store additional visitor information for the first release.'
    : `The website remembers: ${labels.join(', ')}.`;
}

function projectNoun(type: ProjectType): string {
  return type === 'WEBSITE' ? 'website' : type === 'GAME' ? 'game' : 'app';
}

function mobileDeviceFeatureLabel(value: string): string {
  return (
    {
      camera: 'the camera or photo library',
      files: 'files on the device',
      location: 'device location',
      microphone: 'the microphone',
      contacts: 'the person’s contacts',
      bluetooth: 'Bluetooth devices',
    }[value] ?? humanizeChoice(value)
  );
}

function accessibilityTargetLabel(value: string, profile: ProjectType): string {
  const labels: Record<string, string> =
    profile === 'MOBILE_APP'
      ? {
          baseline: 'a good accessible baseline',
          standard: 'a recognised mobile accessibility standard',
          specific: 'the person’s specific access needs',
        }
      : {
          baseline: 'a good accessible baseline',
          'WCAG AA': 'WCAG AA',
          specific: 'a specific accessibility requirement',
        };
  return labels[value] ?? value.replace(/^custom:/i, '').trim();
}

function deterministicCriterion(
  profile: ProjectType,
  sourceId: string,
  text: string
): string | undefined {
  const configuredTemplate = getProfileDefinition(profile).checkTemplates.find(
    (template) =>
      template.sourceQuestionId === sourceId &&
      (template.when.some((value) => text.toLowerCase().includes(value.toLowerCase())) ||
        (sourceId === 'website.payments' && /does not require/i.test(text)) ||
        (sourceId === 'mobile.offline' && /works without/i.test(text)))
  );
  if (configuredTemplate) return configuredTemplate.check;
  if (profile === 'WEBSITE') {
    if (sourceId === 'website.auth') {
      return /does not require/i.test(text)
        ? 'A visitor can complete the selected journey without creating an account or signing in.'
        : 'A visitor can create an account or sign in wherever the selected journey requires it.';
    }
    if (sourceId === 'website.payments' && /does not require/i.test(text)) {
      return 'A visitor can complete the normal journey without entering payment details.';
    }
    if (sourceId === 'website.payments') {
      return 'A visitor can complete the payment flow selected for the first release.';
    }
    if (sourceId === 'website.devices') {
      return 'The website remains usable on every selected device size.';
    }
    if (sourceId === 'website.content-ownership') {
      return 'The selected people can add, edit, or remove the chosen content.';
    }
    if (sourceId === 'website.content-types') {
      return 'The selected content types can be viewed in the normal visitor journey.';
    }
    if (sourceId === 'website.seo') {
      return /not a first-release requirement/i.test(text)
        ? 'The website does not need to be discoverable through search engines for the first release.'
        : 'A visitor can find the website through the intended search engines.';
    }
    if (sourceId === 'website.accessibility') {
      return 'A visitor using the selected accessibility target can complete the main journey.';
    }
    if (sourceId === 'website.stored-data-proposal') {
      return /does not need/i.test(text)
        ? 'A visitor can complete the normal journey without the website storing additional visitor information.'
        : 'The website remembers the selected information and shows it again in the relevant journey.';
    }
    if (sourceId === 'website.forms') {
      return /does not require/i.test(text)
        ? 'A visitor can complete the selected journey without sending a form or submission.'
        : 'A visitor can send the selected form or submission and receive a clear result.';
    }
    if (sourceId === 'website.external-service') {
      return /does not require/i.test(text)
        ? 'The website’s selected journey works without connecting to an online service.'
        : 'The website connects to the selected online service during the intended journey.';
    }
    if (sourceId === 'website.visitor-actions') {
      return text.replace(/^Visitors can/i, 'A visitor can');
    }
  }
  if (profile === 'GAME') {
    if (sourceId === 'game.experience')
      return `A player can engage with the selected game experience: ${text.replace(/^The game should offer: /i, '')}`;
    if (sourceId === 'game.multiplayer') {
      return /single[- ]player/i.test(text)
        ? 'A player can complete the normal flow without another player or an online session.'
        : 'Players can join the selected multiplayer arrangement and complete its normal flow.';
    }
    if (sourceId === 'game.combat') {
      return /does not require/i.test(text)
        ? 'A player can complete the game without combat or defeating opponents.'
        : 'A player can use the selected combat actions to overcome an opponent.';
    }
    if (sourceId === 'game.progression') {
      return /no saved progress/i.test(text)
        ? 'A player can finish a session without the game saving progress between sessions.'
        : 'Closing and reopening the game restores the player’s progress as described.';
    }
    if (sourceId === 'game.outcome')
      return 'A player can reach or experience the selected outcome.';
    if (sourceId === 'game.world')
      return 'A player can enter and complete the selected world structure.';
    if (sourceId === 'game.save') {
      return /does not save/i.test(text)
        ? 'Closing and reopening the game does not restore progress between sessions.'
        : 'Closing and reopening the game restores the player’s progress.';
    }
    if (sourceId === 'game.audio') {
      return /does not require/i.test(text)
        ? 'The game’s core flow works without sound.'
        : 'The selected sound plays at the intended moments during the game.';
    }
    if (sourceId === 'game.performance')
      return 'The game meets the selected player-facing performance priority on target devices.';
    if (sourceId === 'game.controls')
      return 'The core actions can be completed using the selected controls.';
    if (sourceId === 'game.platforms')
      return 'The core playable journey works on every selected platform.';
    if (sourceId === 'game.player-verbs') return text.replace(/^Players can/i, 'A player can');
    if (sourceId === 'game.camera')
      return 'A player can see the playable area from the selected perspective.';
  }
  if (profile === 'MOBILE_APP') {
    if (sourceId === 'mobile.offline') {
      return /does not need/i.test(text)
        ? 'The app clearly explains that an internet connection is needed for the main actions.'
        : 'The app’s selected core actions work with the internet connection turned off.';
    }
    if (sourceId === 'mobile.accounts') {
      return /does not require/i.test(text)
        ? 'A person can use the app’s main journey without creating an account or signing in.'
        : 'A person can sign in wherever the selected app journey requires an account.';
    }
    if (sourceId === 'mobile.payments' && /does not require/i.test(text)) {
      return 'A person can complete the normal app journey without entering payment details.';
    }
    if (sourceId === 'mobile.payments')
      return 'A person can complete the payment flow selected for the app.';
    if (sourceId === 'mobile.device-features')
      return 'The app can use only the selected device features and return to the normal journey.';
    if (sourceId === 'mobile.platforms')
      return 'The core app journey works on every selected mobile system.';
    if (sourceId === 'mobile.devices')
      return 'The app remains usable on every selected device size.';
    if (sourceId === 'mobile.notifications')
      return 'The app sends only the selected notification type at the intended time.';
    if (sourceId === 'mobile.background') {
      return /does not require/i.test(text)
        ? 'The app’s main journey works without background activity.'
        : 'The app performs the selected background activity when it is not open.';
    }
    if (sourceId === 'mobile.external-service') {
      return /does not require/i.test(text)
        ? 'The app’s main journey works without connecting to an online service.'
        : 'The app connects to the selected online service during the intended journey.';
    }
    if (sourceId === 'mobile.data')
      return /does not need|does not retain/i.test(text)
        ? 'The app does not retain information beyond the current session.'
        : 'The app remembers only the information selected for the first release.';
    if (sourceId === 'mobile.accessibility')
      return 'A person using the selected access support can complete the main app journey.';
    if (sourceId === 'mobile.distribution')
      return 'The app can be installed through every selected release route.';
    if (sourceId === 'mobile.app-purpose')
      return `A person can complete the app’s main task: ${text.replace(/^The app should help people do: /i, '')}`;
  }
  return undefined;
}

const PRIMARY_PURPOSE_LABELS: Record<string, string> = {
  'show-content': 'Share or present something',
  sell: 'Sell or offer something',
  'tool-service': 'Help people do something',
  community: 'Connect people',
  'share-information': 'Share information',
  promote: 'Promote a person, business or project',
};

const GAME_EXPERIENCE_LABELS: Record<string, string> = {
  explore: 'Explore or discover',
  puzzles: 'Solve puzzles or problems',
  combat: 'Fight or compete',
  build: 'Build or manage',
  survival: 'Survive or overcome challenges',
  story: 'Tell or experience a story',
  race: 'Race or move through challenges',
  cooperative: 'Play or cooperate with other people',
};

export function applyQuestionAnswer(
  spec: ProjectSpec,
  question: QuestionDefinition,
  value: unknown,
  definitions: QuestionDefinition[] = []
): ProjectSpec {
  const canonicalValue = normalizeQuestionValue(question, value);
  const answers = normalizeQuestionAnswers(
    definitions,
    { ...spec.profile.answers, [question.id]: canonicalValue as never },
    spec.project.type
  ) as ProjectSpec['profile']['answers'];
  let next: ProjectSpec = { ...spec, profile: { ...spec.profile, answers } };
  next = withoutQuestionUnresolved(next, question.id);
  if (isUnresolvedAnswer(question, canonicalValue)) {
    return {
      ...next,
      unresolved: [...next.unresolved, unresolvedAnswer(question)],
    };
  }
  if (isDelegatedAnswer(question, canonicalValue)) {
    next = {
      ...next,
      decisions: [...next.decisions, delegatedDecision(question, canonicalValue)],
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
    case 'common.primary-purpose': {
      const selectedPurpose = String(value)
        .replace(/^custom:/i, '')
        .trim();
      const purpose = PRIMARY_PURPOSE_LABELS[selectedPurpose] ?? selectedPurpose;
      return {
        ...next,
        project: { ...next.project, summary: purpose },
        goals: [createStatement(purpose, 'goal')],
      };
    }
    case 'game.experience': {
      const selectedExperiences = (
        Array.isArray(canonicalValue) ? canonicalValue : [canonicalValue]
      )
        .map(String)
        .map((item) => item.replace(/^custom:/i, '').trim())
        .filter(Boolean);
      const experiences = selectedExperiences.map(
        (selectedExperience) => GAME_EXPERIENCE_LABELS[selectedExperience] ?? selectedExperience
      );
      const experience = experiences.join(', ');
      return {
        ...next,
        project: { ...next.project, summary: `Make a game about: ${experience}` },
        goals: [createStatement(`A game focused on ${experience}.`, 'goal')],
      };
    }
    case 'common.goal':
      return { ...next, goals: [createStatement(String(value), 'goal')] };
    case 'common.audience':
      if (next.project.type === 'GAME') return next;
      return {
        ...next,
        audience: [
          createStatement(
            String(value)
              .replace(/^custom:/i, '')
              .trim(),
            'audience'
          ),
        ],
      };
    case 'game.audience':
      return {
        ...next,
        audience: [
          createStatement(
            String(canonicalValue)
              .replace(/^custom:/i, '')
              .trim(),
            'audience'
          ),
        ],
      };
    case 'common.platforms':
      return {
        ...next,
        structure: {
          ...next.structure,
          targetPlatforms: Array.isArray(value) ? value.map(String) : [String(value)],
        },
      };
    case 'common.guidance': {
      const selected = String(value) as GuidanceMode;
      const labels: Record<GuidanceMode, string> = {
        GUIDANCE_ASSISTED: 'Keep technical decisions simple and recommended.',
        GUIDANCE_EXPLAINED: 'Explain high-level technical choices before asking for control.',
        GUIDANCE_EXPERT: 'Let the user specify technical preferences.',
      };
      return {
        ...next,
        decisions: [
          ...next.decisions,
          {
            id: stableId('decision', question.id),
            status: 'CAPTURED',
            authority: 'USER_STATED',
            sourceIds: [question.id],
            prompt: question.mainQuestion ?? question.prompt,
            options: Object.values(labels),
            selected,
            resolution: labels[selected],
          },
        ],
      };
    }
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
      const allRequirements = [...next.requirements, ...requirements];
      return {
        ...next,
        requirements: allRequirements,
        acceptanceCriteria: allRequirements.flatMap(
          (requirement) => requirement.acceptanceCriteria
        ),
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
    case 'website.page-proposal': {
      const labels = decodeProposalConfirmation(value);
      return {
        ...next,
        structure: {
          ...next.structure,
          pages: pagesFromProposal(answers, labels, 'USER_CONFIRMED'),
        },
      };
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
    case 'website.content-types': {
      const types = (Array.isArray(value) ? value : [value])
        .map(String)
        .map((item) => item.replace(/^custom:/i, '').trim())
        .filter(Boolean)
        .filter((item) => item.toLowerCase() !== 'other');
      return addCapturedRequirement(
        next,
        `The site contains: ${types.join(', ')}.`,
        'CONTENT',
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
            : 'The website does not require visitor accounts.',
        'FUNCTIONAL',
        question.id
      );
    case 'website.forms':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The website accepts forms or submissions from visitors.'
          : 'The website does not require visitor forms or submissions.',
        'FUNCTIONAL',
        question.id
      );
    case 'website.external-service':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The website connects to an online service.'
          : 'The website does not require an online service.',
        'TECHNICAL',
        question.id
      );
    case 'website.data':
      return addCapturedRequirement(
        next,
        `The ${projectNoun(next.project.type)} stores this data: ${String(value)}.`,
        'TECHNICAL',
        question.id
      );
    case 'website.stored-data-proposal': {
      const labels = decodeProposalConfirmation(value);
      return addCapturedRequirement(
        next,
        storedDataRequirementText(labels),
        'TECHNICAL',
        question.id,
        undefined,
        'DERIVED'
      );
    }
    case 'website.payments':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? `The ${projectNoun(next.project.type)} supports a payment flow.`
          : `The ${projectNoun(next.project.type)} does not require payments.`,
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
    case 'website.devices':
      return {
        ...addCapturedRequirement(
          next,
          `The website works on these devices: ${Array.isArray(value) ? value.map(humanizeChoice).join(', ') : humanizeChoice(String(value))}.`,
          'BEHAVIOURAL',
          question.id
        ),
        structure: { ...next.structure, targetPlatforms: ['web'] },
      };
    case 'website.accessibility':
      return addCapturedRequirement(
        next,
        `The interface follows this accessibility target: ${accessibilityTargetLabel(String(value), 'WEBSITE')}.`,
        'ACCESSIBILITY',
        question.id
      );
    case 'website.seo':
      return addCapturedRequirement(
        next,
        value === true || value === 'true'
          ? 'The website is discoverable through search engines.'
          : 'Search visibility is not a first-release requirement.',
        'CONTENT',
        question.id
      );
    case 'mobile.app-purpose':
      return addCapturedRequirement(
        {
          ...next,
          project: {
            ...next.project,
            summary: String(value)
              .replace(/^custom:/i, '')
              .trim(),
          },
        },
        `The app should help people do: ${String(value)
          .replace(/^custom:/i, '')
          .trim()}.`,
        'FUNCTIONAL',
        question.id
      );
    case 'mobile.devices':
      return addCapturedRequirement(
        next,
        `The app works on these device sizes: ${Array.isArray(value) ? value.join(', ') : String(value)}.`,
        'PLATFORM',
        question.id
      );
    case 'mobile.platforms':
      return {
        ...addCapturedRequirement(
          next,
          `The app is available on: ${Array.isArray(value) ? value.join(', ') : String(value)}.`,
          'PLATFORM',
          question.id
        ),
        structure: {
          ...next.structure,
          targetPlatforms: Array.isArray(value) ? value.map(String) : [String(value)],
        },
      };
    case 'mobile.accounts':
      return addCapturedRequirement(
        next,
        value === 'no'
          ? 'The app does not require user accounts.'
          : value === 'yes'
            ? 'The app requires people to create an account and sign in.'
            : value === 'partial'
              ? 'Some app features require a user account.'
              : 'The app account requirement is not decided yet.',
        'FUNCTIONAL',
        question.id
      );
    case 'mobile.offline':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The app works without an internet connection for its main actions.'
          : value === 'no'
            ? 'The app does not need to work without an internet connection.'
            : value === 'partial'
              ? 'Some app actions work without an internet connection.'
              : 'The app’s offline behaviour is not decided yet.',
        'BEHAVIOURAL',
        question.id
      );
    case 'mobile.device-features': {
      const features = (Array.isArray(value) ? value : [value]).map(String);
      return addCapturedRequirements(
        next,
        features.includes('none')
          ? [
              [
                'The app does not require special device features.',
                'FUNCTIONAL',
                'The app’s main journey works without requesting special device features.',
              ],
            ]
          : features.map((feature) => [
              `The app can use ${mobileDeviceFeatureLabel(feature)}.`,
              'FUNCTIONAL' as const,
              feature === 'camera'
                ? 'The app can open the camera or photo picker and return the chosen result.'
                : `The app can use ${mobileDeviceFeatureLabel(feature)} during the intended journey and return to the app.`,
            ]),
        question.id
      );
    }
    case 'mobile.data':
      return addCapturedRequirement(
        next,
        value === 'none'
          ? 'The app does not retain information beyond the current session.'
          : value === 'saved-content'
            ? 'The app remembers saved content or preferences.'
            : value === 'private'
              ? 'The app stores private information for each person.'
              : 'The app’s stored information is not decided yet.',
        'PRIVACY',
        question.id
      );
    case 'mobile.notifications':
      return addCapturedRequirement(
        next,
        value === 'no'
          ? 'The app does not send notifications.'
          : `The app sends ${value === 'scheduled' ? 'scheduled' : 'change-based'} notifications.`,
        'BEHAVIOURAL',
        question.id
      );
    case 'mobile.payments':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The app supports payments inside the app.'
          : 'The app does not require payments inside the app.',
        'BUSINESS',
        question.id
      );
    case 'mobile.background':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The app performs work while it is not open.'
          : 'The app does not require background activity.',
        'OPERATIONAL',
        question.id
      );
    case 'mobile.external-service':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The app connects to an online service.'
          : 'The app does not require an online service.',
        'TECHNICAL',
        question.id
      );
    case 'mobile.accessibility':
      return addCapturedRequirement(
        next,
        `The app supports ${accessibilityTargetLabel(String(value), 'MOBILE_APP')}.`,
        'ACCESSIBILITY',
        question.id
      );
    case 'mobile.distribution':
      return addCapturedRequirement(
        next,
        `People can get the app through: ${Array.isArray(value) ? value.join(', ') : String(value)}.`,
        'OPERATIONAL',
        question.id
      );
    case 'game.multiplayer':
      return addCapturedRequirement(
        next,
        `The game supports ${(Array.isArray(canonicalValue) ? canonicalValue : [canonicalValue])
          .map((item) => humanizeChoice(String(item)))
          .join(', ')}.`,
        'TECHNICAL',
        question.id
      );
    case 'game.challenge': {
      const challenges = (Array.isArray(canonicalValue) ? canonicalValue : [canonicalValue]).map(
        String
      );
      return addCapturedRequirements(
        next,
        challenges.map((challenge) => [
          `The game includes this challenge: ${humanizeChoice(challenge)}.`,
          'FUNCTIONAL' as const,
          `A player can engage with the selected ${humanizeChoice(challenge)} challenge during a playable session.`,
        ]),
        question.id
      );
    }
    case 'game.combat':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The game includes combat or defeating opponents.'
          : 'The game does not require combat.',
        'BEHAVIOURAL',
        question.id
      );
    case 'game.outcome':
      return addCapturedRequirement(
        next,
        `A player can ${humanizeChoice(String(value))}.`,
        'FUNCTIONAL',
        question.id
      );
    case 'game.progression':
      return addCapturedRequirement(
        next,
        `The game uses this progression approach: ${String(value)
          .replace(/^custom:/i, '')
          .trim()}.`,
        'FUNCTIONAL',
        question.id
      );
    case 'game.world':
      return addCapturedRequirement(
        next,
        `The playable world is organised as: ${humanizeChoice(String(value))}.`,
        'FUNCTIONAL',
        question.id
      );
    case 'game.save':
      return addCapturedRequirement(
        next,
        value === 'yes'
          ? 'The game saves player progress between sessions.'
          : 'The game does not save progress between sessions.',
        'OPERATIONAL',
        question.id
      );
    case 'game.platforms':
      return {
        ...addCapturedRequirement(
          next,
          `The game is available on: ${Array.isArray(canonicalValue) ? canonicalValue.map(humanizeChoice).join(', ') : humanizeChoice(String(canonicalValue))}.`,
          'PLATFORM',
          question.id
        ),
        structure: {
          ...next.structure,
          targetPlatforms: Array.isArray(canonicalValue)
            ? canonicalValue.map(String)
            : [String(canonicalValue)],
        },
      };
    case 'game.controls':
      return addCapturedRequirement(
        next,
        `Players can use these controls: ${Array.isArray(canonicalValue) ? canonicalValue.map(humanizeChoice).join(', ') : humanizeChoice(String(canonicalValue))}.`,
        'BEHAVIOURAL',
        question.id
      );
    case 'game.player-verbs': {
      const verbs = (Array.isArray(canonicalValue) ? canonicalValue : [canonicalValue])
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
    case 'game.audio':
      return addCapturedRequirement(
        next,
        value === 'none'
          ? 'The game does not require sound.'
          : `The game includes ${humanizeChoice(String(value))}.`,
        'BEHAVIOURAL',
        question.id
      );
    case 'game.performance':
      return addCapturedRequirement(
        next,
        `The game prioritises ${humanizeChoice(String(value))} on target devices.`,
        'PERFORMANCE',
        question.id
      );
    case 'game.art-direction':
      return {
        ...next,
        visual: {
          ...next.visual,
          direction: [
            createStatement(
              String(value)
                .replace(/^custom:/i, '')
                .trim(),
              'visual'
            ),
          ],
        },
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
  suggestedCriterion?: string,
  authority: Authority = 'USER_STATED'
): ProjectSpec {
  const created = createRequirement({
    text,
    category,
    priority: 'MUST',
    authority,
    sourceIds: [sourceId],
  });
  const criterion = suggestedCriterion ?? deterministicCriterion(spec.project.type, sourceId, text);
  const requirement = criterion
    ? {
        ...created,
        acceptanceCriteria: [createSuggestedAcceptanceCriterion(created.id, criterion)],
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
  const preservedLegacyGameAnswers: ProjectSpec['profile']['answers'] = {};
  if (profile === 'GAME') {
    for (const questionId of ['common.primary-purpose', 'common.audience']) {
      const value = normalizedAnswers[questionId];
      if (hasAnswer(value)) {
        preservedLegacyGameAnswers[questionId] = value as ProjectSpec['profile']['answers'][string];
      }
    }
  }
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
    profile: {
      ...rebuilt.profile,
      answers: { ...rebuilt.profile.answers, ...preservedLegacyGameAnswers },
    },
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
