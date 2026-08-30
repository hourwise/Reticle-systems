import type { QuestionDefinition } from '../../question-engine/src/index';
import { gameQuestions } from '../game/src/index';
import { websiteQuestions } from '../website/src/index';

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
    category: 'BUSINESS',
    prompt: 'What is this project mainly for?',
    mainQuestion: 'What is this project mainly for?',
    helpText: 'Pick the closest fit. You can add a little detail if none of these fit.',
    answerType: 'single',
    presentation: 'SINGLE_CHOICE',
    options: [
      { label: 'Show photos, videos or other content', value: 'show-content' },
      { label: 'Sell something', value: 'sell' },
      { label: 'Let people use a tool or service', value: 'tool-service' },
      { label: 'Build a community', value: 'community' },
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
    category: 'BUSINESS',
    prompt: 'Who is it for?',
    mainQuestion: 'Who is it for?',
    helpText: 'Choose the closest audience. A particular group can be described briefly.',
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
    helpText:
      'References are optional. Add a screenshot, website, or colours, or continue without one.',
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
    helpText: 'You can change this later. Reticle never accepts a recommendation without asking.',
    answerType: 'single',
    presentation: 'TECHNICAL_GUIDED_CHOICE',
    options: [
      {
        label: 'Keep it simple and recommend things for me',
        value: 'GUIDANCE_ASSISTED',
        shortHelp:
          'Reticle will keep technical questions out of the way and recommend suitable options later.',
      },
      {
        label: 'Explain the options before I choose',
        value: 'GUIDANCE_EXPLAINED',
        shortHelp:
          'Reticle will show the main choices in plain language before asking you to decide.',
      },
      {
        label: 'Let me specify the technology myself',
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
const gameProductQuestions = gameQuestions.filter((question) => question.id !== 'game.engine');
const gameTechnicalQuestions = gameQuestions.filter((question) => question.id === 'game.engine');

export const profileQuestions: QuestionDefinition[] = [
  ...earlyCommonQuestions,
  ...websiteProductQuestions,
  ...gameProductQuestions,
  ...lateCommonQuestions,
  ...websiteTechnicalQuestions,
  ...gameTechnicalQuestions,
  ...legacyCommonQuestions,
];

export { gameQuestions, websiteQuestions };
