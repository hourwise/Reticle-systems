import { describe, expect, it } from 'vitest';
import { compileProject } from '@compiler';
import {
  getNextQuestion,
  getRelevantQuestions,
  rebuildProjectFromAnswers,
  questionApplies,
} from '@question-engine';
import { createEmptyProjectSpec, parseProjectSpec, stableStringify } from '@project-spec';
import { getProfileDefinition, profileQuestions } from '@profiles';
import { recommendForProject } from '@technology-rules';
import { lintProjectSpec } from '@readiness';
import {
  decodeReticleContainer,
  exportReticleContainer,
  importReticleContainer,
} from '@reticle-container';
import { createInMemoryEvidenceSourceStore } from '@/lib/evidenceSourceStore';
import { LOCAL_SPEC_KEY } from '@/lib/phoenixStorage';

const websiteAudienceOptions = [
  'Anyone',
  'Customers',
  'Members',
  'My team or organisation',
  'A particular group',
  'UNRESOLVED',
];

const gameAudienceOptions = [
  'A broad range of players',
  'Younger players',
  'Adults',
  'Experienced players',
  'A particular community',
  'Just me or people I know',
  'UNRESOLVED',
  'other',
];

const gameAnswers = {
  'common.project-name': 'Starfall Vale',
  'game.experience': 'combat',
  'game.audience': 'Experienced players',
  'game.genre': 'Adventure',
  'game.player-verbs': ['move / run', 'fight up close', 'explore'],
  'game.challenge': ['combat', 'exploration'],
  'game.combat': 'yes',
  'game.outcome': 'clear-goal',
  'game.dimensions': '3D',
  'game.camera': 'third-person',
  'game.controls': ['controller'],
  'game.multiplayer': 'single-player',
  'game.progression': 'Levels with a clear ending',
  'game.world': 'levels',
  'game.save': 'yes',
  'game.art-direction': 'Cinematic',
  'game.platforms': ['desktop', 'web'],
  'game.audio': 'effects-and-music',
  'game.performance': 'stable-frame-rate',
  'common.references': 'NOT_YET',
  'common.guidance': 'GUIDANCE_ASSISTED',
} as const;

function buildGame(answers: Record<string, unknown> = gameAnswers) {
  return rebuildProjectFromAnswers(
    createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
    answers,
    'GAME',
    profileQuestions
  );
}

