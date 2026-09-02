import {
  stableId,
  type ImplementationPreference,
  type PreferenceArea,
  type ProjectSpec,
  type ProjectType,
  type Requirement,
  type TechnologyAlternative,
  type TechnologyDecision,
} from '../../project-spec/src/index';

export const TECHNOLOGY_RULESET_VERSION = '1.0.0';
export const TECHNOLOGY_CATALOGUE_VERSION = '1.0.0';

export interface TechnologyCatalogueEntry {
  id: string;
  name: string;
  area: PreferenceArea;
  projectTypes: ProjectType[];
  platforms: string[];
  language: string;
  openSource: boolean;
  licence: string;
  costModel: 'FREE' | 'MIXED' | 'COMMERCIAL';
  dimensions: Record<string, number>;
  notes: string;
}

export interface TechnologyRecommendationInput {
  projectType: ProjectType;
  area: PreferenceArea;
  requirements: Requirement[];
  preferences: ImplementationPreference[];
  targetPlatforms: string[];
  budget?: 'LOW' | 'MEDIUM' | 'HIGH';
  teamSize?: 'SOLO' | 'SMALL' | 'LARGE';
  profileAnswers?: Record<string, string | number | boolean | string[]>;
}

export interface TechnologyRecommendation {
  decision: TechnologyDecision;
  candidates: Array<{
    entry: TechnologyCatalogueEntry;
    score: number;
    reasons: string[];
    excludedBy: string[];
  }>;
}

export const TECHNOLOGY_CATALOGUE: TechnologyCatalogueEntry[] = [
  {
    id: 'vite-react',
    name: 'Vite + React',
    area: 'FRONTEND_FRAMEWORK',
    projectTypes: ['WEBSITE'],
    platforms: ['web'],
    language: 'TypeScript',
    openSource: true,
    licence: 'MIT',
    costModel: 'FREE',
    dimensions: { browser: 10, smallTeam: 9, seo: 5, ssr: 2, accessibility: 8, agentFriendly: 9 },
    notes: 'Fast client-rendered web application foundation with a large ecosystem.',
  },
  {
    id: 'nextjs',
    name: 'Next.js',
    area: 'FRONTEND_FRAMEWORK',
    projectTypes: ['WEBSITE'],
    platforms: ['web'],
    language: 'TypeScript',
    openSource: true,
    licence: 'MIT',
    costModel: 'FREE',
    dimensions: { browser: 9, smallTeam: 8, seo: 10, ssr: 10, accessibility: 8, agentFriendly: 8 },
    notes: 'Full-stack React framework with strong server rendering and SEO support.',
  },
  {
    id: 'sveltekit',
    name: 'SvelteKit',
    area: 'FRONTEND_FRAMEWORK',
    projectTypes: ['WEBSITE'],
    platforms: ['web'],
    language: 'TypeScript',
    openSource: true,
    licence: 'MIT',
    costModel: 'FREE',
    dimensions: { browser: 9, smallTeam: 9, seo: 9, ssr: 9, accessibility: 8, agentFriendly: 7 },
    notes: 'Lean web framework suited to small teams that value simple output.',
  },
  {
    id: 'godot',
    name: 'Godot',
    area: 'GAME_ENGINE',
    projectTypes: ['GAME'],
    platforms: ['desktop', 'web', 'mobile', 'console'],
    language: 'GDScript / C#',
    openSource: true,
    licence: 'MIT',
    costModel: 'FREE',
    dimensions: { '2D': 10, '2.5D': 9, '3D': 7, smallTeam: 10, offline: 10, agentFriendly: 8 },
    notes: 'Open-source engine with especially strong 2D and small-team workflows.',
  },
  {
    id: 'unity',
    name: 'Unity',
    area: 'GAME_ENGINE',
    projectTypes: ['GAME'],
    platforms: ['desktop', 'web', 'mobile', 'console'],
    language: 'C#',
    openSource: false,
    licence: 'Unity terms',
    costModel: 'MIXED',
    dimensions: { '2D': 9, '2.5D': 9, '3D': 10, smallTeam: 8, offline: 9, agentFriendly: 9 },
    notes: 'Mature multi-platform engine with a large asset and tooling ecosystem.',
  },
  {
    id: 'unreal',
    name: 'Unreal Engine',
    area: 'GAME_ENGINE',
    projectTypes: ['GAME'],
    platforms: ['desktop', 'web', 'mobile', 'console'],
    language: 'C++ / Blueprints',
    openSource: false,
    licence: 'Epic terms',
    costModel: 'MIXED',
    dimensions: { '2D': 4, '2.5D': 7, '3D': 10, smallTeam: 5, offline: 9, agentFriendly: 7 },
    notes: 'High-end 3D engine with significant project and hardware complexity.',
  },
  {
    id: 'react-native',
    name: 'React Native',
    area: 'MOBILE_FRAMEWORK',
    projectTypes: ['MOBILE_APP'],
    platforms: ['iOS', 'Android'],
    language: 'TypeScript',
    openSource: true,
    licence: 'MIT',
    costModel: 'FREE',
    dimensions: {
      ios: 9,
      android: 9,
      offline: 8,
      smallTeam: 9,
      deviceFeatures: 8,
      agentFriendly: 9,
    },
    notes: 'Cross-platform mobile foundation with broad support for common device features.',
  },
  {
    id: 'flutter',
    name: 'Flutter',
    area: 'MOBILE_FRAMEWORK',
    projectTypes: ['MOBILE_APP'],
    platforms: ['iOS', 'Android'],
    language: 'Dart',
    openSource: true,
    licence: 'BSD-3-Clause',
    costModel: 'FREE',
    dimensions: {
      ios: 9,
      android: 9,
      offline: 8,
      smallTeam: 8,
      deviceFeatures: 8,
      agentFriendly: 8,
    },
    notes: 'Cross-platform mobile foundation with a consistent interface toolkit.',
  },
];

