import type { QuestionDefinition } from '../../question-engine/src/index';
import { gameQuestions } from '../game/src/index';
import { websiteQuestions } from '../website/src/index';

export const commonQuestions: QuestionDefinition[] = [
  {
    id: 'common.project-name',
    profile: 'COMMON',
    category: 'PROJECT',
    prompt: 'What is the project called?',
    mainQuestion: 'What is the project called?',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: true,
    produces: ['project.name'],
  },
  {
    id: 'common.project-summary',
    profile: 'COMMON',
    category: 'PROJECT',
    prompt: 'What are you building?',
    helpText: 'Describe the outcome, not the technology.',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: true,
    produces: ['project.summary'],
  },
  {
    id: 'common.goal',
    profile: 'COMMON',
    category: 'BUSINESS',
    prompt: 'What is the primary goal?',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: true,
    produces: ['goals'],
  },
  {
    id: 'common.audience',
    profile: 'COMMON',
    category: 'BUSINESS',
    prompt: 'Who is this for?',
    answerType: 'text',
    presentation: 'FREE_TEXT',
    required: true,
    produces: ['audience'],
  },
  {
    id: 'common.requirements',
    profile: 'COMMON',
    category: 'FUNCTIONAL',
    prompt: 'What must the first version do?',
    helpText:
      'Enter one requirement per line. These remain user-stated until explicitly confirmed.',
    answerType: 'text',
    presentation: 'LONG_TEXT',
    required: true,
    produces: ['requirements'],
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
    required: true,
    produces: ['structure.targetPlatforms'],
  },
];

export const profileQuestions: QuestionDefinition[] = [
  ...commonQuestions,
  ...websiteQuestions,
  ...gameQuestions,
];

export { gameQuestions, websiteQuestions };
