import { describe, expect, it } from 'vitest';
import {
  applyQuestionAnswer,
  getNextQuestion,
  getRelevantQuestions,
  rebuildProjectFromAnswers,
  questionApplies,
} from '@question-engine';
import { createEmptyProjectSpec, parseProjectSpec, stableStringify } from '@project-spec';
import { getProfileDefinition, PRIMARY_PROFILE_TYPES, profileQuestions } from '@profiles';
import { recommendForProject } from '@technology-rules';
import { lintProjectSpec } from '@readiness';
import { compileProject } from '@compiler';
import {
  decodeReticleContainer,
  exportReticleContainer,
  importReticleContainer,
} from '@reticle-container';
import { createInMemoryEvidenceSourceStore } from '@/lib/evidenceSourceStore';
import { LOCAL_SPEC_KEY } from '@/lib/phoenixStorage';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';
import { groupConsumerRequirements } from '@/lib/consumerReview';

const mobileAnswers = {
  'common.project-name': 'Pocket Pantry',
  'common.primary-purpose': 'tool-service',
  'common.audience': 'Anyone',
  'common.references': 'NOT_YET',
  'common.guidance': 'GUIDANCE_ASSISTED',
  'mobile.app-purpose': 'Track or organise something',
  'mobile.devices': ['phone', 'tablet'],
  'mobile.platforms': ['iOS', 'Android'],
  'mobile.accounts': 'no',
  'mobile.offline': 'yes',
  'mobile.device-features': ['camera'],
  'mobile.data': 'none',
  'mobile.notifications': 'scheduled',
  'mobile.payments': 'no',
  'mobile.background': 'no',
  'mobile.external-service': 'no',
  'mobile.accessibility': 'baseline',
  'mobile.distribution': ['Apple App Store', 'Google Play'],
};

const websiteAnswers = {
  'common.project-name': 'Local History',
  'common.primary-purpose': 'show-content',
  'common.audience': 'Anyone',
  'common.references': 'NOT_YET',
  'common.guidance': 'GUIDANCE_ASSISTED',
  'website.visitor-actions': ['browse-content', 'search', 'contact-someone'],
  'website.content-types': ['Text or articles'],
  'website.content-ownership': 'admins',
  'website.page-proposal': 'CONFIRM:Home|Browse|Search|Contact',
  'website.stored-data-proposal': 'CONFIRM:',
  'website.forms': 'no',
  'website.external-service': 'no',
  'website.devices': ['Phone', 'Computer'],
  'website.seo': 'false',
  'website.accessibility': 'baseline',
};

const gameAnswers = {
  'common.project-name': 'Pocket Quest',
  'common.primary-purpose': 'tool-service',
  'game.experience': 'puzzles',
  'game.audience': 'A broad range of players',
  'common.references': 'NOT_YET',
  'common.guidance': 'GUIDANCE_ASSISTED',
  'game.genre': 'Action',
  'game.player-verbs': ['explore'],
  'game.challenge': ['puzzles'],
  'game.outcome': 'clear-goal',
  'game.dimensions': '2D',
  'game.camera': 'side-on',
  'game.controls': ['keyboard-mouse', 'controller'],
  'game.multiplayer': 'single-player',
  'game.progression': 'Short sessions or runs',
  'game.world': 'runs',
  'game.audio': 'effects',
  'game.performance': 'responsive-controls',
  'game.art-direction': 'Minimal and clean',
  'game.platforms': ['desktop'],
};