function preferenceFor(
  entry: TechnologyCatalogueEntry,
  preferences: ImplementationPreference[]
): ImplementationPreference[] {
  return preferences.filter(
    (preference) =>
      (preference.area === entry.area ||
        (preference.area === 'LANGUAGE' &&
          (entry.area === 'FRONTEND_FRAMEWORK' ||
            entry.area === 'GAME_ENGINE' ||
            entry.area === 'MOBILE_FRAMEWORK'))) &&
      (preference.subject.toLowerCase() === entry.name.toLowerCase() ||
        preference.subject.toLowerCase() === entry.id.toLowerCase() ||
        entry.name.toLowerCase().includes(preference.subject.toLowerCase()) ||
        entry.language.toLowerCase().includes(preference.subject.toLowerCase()))
  );
}

function relevantSignals(input: TechnologyRecommendationInput): string[] {
  const text = input.requirements.map((requirement) => requirement.text.toLowerCase()).join(' ');
  const signals: string[] = [];
  if (input.projectType === 'GAME') {
    const dimensions = String(input.profileAnswers?.['game.dimensions'] ?? '');
    if (/2\.5d|2d/i.test(`${text} ${dimensions}`)) signals.push('2D');
    if (/3d/i.test(`${text} ${dimensions}`)) signals.push('3D');
    if (/offline|local only/.test(text)) signals.push('offline');
  } else if (input.projectType === 'WEBSITE') {
    if (/seo|search engine|discoverable/.test(text)) signals.push('seo');
    if (/server render|ssr/.test(text)) signals.push('ssr');
    if (/accessib|wcag/.test(text)) signals.push('accessibility');
    signals.push('browser');
  } else {
    const platforms = input.targetPlatforms.join(' ').toLowerCase();
    if (platforms.includes('ios')) signals.push('ios');
    if (platforms.includes('android')) signals.push('android');
    if (/offline|without an internet/.test(text)) signals.push('offline');
    if (/camera|photos|location|microphone|contacts|bluetooth|device feature/.test(text)) {
      signals.push('deviceFeatures');
    }
  }
  return signals;
}

