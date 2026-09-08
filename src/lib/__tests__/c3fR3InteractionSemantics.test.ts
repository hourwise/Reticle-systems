import { describe, expect, it } from 'vitest';
import { compileProject } from '@compiler';
import {
  getDeferredQuestions,
  getNextQuestion,
  getQuestionAnswerState,
  normalizeQuestionValue,
  rebuildProjectFromAnswers,
} from '@question-engine';
import { createEmptyProjectSpec, parseProjectSpec } from '@project-spec';
import { profileQuestions } from '@profiles';
import { lintProjectSpec } from '@readiness';
import {
  decodeReticleContainer,
  exportReticleContainer,
  importReticleContainer,
} from '@reticle-container';
import { createInMemoryEvidenceSourceStore } from '@/lib/evidenceSourceStore';

const gameAnswers: Record<string, unknown> = {
  'common.project-name': 'Starfall Vale',
  'game.experience': ['puzzles', 'explore'],
  'game.audience': 'Adults',
  'game.genre': ['Adventure', 'Action', 'Action'],
  'game.player-verbs': ['explore', 'solve puzzles'],
  'game.challenge': ['puzzles', 'exploration'],
  'game.outcome': 'clear-goal',
  'game.dimensions': '3D',
  'game.camera': 'third-person',
  'game.controls': ['controller'],
  'game.multiplayer': ['online-multiplayer', 'single-player'],
  'game.progression': 'Levels with a clear ending',
  'game.world': 'levels',
  'game.save': 'yes',
  'game.art-direction': 'Cinematic',
  'game.platforms': ['desktop', 'web'],
  'game.audio': 'effects-and-music',
  'game.performance': 'stable-frame-rate',
  'common.references': 'NOT_YET',
  'common.guidance': 'GUIDANCE_ASSISTED',
};

function buildGame(answers: Record<string, unknown> = gameAnswers) {
  return rebuildProjectFromAnswers(
    createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
    answers,
    'GAME',
    profileQuestions
  );
}

function projectStore() {
  let current: ReturnType<typeof buildGame> | null = null;
  return {
    async getProjectSpec() {
      return current;
    },
    async putProjectSpec(spec: ReturnType<typeof buildGame>) {
      current = spec;
    },
    get current() {
      return current;
    },
  };
}

