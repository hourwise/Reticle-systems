import { describe, expect, it } from 'vitest';
import { rebuildProjectFromAnswers } from '@question-engine';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  stableHash,
  stableStringify,
} from '@project-spec';
import { getProfileDefinition, profileQuestions } from '@profiles';
import { groupConsumerRequirements } from '@/lib/consumerReview';
import {
  portableProjectExportError,
  portableProjectImportError,
} from '@/lib/phoenixPortableProject';

const cases = {
  WEBSITE: {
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
  },
  GAME: {
    'common.project-name': 'Pocket Quest',
    'common.primary-purpose': 'tool-service',
    'common.references': 'NOT_YET',
    'common.guidance': 'GUIDANCE_ASSISTED',
    'game.genre': 'Action',
    'game.player-verbs': ['explore'],
    'game.audience': 'A broad range of players',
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
  },
  MOBILE_APP: {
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
  },
} as const;

describe('C3F consumer language', () => {
  it('preserves the accepted C3E ProjectSpecs, canonical digests, and journey structures', () => {
    const result: Record<string, string> = {};
    for (const [profile, answers] of Object.entries(cases)) {
      const type = profile as keyof typeof cases;
      const spec = rebuildProjectFromAnswers(
        createEmptyProjectSpec({ name: 'Untitled project', type }),
        answers,
        type,
        profileQuestions
      );
      result[profile] = `${canonicalDigest(spec)}:${stableStringify(spec).length}`;
      const definition = getProfileDefinition(type);
      const questionSemantics = profileQuestions
        .filter((question) => question.profile === 'COMMON' || question.profile === type)
        .map((question) => ({
          id: question.id,
          profile: question.profile,
          category: question.category,
          answerType: question.answerType,
          presentation: question.presentation,
          required: question.required,
          legacy: question.legacy,
          proposalKind: question.proposalKind,
          dependsOn: question.dependsOn,
          appliesWhen: question.appliesWhen,
          appliesWhenAny: question.appliesWhenAny,
          options: question.options?.map((option) => ({
            value: option.value,
            semanticMeaning: option.semanticMeaning,
          })),
          produces: question.produces,
        }));
      result[`${profile}_STRUCTURE`] = stableHash(
        stableStringify({
          questions: questionSemantics,
          sharedQuestionIds: definition.sharedQuestionIds,
          requirementMappings: definition.requirementMappings,
          checkTemplates: definition.checkTemplates.map(({ id, sourceQuestionId, when }) => ({
            id,
            sourceQuestionId,
            when,
          })),
          technologyAreas: definition.technologyAreas,
          readinessQuestionIds: definition.readinessQuestionIds,
        })
      );
    }
    expect(result).toEqual({
      WEBSITE: '5e19953f:17377',
      WEBSITE_STRUCTURE: '103438a7',
      GAME: '53f141ee:15556',
      GAME_STRUCTURE: '2ba04660',
      MOBILE_APP: '47479d95:18430',
      MOBILE_APP_STRUCTURE: '1969501d',
    });
  });

  it('uses domain-shaped questions without changing canonical prompts', () => {
    const consumerQuestion = (id: string) =>
      profileQuestions.find((question) => question.id === id)?.consumerQuestion;

    expect(consumerQuestion('website.visitor-actions')).toBe('What should visitors be able to do?');
    expect(consumerQuestion('website.content-ownership')).toBe(
      "Who will add or update the site's content?"
    );
    expect(consumerQuestion('game.player-verbs')).toBe(
      'What will the player spend most of their time doing?'
    );
    expect(consumerQuestion('game.controls')).toBe('How will the player control the game?');
    expect(consumerQuestion('mobile.offline')).toBe(
      "Should the app work when there's no internet connection?"
    );
    expect(consumerQuestion('mobile.data')).toBe('Should the app keep anything about the user?');
  });

  it('keeps canonical option labels while showing grammatical consumer labels', () => {
    const guidance = profileQuestions.find((question) => question.id === 'common.guidance')!;
    const mobileNotifications = profileQuestions.find(
      (question) => question.id === 'mobile.notifications'
    )!;
    const gameCombat = profileQuestions.find((question) => question.id === 'game.combat')!;

    expect(guidance.options?.[0]).toMatchObject({
      label: 'Keep it simple and recommend things for me',
      humanLabel: 'Recommend a suitable setup',
      value: 'GUIDANCE_ASSISTED',
    });
    expect(mobileNotifications.options?.[0]).toMatchObject({
      label: 'No notifications',
      humanLabel: 'No',
      value: 'no',
    });
    expect(gameCombat.options?.find((option) => option.value === 'UNRESOLVED')).toMatchObject({
      label: "I haven't decided",
      humanLabel: 'Not sure',
    });
  });

  it('uses natural review groups for every profile', () => {
    expect(getProfileDefinition('WEBSITE').reviewGroups).toEqual(
      expect.arrayContaining(["What you're making", 'What visitors can do', 'Accounts and data'])
    );
    expect(getProfileDefinition('GAME').reviewGroups).toEqual(
      expect.arrayContaining(['The game', 'What the player does', 'Challenge and progression'])
    );
    expect(getProfileDefinition('MOBILE_APP').reviewGroups).toEqual(
      expect.arrayContaining(['The app', 'What people can do', 'Offline and device features'])
    );

    const game = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
      cases.GAME,
      'GAME',
      profileQuestions
    );
    expect(
      groupConsumerRequirements(game.requirements, 'GAME').map((group) => group.title)
    ).toEqual(
      expect.arrayContaining(['Controls', 'Challenge and progression', 'Saving and multiplayer'])
    );
  });

  it('keeps targeted internal language out of normal question copy', () => {
    const normalCopy = profileQuestions
      .filter((question) => !question.legacy)
      .flatMap((question) => [
        question.consumerQuestion ?? question.mainQuestion ?? question.prompt,
        question.helpText,
        question.whyThisMatters,
        ...(question.options ?? []).flatMap((option) => [
          option.humanLabel ?? option.label,
          option.shortHelp,
          option.helpText,
        ]),
      ])
      .filter(Boolean)
      .join(' ');
    for (const prohibited of [
      'evidence-classification',
      'must-acceptance-criteria',
      'technology-decisions',
      'requirement candidate',
      'canonical digest',
      'source content hash',
      'constraint mode',
      'ProjectSpec',
      'MOBILE_APP',
      'GAME_ENGINE',
      'FRONTEND_FRAMEWORK',
    ]) {
      expect(normalCopy).not.toContain(prohibited);
    }
  });

  it('turns portable-project failures into an explanation and a next step', () => {
    expect(portableProjectImportError('canonical digest mismatch')).toBe(
      'This project file has changed or is damaged. Choose the original file or save it again.'
    );
    expect(portableProjectImportError('unsupported version')).toContain('Update Reticle');
    expect(portableProjectExportError('INCOMPLETE')).toContain('Add it again');
    expect(portableProjectExportError('STORAGE_ERROR')).toContain('try again');
  });
});