describe('C3F-R2 Game audience', () => {
  it('asks the Game audience question after the accepted early experience divergence', () => {
    const next = getNextQuestion(
      profileQuestions,
      { 'common.project-name': 'A game', 'game.experience': 'explore' },
      'GAME'
    );

    expect(next?.id).toBe('game.audience');
    expect(next?.consumerQuestion).toBe('Who do you expect to play this game?');
    expect(next?.options?.map((option) => option.value)).toEqual(gameAudienceOptions);
    expect(next?.options?.map((option) => option.label)).not.toEqual(
      expect.arrayContaining(['Customers', 'Members', 'My team or organisation'])
    );
  });

  it('keeps Website and Mobile on the existing shared audience vocabulary', () => {
    const commonAudience = profileQuestions.find((question) => question.id === 'common.audience')!;

    expect(commonAudience.visibleForProfiles).toEqual(['WEBSITE', 'MOBILE_APP']);
    expect(commonAudience.options?.map((option) => option.value)).toEqual(websiteAudienceOptions);
    expect(questionApplies(commonAudience, {}, 'WEBSITE')).toBe(true);
    expect(questionApplies(commonAudience, {}, 'MOBILE_APP')).toBe(true);
    expect(questionApplies(commonAudience, {}, 'GAME')).toBe(false);
    expect(getProfileDefinition('GAME').sharedQuestionIds).not.toContain('common.audience');
  });

  it('persists a bounded Game audience without inferring unrelated decisions', () => {
    const experienced = buildGame();
    const younger = buildGame({ ...gameAnswers, 'game.audience': 'Younger players' });

    expect(experienced.profile.answers['game.audience']).toBe('Experienced players');
    expect(experienced.profile.answers['common.audience']).toBeUndefined();
    expect(experienced.audience.map((item) => item.text)).toEqual(['Experienced players']);
    expect(experienced.requirements.some((item) => item.sourceIds.includes('game.audience'))).toBe(
      false
    );
    expect(
      experienced.requirements.some((item) => /\b(?:game|player|players)\b/i.test(item.text))
    ).toBe(true);
    expect(
      experienced.requirements.every(
        (item) => !/\b(?:website|visitor|customer|member|product)\b/i.test(item.text)
      )
    ).toBe(true);
    expect(recommendForProject(experienced)).toEqual(recommendForProject(younger));
    expect(
      lintProjectSpec(experienced).checks.find((check) => check.id === 'audience')
    ).toMatchObject({
      status: 'PASS',
    });

    const compiled = compileProject(experienced);
    expect(compiled.files['project-bible.md']).toContain('## Audience\n\n- Experienced players');
    expect(compiled.files['project-bible.md']).not.toContain('Customers');
  });

  it('preserves legacy Game common.audience without silently reinterpreting it', () => {
    const legacyAnswers = {
      'common.project-name': 'Legacy game',
      'common.project-summary': 'A game from an older saved draft.',
      'common.audience': 'Customers',
      'game.experience': 'explore',
    };
    const legacy = buildGame(legacyAnswers);

    expect(legacy.profile.answers['common.audience']).toBe('Customers');
    expect(legacy.profile.answers['game.audience']).toBeUndefined();
    expect(legacy.audience).toEqual([]);
    expect(getNextQuestion(profileQuestions, legacy.profile.answers, 'GAME')?.id).toBe(
      'game.audience'
    );
    expect(parseProjectSpec(stableStringify(legacy)).error).toBeNull();
  });

  it('keeps the normal Game journey free of Website/business presentation leakage', () => {
    const copy = getRelevantQuestions(profileQuestions, {}, 'GAME')
      .flatMap((question) => [
        question.consumerQuestion ?? question.mainQuestion ?? question.prompt,
        question.helpText,
        ...(question.options ?? []).map((option) => option.humanLabel ?? option.label),
      ])
      .filter(Boolean)
      .join(' ');

    expect(copy).not.toContain('Customers');
    expect(copy).not.toContain('Members');
    expect(copy).not.toContain('My team or organisation');
    expect(copy).not.toContain('Promote a person, business or project');
    expect(copy).not.toContain('Sell or offer something');
    expect(copy).toContain('Who do you expect to play this game?');
  });

  it('saves and reloads the Game audience through local ProjectSpec persistence', () => {
    const game = buildGame();
    window.localStorage.setItem(LOCAL_SPEC_KEY, stableStringify(game));

    const restored = parseProjectSpec(window.localStorage.getItem(LOCAL_SPEC_KEY) ?? '');
    expect(restored.error).toBeNull();
    expect(restored.spec?.profile.answers['game.audience']).toBe('Experienced players');
    expect(restored.spec?.audience.map((item) => item.text)).toEqual(['Experienced players']);
  });

  it('round-trips the Game audience through the existing .reticle container', async () => {
    const game = buildGame();
    const sourceStore = createInMemoryEvidenceSourceStore();
    const exported = await exportReticleContainer(game, sourceStore);
    expect(exported.status).toBe('COMPLETE');

    const decoded = await decodeReticleContainer(exported.containerBytes!);
    expect(decoded.status).toBe('VALID');
    expect(decoded.logicalBundle?.projectSpec.profile.answers['game.audience']).toBe(
      'Experienced players'
    );

    let restored: typeof game | undefined;
    const imported = await importReticleContainer(exported.containerBytes!, {
      sourceStore: createInMemoryEvidenceSourceStore(),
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
    expect(restored?.profile.answers['game.audience']).toBe('Experienced players');
    expect(restored?.audience.map((item) => item.text)).toEqual(['Experienced players']);
  });
});