describe('C3E profile-specific journeys', () => {
  it('exposes exactly Website, Game, and Mobile app as primary profiles', () => {
    expect(PRIMARY_PROFILE_TYPES).toEqual(['WEBSITE', 'GAME', 'MOBILE_APP']);
    expect(PRIMARY_PROFILE_TYPES.map((type) => getProfileDefinition(type).label)).toEqual([
      'Website',
      'Game',
      'Mobile app',
    ]);
  });

  it('keeps shared questions small while materially separating all three journeys', () => {
    const firstQuestionIds = (type: 'WEBSITE' | 'GAME' | 'MOBILE_APP') =>
      getRelevantQuestions(profileQuestions, {}, type).map((question) => question.id);
    const website = firstQuestionIds('WEBSITE');
    const game = firstQuestionIds('GAME');
    const mobile = firstQuestionIds('MOBILE_APP');

    expect(website).toEqual(expect.arrayContaining(['common.project-name', 'common.audience']));
    expect(game).toEqual(
      expect.arrayContaining(['game.audience', 'game.genre', 'game.player-verbs'])
    );
    expect(game).not.toContain('common.audience');
    expect(mobile).toEqual(expect.arrayContaining(['mobile.app-purpose', 'mobile.platforms']));
    expect(website).not.toContain('game.genre');
    expect(website).not.toContain('mobile.app-purpose');
    expect(game).not.toContain('website.visitor-actions');
    expect(game).not.toContain('mobile.device-features');
    expect(mobile).not.toContain('website.seo');
    expect(mobile).not.toContain('game.camera');
  });

  it('builds a canonical Mobile App ProjectSpec from the complete assisted journey', () => {
    const draft = createEmptyProjectSpec({ name: 'Untitled project', type: 'MOBILE_APP' });
    const built = rebuildProjectFromAnswers(draft, mobileAnswers, 'MOBILE_APP', profileQuestions);

    expect(getNextQuestion(profileQuestions, built.profile.answers, 'MOBILE_APP')).toBeNull();
    expect(built.project.type).toBe('MOBILE_APP');
    expect(built.profile.id).toBe('MOBILE_APP');
    expect(built.project.name).toBe('Pocket Pantry');
    expect(built.structure.targetPlatforms).toEqual(['iOS', 'Android']);
    expect(
      built.requirements.some(
        (item) => item.text === 'The app does not require payments inside the app.'
      )
    ).toBe(true);
    expect(
      built.requirements.some((item) => item.text === 'The app does not require user accounts.')
    ).toBe(true);
    expect(built.requirements.every((item) => item.acceptanceCriteria.length > 0)).toBe(true);
    expect(built.requirements.map((item) => item.acceptanceCriteria[0]?.text)).not.toContain(
      'The implementation demonstrates this requirement in the finished product.'
    );
    expect(parseProjectSpec(stableStringify(built)).error).toBeNull();
  });

  it('characterizes equivalent tracking intent as three different domain journeys', () => {
    const website = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'WEBSITE' }),
      websiteAnswers,
      'WEBSITE',
      profileQuestions
    );
    const game = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
      gameAnswers,
      'GAME',
      profileQuestions
    );
    const mobile = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'MOBILE_APP' }),
      mobileAnswers,
      'MOBILE_APP',
      profileQuestions
    );

    expect(website.project.type).toBe('WEBSITE');
    expect(game.project.type).toBe('GAME');
    expect(mobile.project.type).toBe('MOBILE_APP');
    expect(getNextQuestion(profileQuestions, website.profile.answers, 'WEBSITE')).toBeNull();
    expect(getNextQuestion(profileQuestions, game.profile.answers, 'GAME')).toBeNull();
    expect(getNextQuestion(profileQuestions, mobile.profile.answers, 'MOBILE_APP')).toBeNull();
    expect(website.requirements.some((item) => item.text.includes('website'))).toBe(true);
    expect(game.requirements.some((item) => item.text.includes('game'))).toBe(true);
    expect(mobile.requirements.some((item) => item.text.includes('app'))).toBe(true);
    expect(
      website.requirements.find((item) => item.text.includes('does not require visitor forms'))
        ?.acceptanceCriteria[0]?.text
    ).toContain('without sending a form');
    expect(
      game.requirements.find((item) => item.text.includes('supports single player'))
        ?.acceptanceCriteria[0]?.text
    ).toContain('without another player');
    expect(
      mobile.requirements.find((item) => item.text.includes('does not require payments'))
        ?.acceptanceCriteria[0]?.text
    ).toContain('without entering payment details');
    expect(website.profile.answers['game.genre']).toBeUndefined();
    expect(game.profile.answers['website.visitor-actions']).toBeUndefined();
    expect(mobile.profile.answers['game.camera']).toBeUndefined();
    expect(compileProject(mobile).files['project-spec.json']).toContain('MOBILE_APP');
    expect(
      groupConsumerRequirements(game.requirements, 'GAME').map((section) => section.title)
    ).toEqual(
      expect.arrayContaining(['Controls', 'Challenge and progression', 'Saving and multiplayer'])
    );
  });

  it('uses useful profile-specific checks and does not invent a fallback check', () => {
    expect(getProfileDefinition('WEBSITE').checkTemplates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'website-no-payments' }),
        expect.objectContaining({ id: 'website-responsive' }),
      ])
    );
    expect(getProfileDefinition('GAME').checkTemplates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'game-keyboard-mouse' }),
        expect.objectContaining({ id: 'game-single-player' }),
      ])
    );
    expect(getProfileDefinition('MOBILE_APP').checkTemplates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'mobile-offline' }),
        expect.objectContaining({ id: 'mobile-camera' }),
      ])
    );

    const legacyFreeText = profileQuestions.find(
      (question) => question.id === 'common.requirements'
    )!;
    const withFreeText = applyQuestionAnswer(
      createEmptyProjectSpec({ name: 'Free text', type: 'WEBSITE' }),
      legacyFreeText,
      'The person can invent an arbitrary workflow.',
      profileQuestions
    );
    expect(withFreeText.requirements[0]?.acceptanceCriteria).toEqual([]);
  });

  it('keeps Mobile technology recommendations out of Website and Game choices', () => {
    const draft = createEmptyProjectSpec({ name: 'Pocket Pantry', type: 'MOBILE_APP' });
    const spec = rebuildProjectFromAnswers(draft, mobileAnswers, 'MOBILE_APP', profileQuestions);
    const decision = recommendForProject(spec)[0];

    expect(decision.area).toBe('MOBILE_FRAMEWORK');
    expect(['React Native', 'Flutter']).toContain(decision.selected);
    expect(decision.alternatives.map((item) => item.name)).not.toContain('Next.js');
    expect(decision.alternatives.map((item) => item.name)).not.toContain('Godot');
  });

  it('keeps irrelevant conditional questions out of each active profile', () => {
    const websiteSeo = profileQuestions.find((question) => question.id === 'website.seo')!;
    const gameCamera = profileQuestions.find((question) => question.id === 'game.camera')!;
    const mobileOffline = profileQuestions.find((question) => question.id === 'mobile.offline')!;

    expect(questionApplies(websiteSeo, {}, 'GAME')).toBe(false);
    expect(questionApplies(gameCamera, {}, 'MOBILE_APP')).toBe(false);
    expect(questionApplies(mobileOffline, {}, 'WEBSITE')).toBe(false);

    const websiteForms = profileQuestions.find((question) => question.id === 'website.forms')!;
    const websiteService = profileQuestions.find(
      (question) => question.id === 'website.external-service'
    )!;
    const gameCombat = profileQuestions.find((question) => question.id === 'game.combat')!;
    const gameSave = profileQuestions.find((question) => question.id === 'game.save')!;
    expect(
      questionApplies(websiteForms, { 'website.visitor-actions': ['browse-content'] }, 'WEBSITE')
    ).toBe(false);
    expect(
      questionApplies(websiteForms, { 'website.visitor-actions': ['contact-someone'] }, 'WEBSITE')
    ).toBe(true);
    expect(
      questionApplies(websiteService, { 'website.visitor-actions': ['browse-content'] }, 'WEBSITE')
    ).toBe(false);
    expect(questionApplies(gameCombat, { 'game.challenge': ['puzzles'] }, 'GAME')).toBe(false);
    expect(questionApplies(gameCombat, { 'game.challenge': ['combat'] }, 'GAME')).toBe(true);
    expect(
      questionApplies(gameSave, { 'game.progression': 'Short sessions or runs' }, 'GAME')
    ).toBe(false);
    expect(
      questionApplies(gameSave, { 'game.progression': 'Levels with a clear ending' }, 'GAME')
    ).toBe(true);
  });

  it('keeps Mobile readiness inputs human at the presentation boundary', () => {
    const draft = createEmptyProjectSpec({ name: 'Pocket Pantry', type: 'MOBILE_APP' });
    const report = lintProjectSpec(draft);
    const profileCheck = report.checks.find((check) => check.id === 'profile-fields')!;

    expect(profileCheck.label).toBe('Mobile app choices');
    expect(profileCheck.message).not.toContain('mobile.app-purpose');
    expect(profileCheck.message).not.toContain('profile-fields');
  });

  it('round-trips a Mobile App ProjectSpec through the existing portable container', async () => {
    const draft = createEmptyProjectSpec({ name: 'Pocket Pantry', type: 'MOBILE_APP' });
    const spec = rebuildProjectFromAnswers(draft, mobileAnswers, 'MOBILE_APP', profileQuestions);
    const store = createInMemoryEvidenceSourceStore();
    const encoded = await exportReticleContainer(spec, store);
    expect(encoded.status).toBe('COMPLETE');
    const decoded = await decodeReticleContainer(encoded.containerBytes!);

    expect(decoded.status).toBe('VALID');
    expect(decoded.logicalBundle?.projectSpec.project.type).toBe('MOBILE_APP');
    expect(decoded.logicalBundle?.projectSpec.profile.answers['mobile.platforms']).toEqual([
      'iOS',
      'Android',
    ]);

    let restored: typeof spec | undefined;
    const imported = await importReticleContainer(encoded.containerBytes!, {
      sourceStore: store,
      projectStore: {
        async getProjectSpec() {
          return null;
        },
        async putProjectSpec(nextSpec) {
          restored = nextSpec;
        },
      },
    });
    expect(imported.status).toBe('IMPORTED');
    expect(restored).toBeDefined();
    expect(restored!.project.type).toBe('MOBILE_APP');
  });

  it('saves and reloads the Mobile App ProjectSpec through the existing local draft path', () => {
    const draft = createEmptyProjectSpec({ name: 'Pocket Pantry', type: 'MOBILE_APP' });
    const spec = rebuildProjectFromAnswers(draft, mobileAnswers, 'MOBILE_APP', profileQuestions);
    window.localStorage.setItem(LOCAL_SPEC_KEY, stableStringify(spec));
    const reloaded = parseProjectSpec(window.localStorage.getItem(LOCAL_SPEC_KEY) ?? '');

    expect(reloaded.error).toBeNull();
    expect(reloaded.spec?.project.type).toBe('MOBILE_APP');
    expect(reloaded.spec?.profile.answers['mobile.offline']).toBe('yes');
  });

  it('keeps readiness copy human while raw check IDs remain a technical concern', () => {
    const issue = {
      id: 'technology-decisions',
      status: 'BLOCKED' as const,
      label: 'technology-decisions',
      message: 'technology-decisions needs a decision.',
      relatedIds: ['decision-1'],
    };

    expect(humanReadinessTitle(issue)).not.toContain('technology-decisions');
    expect(humanReadinessMessage(issue)).not.toContain('technology-decisions');
  });
});
