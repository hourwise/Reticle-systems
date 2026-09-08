import type { ProjectType } from '../src/index';

export interface CharacterisationFixture {
  id: string;
  name: string;
  type: ProjectType;
  purpose: string;
}

export interface PhoenixAcceptanceFixture {
  id: string;
  type: ProjectType;
  answers: Record<string, string | boolean | string[]>;
  acceptanceNotes: string[];
}

/** Stable user-level journeys used by the Phoenix acceptance pass. */
export const phoenixAcceptanceFixtures: PhoenixAcceptanceFixture[] = [
  {
    id: 'website-responsive-authenticated-app',
    type: 'WEBSITE',
    answers: {
      'common.project-name': 'Atlas Desk',
      'common.project-summary': 'A responsive project workspace for independent teams.',
      'common.goal': 'Help independent teams define and track a project.',
      'common.audience': 'Independent builders and small teams.',
      'common.requirements': 'Users can create and reopen a project.',
      'common.platforms': ['web', 'desktop', 'mobile'],
      'website.pages': 'Home, Dashboard, Settings',
      'website.visitor-actions': ['browse-content', 'search'],
      'website.content-ownership': 'admins',
      'website.auth': 'yes',
      'website.data': 'persistent project records',
      'website.payments': 'no',
      'website.responsive': ['desktop', 'mobile'],
      'website.accessibility': 'WCAG 2.2 AA',
      'website.seo': false,
      'website.hosting': 'cloud hosting',
      'website.frontend': 'Vite + React',
    },
    acceptanceNotes: [
      'Responsive web app with authentication and persistent data.',
      'No payment flow.',
      'React-preferred, TypeScript-friendly, cloud-hosted implementation.',
    ],
  },
  {
    id: 'game-small-2d-puzzle',
    type: 'GAME',
    answers: {
      'common.project-name': 'Lantern Loop',
      'common.project-summary': 'A compact 2D puzzle game for desktop players.',
      'common.goal': 'Give players a short, replayable puzzle challenge.',
      'common.audience': 'Players who enjoy small experimental puzzle games.',
      'game.experience': 'puzzles',
      'game.audience': 'A broad range of players',
      'common.requirements': 'The player can complete and restart a level.',
      'common.platforms': ['desktop'],
      'game.genre': 'small puzzle game',
      'game.dimensions': '2D',
      'game.camera': 'top-down',
      'game.controls': ['keyboard-mouse'],
      'game.player-verbs': ['explore', 'solve puzzles'],
      'game.challenge': ['puzzles'],
      'game.outcome': 'clear-goal',
      'game.multiplayer': 'single-player',
      'game.progression': 'short levels with local progress',
      'game.world': 'levels',
      'game.save': 'yes',
      'game.art-direction': 'minimal open-source-friendly pixel art',
      'game.engine': 'DONT_MIND',
      'game.audio': 'effects',
      'game.performance': 'stable-frame-rate',
    },
    acceptanceNotes: [
      '2D/2.5D-capable small-team game with a single-player loop.',
      'Desktop target and no multiplayer requirement.',
      'Open-source engine preference is represented by the no-preference decision path.',
    ],
  },
];