function scoreEntry(
  entry: TechnologyCatalogueEntry,
  input: TechnologyRecommendationInput
): { score: number; reasons: string[] } {
  const signals = relevantSignals(input);
  const reasons: string[] = [];
  let score = 45;

  const platformMatches = input.targetPlatforms.filter((platform) =>
    entry.platforms.includes(platform)
  ).length;
  if (input.targetPlatforms.length > 0 && platformMatches === input.targetPlatforms.length) {
    score += 15;
    reasons.push('all required platforms are supported');
  } else if (platformMatches > 0) {
    score += 7;
    reasons.push(`${platformMatches} required platform(s) are supported`);
  }

  for (const signal of signals) {
    const value = entry.dimensions[signal] ?? 0;
    score += Math.round(value / 3);
    if (value >= 8) reasons.push(`${signal.toLowerCase()} fit is strong`);
  }

  const teamSize = input.teamSize ?? 'SMALL';
  if (teamSize === 'SOLO' || teamSize === 'SMALL') {
    score += Math.round((entry.dimensions.smallTeam ?? 0) / 2);
    if ((entry.dimensions.smallTeam ?? 0) >= 8) reasons.push('appropriate for a small team');
  }

  if (entry.openSource) {
    score += 3;
    reasons.push('open-source licence');
  }

  if (input.budget === 'LOW' && entry.costModel === 'FREE') {
    score += 7;
    reasons.push('fits a low budget');
  }

  const matchingPreferences = preferenceFor(entry, input.preferences);
  for (const preference of matchingPreferences) {
    if (preference.state === 'REQUIRED') {
      score += 20;
      reasons.push('explicitly required by the user');
    } else if (preference.state === 'PREFERRED') {
      score += 12;
      reasons.push('preferred by the user');
    } else if (preference.state === 'DONT_MIND') {
      reasons.push('compatible with the user’s no-preference answer');
    } else if (preference.state === 'AVOID') {
      score -= 30;
    }
  }

  const licencePreferences = input.preferences.filter(
    (preference) =>
      preference.area === 'LICENSE' && /open.source|mit|permissive/i.test(preference.subject)
  );
  if (
    entry.openSource &&
    licencePreferences.some((preference) => preference.state === 'PREFERRED')
  ) {
    score += 8;
    reasons.push('open-source licence is preferred');
  }

  return { score: Math.max(0, Math.min(100, score)), reasons: [...new Set(reasons)] };
}

function excludedBy(
  entry: TechnologyCatalogueEntry,
  input: TechnologyRecommendationInput
): string[] {
  const reasons: string[] = [];
  const prefs = input.preferences.filter(
    (preference) =>
      preference.area === entry.area ||
      (preference.area === 'LANGUAGE' &&
        (entry.area === 'FRONTEND_FRAMEWORK' ||
          entry.area === 'GAME_ENGINE' ||
          entry.area === 'MOBILE_FRAMEWORK'))
  );
  const matches = preferenceFor(entry, input.preferences);
  if (matches.some((preference) => preference.state === 'FORBIDDEN'))
    reasons.push('technology is forbidden');
  if (matches.some((preference) => preference.state === 'AVOID'))
    reasons.push('technology is marked avoid');
  if (
    prefs.some((preference) => preference.state === 'REQUIRED') &&
    !matches.some((preference) => preference.state === 'REQUIRED')
  ) {
    reasons.push('a different technology is explicitly required');
  }
  if (!entry.projectTypes.includes(input.projectType)) reasons.push('project type is unsupported');
  return reasons;
}

