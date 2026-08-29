import type { ProjectType } from '../src/index';

export interface CharacterisationFixture {
  id: string;
  name: string;
  type: ProjectType;
  purpose: string;
}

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