/** Adversarial guided-intake journeys for unresolved and delegated choices. */
export const phoenixGuidedAcceptanceFixtures: PhoenixAcceptanceFixture[] = [
  {
    id: 'website-guided-unresolved-and-custom',
    type: 'WEBSITE',
    answers: {
      'common.project-name': 'Sausage Stories',
      'common.project-summary': 'A small site for sharing and finding recipe stories.',
      'common.goal': 'Help visitors find useful recipe stories.',
      'common.audience': 'People looking for approachable recipes.',
      'common.requirements': 'Visitors can open a story and read its recipe.',
      'common.platforms': ['web'],
      'website.pages': 'Home, Stories',
      'website.visitor-actions': ['browse-content', 'search', 'custom:request a quote'],
      'website.content-ownership': 'UNRESOLVED',
      'website.auth': 'UNRESOLVED',
      'website.data': 'none',
      'website.payments': 'UNRESOLVED',
      'website.responsive': ['mobile', 'desktop'],
      'website.accessibility': 'UNRESOLVED',
      'website.seo': false,
      'website.hosting': 'UNRESOLVED',
      'website.frontend': 'DONT_MIND',
    },
    acceptanceNotes: [
      'Unresolved account, content, payment, accessibility, and hosting choices remain open decisions.',
      'The custom visitor action is preserved as explicit domain content.',
      'Frontend delegation is distinct from unresolved uncertainty.',
    ],
  },
  {
    id: 'game-guided-unresolved-and-delegated',
    type: 'GAME',
    answers: {
      'common.project-name': 'Clue Garden',
      'common.project-summary': 'A compact game about finding clues in a garden.',
      'common.goal': 'Give players a short observation and discovery loop.',
      'common.audience': 'Players who enjoy small exploratory games.',
      'game.experience': 'explore',
      'game.audience': 'A broad range of players',
      'common.requirements': 'The player can start and finish a short session.',
      'common.platforms': ['desktop'],
      'game.genre': 'exploration puzzle',
      'game.dimensions': '2D',
      'game.camera': 'UNRESOLVED',
      'game.controls': ['keyboard-mouse'],
      'game.player-verbs': ['explore', 'custom:photograph clues'],
      'game.multiplayer': 'UNRESOLVED',
      'game.progression': 'A short session with a clear ending.',
      'game.art-direction': 'Warm illustrated garden scenes.',
      'game.engine': 'DONT_MIND',
    },
    acceptanceNotes: [
      'Camera and multiplayer remain first-class unresolved decisions.',
      'Engine delegation is explicitly represented for deterministic selection.',
      'No camera effects are inferred from the unresolved answer.',
    ],
  },
];

/** Consumer-first C3C journeys captured from the bounded browser checklist. */
export const phoenixC3CAcceptanceFixtures: PhoenixAcceptanceFixture[] = [
  {
    id: 'website-pickles-and-gherkins',
    type: 'WEBSITE',
    answers: {
      'common.project-name': 'Pickles and gherkins',
      'common.primary-purpose': 'show-content',
      'common.audience': 'Anyone',
      'website.visitor-actions': [
        'browse-content',
        'search',
        'filter-sort',
        'upload-something',
        'share',
        'custom:compare pickle sizes',
      ],
      'website.content-types': ['Photos'],
      'website.content-ownership': 'both',
      'website.auth': 'partial',
      'website.forms': 'yes',
      'website.external-service': 'yes',
      'website.page-proposal': 'CONFIRM:Home|Browse|Search|Upload|Sign in / account',
      'website.stored-data-proposal': 'CONFIRM:Uploaded content|Who uploaded it|Account details',
      'website.devices': ['Phone', 'Tablet', 'Computer'],
      'website.seo': 'true',
      'website.accessibility': 'baseline',
      'common.references': 'NOT_YET',
      'common.guidance': 'GUIDANCE_ASSISTED',
    },
    acceptanceNotes: [
      'Bounded Website actions preserve the custom comparison as an explicit requirement.',
      'Page and stored-data proposals are confirmed as deterministic user-visible decisions.',
      'Assisted guidance leaves frontend and hosting outside the normal journey.',
    ],
  },
  {
    id: 'game-vague-but-bounded',
    type: 'GAME',
    answers: {
      'common.project-name': 'Lantern Loop',
      'common.primary-purpose': 'custom:make a small game',
      'common.audience': 'Anyone',
      'game.experience': 'puzzles',
      'game.audience': 'A broad range of players',
      'game.genre': 'Puzzle',
      'game.player-verbs': ['Explore', 'Solve puzzles'],
      'game.challenge': ['puzzles'],
      'game.outcome': 'clear-goal',
      'game.dimensions': '2D',
      'game.camera': 'I have not decided',
      'game.controls': ['keyboard-mouse'],
      'game.multiplayer': 'Single-player',
      'game.progression': 'Short sessions or runs',
      'game.world': 'runs',
      'game.audio': 'effects',
      'game.performance': 'responsive-controls',
      'game.art-direction': 'Illustrated',
      'game.platforms': ['desktop', 'web'],
      'common.references': 'NOT_YET',
      'common.guidance': 'GUIDANCE_ASSISTED',
    },
    acceptanceNotes: [
      'The vague Game concept is shaped through bounded genre, verbs, camera, controls, and progression choices.',
      'No engine question is reachable in assisted guidance.',
    ],
  },
];

