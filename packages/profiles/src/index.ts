import type { QuestionDefinition } from '../../question-engine/src/index';
import type {
  PreferenceArea,
  ProjectType,
  RequirementCategory,
} from '../../project-spec/src/index';
import { gameQuestions } from '../game/src/index';
import { mobileAppQuestions } from '../mobile/src/index';
import { websiteQuestions } from '../website/src/index';

export interface ProfileRequirementMapping {
  questionId: string;
  category: RequirementCategory;
  /** Whether this structured answer can create an explicit absence rule. */
  supportsNegative: boolean;
}

export interface ProfileCheckTemplate {
  id: string;
  sourceQuestionId: string;
  when: string[];
  check: string;
}

export interface ProfileDefinition {
  type: ProjectType;
  label: string;
  description: string;
  consumerNoun: string;
  sharedQuestionIds: string[];
  questions: QuestionDefinition[];
  requirementMappings: ProfileRequirementMapping[];
  checkTemplates: ProfileCheckTemplate[];
  technologyAreas: PreferenceArea[];
  readinessQuestionIds: string[];
  reviewGroups: string[];
}

export const commonQuestions: QuestionDefinition[] = [
  {
    id: 'common.project-name',
    profile: 'COMMON',
    category: 'PROJECT',
    prompt: 'What should we call this project?',
    mainQuestion: 'What should we call this project?',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: true,
    produces: ['project.name'],
  },
  {
    id: 'common.primary-purpose',
    profile: 'COMMON',
    visibleForProfiles: ['WEBSITE', 'MOBILE_APP'],
    category: 'BUSINESS',
    prompt: 'What is this project mainly for?',
    mainQuestion: 'What is this project mainly for?',
    helpText: 'Pick the closest fit, or describe something different.',
    answerType: 'single',
    presentation: 'SINGLE_CHOICE',
    options: [
      { label: 'Share or present something', value: 'show-content' },
      { label: 'Sell or offer something', value: 'sell' },
      { label: 'Help people do something', value: 'tool-service' },
      { label: 'Connect people', value: 'community' },
      { label: 'Share information', value: 'share-information' },
      { label: 'Promote a person, business or project', value: 'promote' },
      {
        label: 'Something else',
        value: 'other',
        shortHelp: 'Add a short description in your own words.',
        semanticMeaning: 'CUSTOM',
      },
    ],
    required: true,
    produces: ['project.summary', 'goals'],
  },
  {
    id: 'common.audience',
    profile: 'COMMON',
    visibleForProfiles: ['WEBSITE', 'MOBILE_APP'],
    category: 'BUSINESS',
    prompt: 'Who is it for?',
    mainQuestion: 'Who is it for?',
    helpText: 'Choose the closest audience, or describe a particular group.',
    answerType: 'single',
    presentation: 'SINGLE_CHOICE',
    options: [
      { label: 'Anyone', value: 'Anyone' },
      { label: 'Customers', value: 'Customers' },
      { label: 'Members', value: 'Members' },
      { label: 'My team or organisation', value: 'My team or organisation' },
      { label: 'A particular group', value: 'A particular group', semanticMeaning: 'CUSTOM' },
      { label: "I'm not sure", value: 'UNRESOLVED', semanticMeaning: 'UNRESOLVED' },
    ],
    required: true,
    produces: ['audience'],
  },
  {
    id: 'common.references',
    profile: 'COMMON',
    category: 'VISUAL',
    prompt: 'Do you have anything that shows how you want it to look or feel?',
    mainQuestion: 'Do you have anything that shows how you want it to look or feel?',
    helpText: 'Add a screenshot, website, or colours, or continue without a reference.',
    answerType: 'single',
    presentation: 'SINGLE_CHOICE',
    options: [
      { label: 'I have something to add', value: 'ADD_REFERENCES' },
      { label: 'Not yet', value: 'NOT_YET' },
    ],
    required: true,
    produces: ['evidence'],
  },
  {
    id: 'common.guidance',
    profile: 'COMMON',
    category: 'PROJECT',
    prompt: 'How should Reticle handle technical decisions?',
    mainQuestion: 'How would you like Reticle to handle technical decisions?',
    consumerQuestion: 'How would you like to make technical choices?',
    helpText:
      'You can change this later, and Reticle will always ask before using a recommendation.',
    answerType: 'single',
    presentation: 'TECHNICAL_GUIDED_CHOICE',
    options: [
      {
        label: 'Keep it simple and recommend things for me',
        humanLabel: 'Recommend a suitable setup',
        value: 'GUIDANCE_ASSISTED',
        shortHelp:
          'Reticle will keep technical questions out of the way and suggest suitable options later.',
      },
      {
        label: 'Explain the options before I choose',
        humanLabel: 'Explain the options first',
        value: 'GUIDANCE_EXPLAINED',
        shortHelp:
          'Reticle will show the main choices in plain language before asking you to decide.',
      },
      {
        label: 'Let me specify the technology myself',
        humanLabel: 'I already know what I want to use',
        value: 'GUIDANCE_EXPERT',
        shortHelp:
          'Use this if you already know which languages, frameworks, engines or hosting you want.',
      },
    ],
    required: true,
    produces: ['guidance.mode'],
  },
  {
    id: 'common.platforms',
    profile: 'COMMON',
    category: 'PLATFORM',
    prompt: 'Where must it work?',
    answerType: 'multiple',
    presentation: 'MULTI_SELECT',
    options: [
      { label: 'Web browser', value: 'web' },
      { label: 'Desktop', value: 'desktop' },
      { label: 'Mobile', value: 'mobile' },
      { label: 'Console', value: 'console' },
    ],
    required: false,
    legacy: true,
    produces: ['structure.targetPlatforms'],
  },
  // These definitions only keep imported pre-C3C answer sets rebuildable.
  {
    id: 'common.project-summary',
    profile: 'COMMON',
    category: 'PROJECT',
    prompt: 'What are you building?',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: false,
    legacy: true,
    produces: ['project.summary'],
  },
  {
    id: 'common.goal',
    profile: 'COMMON',
    category: 'BUSINESS',
    prompt: 'What is the primary goal?',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: false,
    legacy: true,
    produces: ['goals'],
  },
  {
    id: 'common.requirements',
    profile: 'COMMON',
    category: 'FUNCTIONAL',
    prompt: 'What must the first version do?',
    answerType: 'text',
    presentation: 'LONG_TEXT',
    required: false,
    legacy: true,
    produces: ['requirements'],
  },
];

