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
      'common.requirements': 'The player can complete and restart a level.',
      'common.platforms': ['desktop'],
      'game.genre': 'small puzzle game',
      'game.dimensions': '2D',
      'game.camera': 'top-down',
      'game.controls': ['keyboard-mouse'],
      'game.player-verbs': 'explore and solve',
      'game.multiplayer': 'single-player',
      'game.progression': 'short levels with local progress',
      'game.art-direction': 'minimal open-source-friendly pixel art',
      'game.engine': 'DONT_MIND',
    },
    acceptanceNotes: [
      '2D/2.5D-capable small-team game with a single-player loop.',
      'Desktop target and no multiplayer requirement.',
      'Open-source engine preference is represented by the no-preference decision path.',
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