/** C3D progressive consumer journey fixture used for fresh characterisation. */
export const phoenixC3DAcceptanceFixtures: PhoenixAcceptanceFixture[] = [
  {
    id: 'website-pickles-and-sausage',
    type: 'WEBSITE',
    answers: {
      'common.project-name': 'Pickles and Sausage',
      'common.primary-purpose': 'show-content',
      'common.audience': 'Anyone',
      'website.visitor-actions': [
        'browse-content',
        'upload-something',
        'share',
        'comment-interact',
        'sign-in',
        'search',
        'filter-sort',
      ],
      'website.content-types': ['Photos', 'Video', 'Text or articles', 'Ratings'],
      'website.content-ownership': 'both',
      'website.auth': 'partial',
      'website.forms': 'yes',
      'website.external-service': 'yes',
      'website.page-proposal': 'CONFIRM:Home|Browse|Search|Upload|Sign in / account',
      'website.stored-data-proposal':
        'CONFIRM:Uploaded content|Who uploaded it|Visitor interactions|Account details',
      'website.devices': ['Phone', 'Tablet', 'Computer'],
      'website.seo': 'true',
      'website.accessibility': 'baseline',
      'common.references': 'NOT_YET',
      'common.guidance': 'GUIDANCE_ASSISTED',
    },
    acceptanceNotes: [
      'Consumer Website flow covers browsing, uploading, sharing, comments, accounts, search, filtering, and sorting.',
      'Content includes photos, video, text or articles, and ratings with shared ownership.',
      'References are added and classified after intake, before review.',
    ],
  },
];

/** The initial regression corpus named by the Phoenix build plan. */
export const initialCharacterisationCorpus: CharacterisationFixture[] = [
  {
    id: 'brochure-website',
    name: 'Simple brochure website',
    type: 'WEBSITE',
    purpose: 'Present a service and contact details.',
  },
  {
    id: 'saas-auth-payments',
    name: 'SaaS with auth and payments',
    type: 'WEBSITE',
    purpose: 'Provide a paid authenticated workflow.',
  },
  {
    id: 'interactive-web-app',
    name: 'Interactive web application',
    type: 'WEBSITE',
    purpose: 'Let users complete an interactive task in a browser.',
  },
  {
    id: 'mobile-app',
    name: 'Mobile app',
    type: 'WEBSITE',
    purpose: 'Provide a touch-first product experience.',
  },
  { id: '2d-game', name: '2D game', type: 'GAME', purpose: 'Deliver a 2D playable game loop.' },
  {
    id: '2-5d-game',
    name: '2.5D game',
    type: 'GAME',
    purpose: 'Deliver a game using 2.5D presentation.',
  },
  { id: '3d-game', name: '3D game', type: 'GAME', purpose: 'Deliver a 3D playable game loop.' },
  {
    id: 'api-only-project',
    name: 'API-only project',
    type: 'WEBSITE',
    purpose: 'Expose a programmatic service without a page-heavy UI.',
  },
  {
    id: 'automation-project',
    name: 'Automation project',
    type: 'WEBSITE',
    purpose: 'Automate a repeatable business operation.',
  },
  {
    id: 'ambiguous-incomplete-idea',
    name: 'Ambiguous incomplete idea',
    type: 'WEBSITE',
    purpose: 'Capture an idea that still needs clarification.',
  },
  {
    id: 'contradictory-requirements',
    name: 'Contradictory requirements',
    type: 'WEBSITE',
    purpose: 'Exercise conflict detection and resolution.',
  },
  {
    id: 'strong-technology-preference',
    name: 'Strong technology preference',
    type: 'GAME',
    purpose: 'Exercise explicit technology preference handling.',
  },
  {
    id: 'no-technology-preference',
    name: 'No technology preference',
    type: 'GAME',
    purpose: 'Exercise neutral deterministic recommendation.',
  },
];