const earlyCommonQuestions = commonQuestions.filter((question) =>
  ['common.project-name', 'common.primary-purpose', 'common.audience'].includes(question.id)
);
const lateCommonQuestions = commonQuestions.filter((question) =>
  ['common.references', 'common.guidance'].includes(question.id)
);
const legacyCommonQuestions = commonQuestions.filter(
  (question) => !earlyCommonQuestions.includes(question) && !lateCommonQuestions.includes(question)
);
const websiteProductQuestions = websiteQuestions.filter(
  (question) => !['website.hosting', 'website.frontend'].includes(question.id)
);
const websiteTechnicalQuestions = websiteQuestions.filter((question) =>
  ['website.hosting', 'website.frontend'].includes(question.id)
);
const gameExperienceQuestions = gameQuestions.filter(
  (question) => ['game.experience', 'game.audience'].includes(question.id)
);
const gameProductQuestions = gameQuestions.filter(
  (question) => !['game.engine', 'game.experience', 'game.audience'].includes(question.id)
);
const gameTechnicalQuestions = gameQuestions.filter((question) => question.id === 'game.engine');
const sharedQuestionIds = [
  'common.project-name',
  'common.primary-purpose',
  'common.audience',
  'common.references',
  'common.guidance',
];

export const PROFILE_DEFINITIONS: Record<ProjectType, ProfileDefinition> = {
  WEBSITE: {
    type: 'WEBSITE',
    label: 'Website',
    description: 'Pages, content, and things visitors should be able to do.',
    consumerNoun: 'website',
    sharedQuestionIds,
    questions: websiteQuestions,
    requirementMappings: websiteQuestions.map((question) => ({
      questionId: question.id,
      category:
        question.category === 'PROJECT' || question.category === 'STRUCTURE'
          ? 'FUNCTIONAL'
          : question.category,
      supportsNegative: [
        'website.auth',
        'website.payments',
        'website.seo',
        'website.forms',
        'website.external-service',
      ].includes(question.id),
    })),
    checkTemplates: [
      {
        id: 'website-no-payments',
        sourceQuestionId: 'website.payments',
        when: ['no'],
        check: 'A visitor can complete the normal journey without entering payment details.',
      },
      {
        id: 'website-responsive',
        sourceQuestionId: 'website.devices',
        when: ['phone', 'tablet', 'computer'],
        check: 'The pages remain usable on the selected phone, tablet, and computer sizes.',
      },
      {
        id: 'website-content-management',
        sourceQuestionId: 'website.content-ownership',
        when: ['admins', 'visitors', 'both'],
        check: 'The selected people can add, edit, or remove the chosen content.',
      },
      {
        id: 'website-no-forms',
        sourceQuestionId: 'website.forms',
        when: ['does not require'],
        check: 'A visitor can complete the selected journey without sending a form or submission.',
      },
    ],
    technologyAreas: ['FRONTEND_FRAMEWORK'],
    readinessQuestionIds: [
      'website.visitor-actions',
      'website.page-proposal',
      'website.stored-data-proposal',
      'website.devices',
      'website.seo',
      'website.accessibility',
      'website.forms',
      'website.external-service',
    ],
    reviewGroups: [
      "What you're making",
      "Who it's for",
      'What visitors can do',
      'Pages and content',
      'Accounts and data',
      'Devices',
      'References',
    ],
  },
  GAME: {
    type: 'GAME',
    label: 'Game',
    description: 'Playable controls, challenges, and how progress should work.',
    consumerNoun: 'game',
    sharedQuestionIds: sharedQuestionIds.filter(
      (id) => !['common.primary-purpose', 'common.audience'].includes(id)
    ),
    questions: gameQuestions,
    requirementMappings: gameQuestions.map((question) => ({
      questionId: question.id,
      category:
        question.category === 'PROJECT' || question.category === 'STRUCTURE'
          ? 'FUNCTIONAL'
          : question.category,
      supportsNegative: ['game.multiplayer', 'game.progression'].includes(question.id),
    })),
    checkTemplates: [
      {
        id: 'game-keyboard-mouse',
        sourceQuestionId: 'game.controls',
        when: ['keyboard-mouse'],
        check: 'The core actions can be completed with a keyboard and mouse.',
      },
      {
        id: 'game-saved-progress',
        sourceQuestionId: 'game.progression',
        when: ['Ongoing world or campaign', 'Levels with a clear ending'],
        check: 'Closing and reopening the game restores the player’s saved progress.',
      },
      {
        id: 'game-single-player',
        sourceQuestionId: 'game.multiplayer',
        when: ['single-player'],
        check: 'A player can complete the normal flow without another player or an online session.',
      },
      {
        id: 'game-combat-conditional',
        sourceQuestionId: 'game.combat',
        when: ['yes'],
        check: 'A player can use the selected combat actions to overcome an opponent.',
      },
    ],
    technologyAreas: ['GAME_ENGINE'],
    readinessQuestionIds: [
      'game.genre',
      'game.player-verbs',
      'game.challenge',
      'game.combat',
      'game.outcome',
      'game.dimensions',
      'game.camera',
      'game.controls',
      'game.multiplayer',
      'game.progression',
      'game.world',
      'game.save',
      'game.art-direction',
      'game.platforms',
      'game.audio',
      'game.performance',
    ],
    reviewGroups: [
      'The game',
      'The player',
      'What the player does',
      'Controls',
      'Challenge and progression',
      'Save and multiplayer',
      'Platforms',
      'References',
    ],
  },
  MOBILE_APP: {
    type: 'MOBILE_APP',
    label: 'Mobile app',
    description: 'An app for phones or tablets, including offline and device features.',
    consumerNoun: 'app',
    sharedQuestionIds,
    questions: mobileAppQuestions,
    requirementMappings: mobileAppQuestions.map((question) => ({
      questionId: question.id,
      category:
        question.category === 'PROJECT' || question.category === 'STRUCTURE'
          ? 'FUNCTIONAL'
          : question.category,
      supportsNegative: [
        'mobile.accounts',
        'mobile.offline',
        'mobile.payments',
        'mobile.background',
        'mobile.external-service',
      ].includes(question.id),
    })),
    checkTemplates: [
      {
        id: 'mobile-offline',
        sourceQuestionId: 'mobile.offline',
        when: ['yes', 'partial'],
        check: 'The app’s selected core actions work with the internet connection turned off.',
      },
      {
        id: 'mobile-camera',
        sourceQuestionId: 'mobile.device-features',
        when: ['camera'],
        check: 'The app can open the camera or photo picker and return the chosen result.',
      },
      {
        id: 'mobile-platforms',
        sourceQuestionId: 'mobile.platforms',
        when: ['iOS', 'Android'],
        check: 'The core app journey works on every selected mobile system.',
      },
    ],
    technologyAreas: ['MOBILE_FRAMEWORK'],
    readinessQuestionIds: [
      'mobile.app-purpose',
      'mobile.devices',
      'mobile.platforms',
      'mobile.accounts',
      'mobile.offline',
      'mobile.device-features',
      'mobile.data',
      'mobile.notifications',
      'mobile.payments',
      'mobile.background',
      'mobile.external-service',
      'mobile.accessibility',
      'mobile.distribution',
    ],
    reviewGroups: [
      'The app',
      "Who it's for",
      'What people can do',
      'Devices and platforms',
      'Accounts and data',
      'Offline and device features',
      'Notifications',
      'References',
    ],
  },
};

export const PRIMARY_PROFILE_TYPES: ProjectType[] = ['WEBSITE', 'GAME', 'MOBILE_APP'];

export function getProfileDefinition(type: ProjectType): ProfileDefinition {
  return PROFILE_DEFINITIONS[type];
}

export const profileQuestions: QuestionDefinition[] = [
  ...earlyCommonQuestions.filter((question) => question.id === 'common.project-name'),
  ...gameExperienceQuestions,
  ...earlyCommonQuestions.filter((question) => question.id !== 'common.project-name'),
  ...websiteProductQuestions,
  ...gameProductQuestions,
  ...mobileAppQuestions,
  ...lateCommonQuestions,
  ...websiteTechnicalQuestions,
  ...gameTechnicalQuestions,
  ...legacyCommonQuestions,
];

export { gameQuestions, websiteQuestions };