export function recommendTechnology(
  input: TechnologyRecommendationInput
): TechnologyRecommendation {
  const entries = TECHNOLOGY_CATALOGUE.filter((entry) => entry.area === input.area);
  const candidates = entries.map((entry) => {
    const excluded = excludedBy(entry, input);
    const scored = scoreEntry(entry, input);
    return { entry, score: scored.score, reasons: scored.reasons, excludedBy: excluded };
  });
  const eligible = candidates
    .filter((candidate) => candidate.excludedBy.length === 0)
    .sort((left, right) => right.score - left.score || left.entry.id.localeCompare(right.entry.id));
  const selected = eligible[0] ?? null;
  const alternatives: TechnologyAlternative[] = candidates
    .filter((candidate) => !selected || candidate.entry.id !== selected.entry.id)
    .sort((left, right) => right.score - left.score || left.entry.id.localeCompare(right.entry.id))
    .map((candidate) => ({
      name: candidate.entry.name,
      score: candidate.score,
      reason: candidate.excludedBy[0] ?? candidate.reasons[0] ?? 'lower deterministic fit score',
      excludedBy: candidate.excludedBy.length > 0 ? candidate.excludedBy : undefined,
    }));
  const triggeredByRequirementIds = input.requirements
    .filter((requirement) => requirement.priority === 'MUST' || requirement.priority === 'SHOULD')
    .map((requirement) => requirement.id)
    .sort();
  const decision: TechnologyDecision = {
    id: stableId('tech', input.area, input.projectType, selected?.entry.id ?? 'unresolved'),
    status: selected ? 'RECOMMENDED_NOT_ACCEPTED' : 'UNRESOLVED',
    authority: selected ? 'RECOMMENDED' : 'UNRESOLVED',
    sourceIds: [],
    area: input.area,
    selected: selected?.entry.name ?? null,
    score: selected?.score ?? null,
    reasons: selected?.reasons ?? ['no eligible technology satisfies the hard constraints'],
    triggeredByRequirementIds,
    excludedAlternatives: candidates
      .filter((candidate) => candidate.excludedBy.length > 0)
      .map((candidate) => candidate.entry.name)
      .sort(),
    alternatives,
    rulesetVersion: TECHNOLOGY_RULESET_VERSION,
    catalogueVersion: TECHNOLOGY_CATALOGUE_VERSION,
  };
  return { decision, candidates };
}

export function recommendForProject(spec: ProjectSpec): TechnologyDecision[] {
  const area: PreferenceArea =
    spec.project.type === 'GAME'
      ? 'GAME_ENGINE'
      : spec.project.type === 'MOBILE_APP'
        ? 'MOBILE_FRAMEWORK'
        : 'FRONTEND_FRAMEWORK';
  const existing = spec.technologyDecisions.find((decision) => decision.area === area);
  if (existing && (existing.status === 'USER_CONFIRMED' || existing.status === 'REJECTED')) {
    return [existing];
  }
  return [
    recommendTechnology({
      projectType: spec.project.type,
      area,
      requirements: spec.requirements,
      preferences: spec.implementationPreferences,
      targetPlatforms: spec.structure.targetPlatforms,
      teamSize: 'SMALL',
      profileAnswers: spec.profile.answers,
    }).decision,
  ];
}

export function acceptTechnologyDecision(decision: TechnologyDecision): TechnologyDecision {
  if (!decision.selected) return decision;
  return {
    ...decision,
    status: 'USER_CONFIRMED',
    authority: 'USER_CONFIRMED',
    userDecision: {
      type: 'ACCEPT_RECOMMENDATION',
      selected: decision.selected,
      authority: 'USER_CONFIRMED',
    },
  };
}

export function rejectTechnologyDecision(decision: TechnologyDecision): TechnologyDecision {
  return {
    ...decision,
    status: 'REJECTED',
    authority: 'REJECTED',
    selected: null,
    score: null,
    userDecision: {
      type: 'REJECT_RECOMMENDATION',
      selected: null,
      authority: 'REJECTED',
    },
  };
}

export function acceptTechnologyAlternative(
  decision: TechnologyDecision,
  name: string
): TechnologyDecision {
  const alternative = decision.alternatives.find((item) => item.name === name);
  if (!alternative) return decision;
  return {
    ...decision,
    selected: alternative.name,
    score: alternative.score,
    status: 'USER_CONFIRMED',
    authority: 'USER_CONFIRMED',
    reasons: ['Selected by the user from the evaluated alternatives.', alternative.reason],
    userDecision: {
      type: 'ACCEPT_ALTERNATIVE',
      selected: alternative.name,
      authority: 'USER_CONFIRMED',
    },
  };
}