describe('C3F-R3 interaction semantics', () => {
  it('keeps a deferred required choice unresolved and resumes that exact question', () => {
    const audience = profileQuestions.find((question) => question.id === 'game.audience')!;
    const deferred = buildGame({ ...gameAnswers, 'game.audience': 'UNRESOLVED' });

    expect(getQuestionAnswerState(audience, 'UNRESOLVED')).toBe('DEFERRED');
    expect(deferred.unresolved).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceIds: ['game.audience'],
          status: 'UNRESOLVED',
          authority: 'UNRESOLVED',
          blocking: true,
        }),
      ])
    );
    expect(getDeferredQuestions(profileQuestions, deferred.profile.answers, 'GAME')).toEqual([
      audience,
    ]);
    expect(getNextQuestion(profileQuestions, deferred.profile.answers, 'GAME')).toBeNull();

    const continuingAnswers: Record<string, unknown> = {
      ...gameAnswers,
      'game.audience': 'UNRESOLVED',
    };
    delete continuingAnswers['game.genre'];
    expect(
      getNextQuestion(profileQuestions, buildGame(continuingAnswers).profile.answers, 'GAME')?.id
    ).toBe('game.genre');

    const report = lintProjectSpec(deferred);
    expect(report.checks.find((check) => check.id === 'audience')).toMatchObject({
      status: 'BLOCKED',
    });
    expect(report.checks.find((check) => check.id === 'profile-fields')).toMatchObject({
      status: 'BLOCKED',
      relatedIds: expect.arrayContaining(['game.audience']),
    });
    expect(report.checks.find((check) => check.id === 'unresolved')).toMatchObject({
      status: 'BLOCKED',
    });

    const answered = buildGame({ ...deferred.profile.answers, 'game.audience': 'Adults' });
    expect(answered.unresolved.some((item) => item.sourceIds.includes('game.audience'))).toBe(
      false
    );
    expect(answered.audience.map((item) => item.text)).toEqual(['Adults']);
    expect(lintProjectSpec(answered).checks.find((check) => check.id === 'audience')).toMatchObject(
      {
        status: 'PASS',
      }
    );
  });

  it('uses explicit Game cardinality and preserves multi-value answers deterministically', async () => {
    const definition = (id: string) => profileQuestions.find((question) => question.id === id)!;

    expect(
      [
        'game.experience',
        'game.genre',
        'game.player-verbs',
        'game.challenge',
        'game.multiplayer',
      ].map((id) => [id, definition(id).answerType, definition(id).presentation])
    ).toEqual([
      ['game.experience', 'multiple', 'MULTI_SELECT'],
      ['game.genre', 'multiple', 'MULTI_SELECT'],
      ['game.player-verbs', 'multiple', 'MULTI_SELECT'],
      ['game.challenge', 'multiple', 'MULTI_SELECT'],
      ['game.multiplayer', 'multiple', 'MULTI_SELECT'],
    ]);
    expect(definition('game.outcome').answerType).toBe('single');
    expect(definition('game.camera').answerType).toBe('single');
    expect(definition('game.dimensions').answerType).toBe('single');

    expect(
      normalizeQuestionValue(definition('game.genre'), ['Adventure', 'Action', 'Action'])
    ).toEqual(['Action', 'Adventure']);
    expect(normalizeQuestionValue(definition('game.experience'), ['puzzles', 'explore'])).toEqual([
      'explore',
      'puzzles',
    ]);
    expect(
      normalizeQuestionValue(definition('game.multiplayer'), ['single-player', 'UNRESOLVED'])
    ).toEqual(['UNRESOLVED']);

    const selected = buildGame();
    expect(selected.profile.answers['game.genre']).toEqual(['Action', 'Adventure']);
    expect(selected.profile.answers['game.experience']).toEqual(['explore', 'puzzles']);
    expect(selected.profile.answers['game.multiplayer']).toEqual([
      'single-player',
      'online-multiplayer',
    ]);
    expect(selected.project.summary).toBe(
      'Make a game about: Explore or discover, Solve puzzles or problems'
    );
    expect(
      selected.requirements.find((item) => item.sourceIds.includes('game.multiplayer'))?.text
    ).toBe('The game supports single player, online multiplayer.');
    const selectedCompiled = compileProject(selected);
    expect(selectedCompiled.files['project-spec.json']).toContain('"Adventure"');
    expect(selectedCompiled.files['project-bible.md']).toContain(
      'Make a game about: Explore or discover, Solve puzzles or problems'
    );
    expect(selectedCompiled.files['requirements.md']).toContain(
      'The game supports single player, online multiplayer.'
    );
    expect(selectedCompiled.files['build-plan.md']).toContain(
      'The game supports single player, online multiplayer.'
    );
    expect(selectedCompiled.files['evidence-register.md']).toContain(
      'Evidence extraction is not an authoritative requirement'
    );

    const deferredCompiled = compileProject(
      buildGame({ ...gameAnswers, 'game.audience': 'UNRESOLVED' })
    );
    expect(deferredCompiled.files['unresolved.md']).toContain('Who is this game for?');

    const deselected = buildGame({ ...gameAnswers, 'game.genre': ['Action'] });
    expect(deselected.profile.answers['game.genre']).toEqual(['Action']);
    expect(deselected.profile.answers['game.genre']).not.toContain('Adventure');

    const historical = buildGame({
      ...gameAnswers,
      'game.genre': 'Action',
      'game.experience': 'explore',
    });
    expect(historical.profile.answers['game.genre']).toBe('Action');
    expect(historical.profile.answers['game.experience']).toBe('explore');
    expect(
      parseProjectSpec(compileProject(historical).files['project-spec.json']).error
    ).toBeNull();

    const exported = await exportReticleContainer(selected, createInMemoryEvidenceSourceStore());
    expect(exported.status).toBe('COMPLETE');
    const decoded = await decodeReticleContainer(exported.containerBytes!);
    expect(decoded.status).toBe('VALID');
    expect(decoded.logicalBundle?.projectSpec.profile.answers['game.genre']).toEqual([
      'Action',
      'Adventure',
    ]);

    const restored = projectStore();
    const imported = await importReticleContainer(exported.containerBytes!, {
      sourceStore: createInMemoryEvidenceSourceStore(),
      projectStore: restored,
    });
    expect(imported.status).toBe('IMPORTED');
    expect(restored.current?.profile.answers['game.experience']).toEqual(['explore', 'puzzles']);
    expect(restored.current?.profile.answers['game.genre']).toEqual(['Action', 'Adventure']);
  });
});
