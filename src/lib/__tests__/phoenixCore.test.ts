import { describe, expect, it } from 'vitest';
import {
  canonicalDigest,
  createAcceptanceCriterion,
  createEmptyProjectSpec,
  createRequirement,
  createStatement,
  isProjectSpec,
  normalizeProjectSpec,
  parseProjectSpec,
  stableStringify,
  type ProjectSpec,
} from '@project-spec';
import {
  phoenixAcceptanceFixtures,
  phoenixGuidedAcceptanceFixtures,
} from '../../../packages/project-spec/fixtures/characterisation';
import { compileProject } from '@compiler';
import { profileQuestions } from '@profiles';
import {
  applyQuestionAnswer,
  getNextQuestion,
  normalizeQuestionAnswers,
  rebuildProjectFromAnswers,
  switchProjectProfile,
  validateAnswer,
  type QuestionDefinition,
} from '@question-engine';
import {
  acceptTechnologyAlternative,
  acceptTechnologyDecision,
  recommendTechnology,
  recommendForProject,
  rejectTechnologyDecision,
} from '@technology-rules';
import { detectConflicts, lintProjectSpec } from '@readiness';
import {
  classifyEvidence,
  createEvidence,
  createColourEvidence,
  hashBytes,
  removeEvidenceFromSpec,
  parseColourValues,
  upsertEvidence,
} from '@evidence';
import {
  confirmAcceptanceCriterion,
  confirmRequirement,
  confirmRequirementStatement,
  reviseRequirement,
} from '@requirements';
import { exportSpecKit } from '../../../packages/exporters/spec-kit/src';

function readyWebsiteSpec() {
  const spec = createEmptyProjectSpec({
    name: 'Atlas',
    type: 'WEBSITE',
    summary: 'A small project planning tool.',
  });
  const requirement = createRequirement({
    text: 'Users can create a project.',
    category: 'FUNCTIONAL',
    priority: 'MUST',
    lifecycle: 'CONFIRMED',
    acceptanceCriteria: ['A user can create and reopen a project.'],
  });
  const withContent: ProjectSpec = {
    ...spec,
    goals: [createStatement('Help users define a project.', 'goal')],
    audience: [createStatement('Independent builders.', 'audience')],
    structure: { pages: [], targetPlatforms: ['web'] },
    profile: {
      id: 'WEBSITE',
      answers: {
        'website.pages': 'Define',
        'website.visitor-actions': ['browse-content'],
        'website.content-ownership': 'admins',
        'website.auth': 'no',
        'website.data': 'none',
        'website.payments': 'no',
        'website.responsive': ['desktop'],
        'website.accessibility': 'WCAG 2.2 AA',
        'website.seo': false,
        'website.hosting': 'local',
        'website.frontend': 'DONT_MIND',
      },
    },
    requirements: [requirement],
    acceptanceCriteria: requirement.acceptanceCriteria,
  };
  return {
    ...withContent,
    technologyDecisions: recommendForProject(withContent).map(acceptTechnologyDecision),
  };
}

describe('ProjectSpec primitives', () => {
  it('creates stable IDs and canonical output for equivalent normalized input', () => {
    const first = createEmptyProjectSpec({ name: '  Atlas  ', type: 'WEBSITE' });
    const second = createEmptyProjectSpec({ name: 'Atlas', type: 'WEBSITE' });
    expect(first.project.id).toBe(second.project.id);
    expect(stableStringify(first)).toBe(stableStringify(second));
  });

  it('keeps entity identity stable while making wording revisions explicit', () => {
    const original = createRequirement({
      text: 'The project must support accounts.',
      category: 'SECURITY',
      priority: 'MUST',
    });
    const revised = reviseRequirement(original, {
      text: 'The project must support passkeys.',
    });
    expect(revised.id).toBe(original.id);
    expect(revised.entityId).toBe(original.entityId);
    expect(revised.contentDigest).not.toBe(original.contentDigest);
    expect(revised.previousContentDigest).toBe(original.contentDigest);
    expect(revised.revision).toBe(2);
    expect(revised.lifecycle).toBe('CAPTURED');
  });

  it('invalidates confirmation and criteria when a requirement is revised', () => {
    const original = confirmRequirement(
      createRequirement({
        text: 'The project must support accounts.',
        category: 'SECURITY',
        priority: 'MUST',
      }),
      'A user can sign in.'
    );
    const revised = reviseRequirement(original, {
      text: 'The project must support passkeys.',
    });
    expect(revised.entityId).toBe(original.entityId);
    expect(revised.contentDigest).not.toBe(original.contentDigest);
    expect(revised.previousContentDigest).toBe(original.contentDigest);
    expect(revised.revision).toBe(original.revision + 1);
    expect(revised.lifecycle).toBe('CAPTURED');
    expect(revised.acceptanceCriteria).toEqual([]);
    expect(
      lintProjectSpec({ ...readyWebsiteSpec(), requirements: [revised] }).blockingIssues
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'must-requirements-confirmed', relatedIds: [revised.id] }),
        expect.objectContaining({ id: 'must-acceptance-criteria', relatedIds: [revised.id] }),
      ])
    );
  });

  it('keeps requirement confirmation separate from acceptance-criterion confirmation', () => {
    const requirement = createRequirement({
      text: 'The project must expose a clear success state.',
      category: 'FUNCTIONAL',
      priority: 'MUST',
    });
    const statementConfirmed = confirmRequirementStatement(requirement);
    expect(statementConfirmed.lifecycle).toBe('CONFIRMED');
    expect(statementConfirmed.acceptanceCriteria).toEqual([]);
    expect(
      lintProjectSpec({ ...readyWebsiteSpec(), requirements: [statementConfirmed] }).blockingIssues
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'must-acceptance-criteria' })])
    );
    const criterionConfirmed = confirmAcceptanceCriterion(
      statementConfirmed,
      'A user sees the success state after completing the flow.'
    );
    expect(criterionConfirmed.lifecycle).toBe('CONFIRMED');
    expect(criterionConfirmed.acceptanceCriteria[0].status).toBe('CONFIRMED');
    expect(confirmRequirement(requirement, 'A user sees the success state.').lifecycle).toBe(
      'CONFIRMED'
    );
  });

  it('parses only compatible persisted drafts and reports malformed input clearly', () => {
    const spec = readyWebsiteSpec();
    expect(parseProjectSpec(stableStringify(spec))).toMatchObject({
      spec: JSON.parse(stableStringify(normalizeProjectSpec(spec))),
      error: null,
    });
    expect(parseProjectSpec('{not json}').error).toBe('Saved draft contains invalid JSON.');
    expect(parseProjectSpec(stableStringify({ ...spec, schemaVersion: '0.1.0' })).error).toBe(
      'Saved draft is not a compatible ProjectSpec.'
    );
    expect(
      parseProjectSpec(stableStringify({ ...spec, profile: { ...spec.profile, id: 'GAME' } })).error
    ).toBe('Saved draft is not a compatible ProjectSpec.');
    expect(
      parseProjectSpec(stableStringify({ ...spec, requirements: { invalid: true } })).error
    ).toBe('Saved draft is not a compatible ProjectSpec.');
  });

  it('provides a canonical digest that changes only with semantic content', () => {
    const first = readyWebsiteSpec();
    const second = JSON.parse(stableStringify(first));
    expect(canonicalDigest(first)).toBe(canonicalDigest(second));
    expect(
      canonicalDigest({ ...first, project: { ...first.project, summary: 'Changed.' } })
    ).not.toBe(canonicalDigest(first));
  });
});

describe('question engine', () => {
  const questions: QuestionDefinition[] = [
    {
      id: 'first',
      profile: 'WEBSITE',
      category: 'PROJECT',
      prompt: 'First',
      answerType: 'text',
      required: true,
      produces: [],
    },
    {
      id: 'second',
      profile: 'WEBSITE',
      category: 'PROJECT',
      prompt: 'Second',
      answerType: 'text',
      required: true,
      dependsOn: ['first'],
      produces: [],
    },
  ];

  it('does not ask a dependent question before its prerequisite', () => {
    expect(getNextQuestion(questions, {}, 'WEBSITE')?.id).toBe('first');
    expect(getNextQuestion(questions, { first: 'done' }, 'WEBSITE')?.id).toBe('second');
    expect(getNextQuestion(questions, {}, 'WEBSITE')?.id).toBe(
      getNextQuestion(questions, {}, 'WEBSITE')?.id
    );
  });

  it('keeps Website and Game question definitions isolated', () => {
    expect(getNextQuestion(profileQuestions, {}, 'WEBSITE')?.profile).not.toBe('GAME');
    expect(getNextQuestion(profileQuestions, {}, 'GAME')?.profile).not.toBe('WEBSITE');
  });

  it('prunes answers that become irrelevant when an earlier answer changes', () => {
    const conditionalQuestions: QuestionDefinition[] = [
      {
        id: 'mode',
        profile: 'WEBSITE',
        category: 'PROJECT',
        prompt: 'Mode',
        answerType: 'single',
        required: true,
        produces: [],
      },
      {
        id: 'cloud-detail',
        profile: 'WEBSITE',
        category: 'TECHNICAL',
        prompt: 'Cloud detail',
        answerType: 'text',
        required: true,
        appliesWhen: [{ questionId: 'mode', equals: 'cloud' }],
        produces: [],
      },
    ];
    expect(
      normalizeQuestionAnswers(
        conditionalQuestions,
        { mode: 'local', 'cloud-detail': 'stale answer' },
        'WEBSITE'
      )
    ).toEqual({ mode: 'local' });

    const spec = createEmptyProjectSpec({ name: 'Answers', type: 'WEBSITE' });
    const invalid = validateAnswer(conditionalQuestions[0], '');
    expect(invalid.valid).toBe(false);
    const applied = applyQuestionAnswer(
      spec,
      conditionalQuestions[0],
      'local',
      conditionalQuestions
    );
    expect(applied.profile.answers['cloud-detail']).toBeUndefined();
  });

  it('rebuilds answer-derived state without stale requirements or lost confirmations', () => {
    const fixture = phoenixAcceptanceFixtures.find((item) => item.type === 'WEBSITE')!;
    const base = createEmptyProjectSpec({ name: 'Draft', type: 'WEBSITE' });
    const built = rebuildProjectFromAnswers(base, fixture.answers, 'WEBSITE', profileQuestions);
    const dataRequirement = built.requirements.find((item) =>
      /persistent project records/.test(item.text)
    );
    expect(built.profile.answers['website.auth']).toBe('yes');
    expect(built.requirements.some((item) => /create an account/.test(item.text))).toBe(true);
    expect(dataRequirement).toBeDefined();

    const confirmed = confirmRequirement(
      built.requirements.find((item) => /create an account/.test(item.text))!,
      'A user can sign in and sign out.'
    );
    const confirmedData = confirmRequirement(dataRequirement!, 'Records are saved and reopened.');
    const changed = rebuildProjectFromAnswers(
      {
        ...built,
        requirements: built.requirements.map((item) => {
          if (item.id === confirmed.id) return confirmed;
          if (item.id === confirmedData.id) return confirmedData;
          return item;
        }),
      },
      { ...fixture.answers, 'website.auth': 'no' },
      'WEBSITE',
      profileQuestions
    );
    expect(changed.profile.answers['website.auth']).toBe('no');
    expect(changed.requirements.some((item) => /create an account/.test(item.text))).toBe(false);
    expect(changed.requirements.find((item) => item.id === dataRequirement!.id)).toMatchObject({
      id: dataRequirement!.id,
      lifecycle: 'CONFIRMED',
      acceptanceCriteria: [expect.objectContaining({ status: 'CONFIRMED' })],
    });
    expect(changed.technologyDecisions).toEqual([]);
    expect(changed.conflicts).toEqual([]);
    expect(changed.unresolved).toEqual([]);
  });

  it('switches profiles in both directions without leaking profile state', () => {
    const website = phoenixAcceptanceFixtures.find((item) => item.type === 'WEBSITE')!;
    const game = phoenixAcceptanceFixtures.find((item) => item.type === 'GAME')!;
    const websiteSpec = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Website', type: 'WEBSITE' }),
      website.answers,
      'WEBSITE',
      profileQuestions
    );
    const gameSpec = switchProjectProfile(websiteSpec, 'GAME', profileQuestions);
    expect(gameSpec.project.type).toBe('GAME');
    expect(gameSpec.profile.id).toBe('GAME');
    expect(gameSpec.profile.answers['website.pages']).toBeUndefined();
    expect(gameSpec.requirements.some((item) => /account|persistent project/.test(item.text))).toBe(
      false
    );
    expect(gameSpec.profile.answers['common.project-name']).toBe(
      website.answers['common.project-name']
    );

    const gameWithAnswers = rebuildProjectFromAnswers(
      gameSpec,
      game.answers,
      'GAME',
      profileQuestions
    );
    const websiteAgain = switchProjectProfile(gameWithAnswers, 'WEBSITE', profileQuestions);
    expect(websiteAgain.project.type).toBe('WEBSITE');
    expect(websiteAgain.profile.answers['game.genre']).toBeUndefined();
    expect(websiteAgain.profile.answers['website.pages']).toBeUndefined();
    expect(websiteAgain.technologyDecisions).toEqual([]);
  });

  it('keeps local persistence round trips digest-stable and resumes at the same question', () => {
    const fixture = phoenixAcceptanceFixtures.find((item) => item.type === 'WEBSITE')!;
    const partial = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Partial', type: 'WEBSITE' }),
      {
        'common.project-name': fixture.answers['common.project-name'],
        'common.project-summary': fixture.answers['common.project-summary'],
      },
      'WEBSITE',
      profileQuestions
    );
    const evidence = classifyEvidence(
      createEvidence({ type: 'IMAGE', source: 'screen.png', hash: 'persisted-hash' }),
      'REFERENCE',
      ['LAYOUT']
    );
    const withState: ProjectSpec = {
      ...partial,
      evidence: [evidence],
      visual: { ...partial.visual, referenceEvidenceIds: [evidence.id] },
      constraints: [
        {
          id: 'offline-constraint',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          kind: 'OFFLINE',
          mode: 'MUST',
          value: 'local-first draft persistence',
        },
      ],
    };
    const restored = parseProjectSpec(stableStringify(withState)).spec!;
    expect(canonicalDigest(restored)).toBe(canonicalDigest(withState));
    expect(
      getNextQuestion(profileQuestions, restored.profile.answers, restored.project.type)?.id
    ).toBe(
      getNextQuestion(profileQuestions, withState.profile.answers, withState.project.type)?.id
    );
    expect(restored.evidence[0].classifications[0].classification).toBe('REFERENCE');
  });

  it('uses the stable Website and Game fixtures as explicit ready-after-decisions journeys', () => {
    for (const fixture of phoenixAcceptanceFixtures) {
      const draft = rebuildProjectFromAnswers(
        createEmptyProjectSpec({ name: 'Fixture', type: fixture.type }),
        fixture.answers,
        fixture.type,
        profileQuestions
      );
      expect(getNextQuestion(profileQuestions, draft.profile.answers, fixture.type)).toBeNull();
      expect(lintProjectSpec(draft).status).not.toBe('READY_TO_BUILD');

      const requirements = draft.requirements.map((requirement) =>
        confirmRequirement(requirement, `The fixture demonstrates: ${requirement.text}`)
      );
      const ready = {
        ...draft,
        requirements,
        acceptanceCriteria: requirements.flatMap((requirement) => requirement.acceptanceCriteria),
        technologyDecisions: recommendForProject(draft).map(acceptTechnologyDecision),
      };
      expect(lintProjectSpec(ready).status).toBe('READY_TO_BUILD');
    }
  });

  it('keeps uncertainty out of requirements and records it as unresolved work', () => {
    for (const fixture of phoenixGuidedAcceptanceFixtures) {
      const draft = rebuildProjectFromAnswers(
        createEmptyProjectSpec({ name: 'Guided fixture', type: fixture.type }),
        fixture.answers,
        fixture.type,
        profileQuestions
      );
      const unresolvedSourceIds = draft.unresolved.flatMap((item) => item.sourceIds);
      expect(unresolvedSourceIds.length).toBeGreaterThan(0);
      expect(
        draft.requirements.some((requirement) =>
          /\b(?:unsure|unknown|not sure|i haven't decided|tbd)\b/i.test(requirement.text)
        )
      ).toBe(false);
      expect(lintProjectSpec(draft).status).not.toBe('READY_TO_BUILD');
    }
  });

  it('distinguishes deterministic delegation from an unresolved choice', () => {
    const fixture = phoenixGuidedAcceptanceFixtures.find((item) => item.type === 'GAME')!;
    const draft = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Delegation', type: 'GAME' }),
      fixture.answers,
      'GAME',
      profileQuestions
    );
    expect(draft.decisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceIds: ['game.engine'],
          selected: 'DONT_MIND',
          resolution: expect.stringContaining('deterministic ruleset'),
        }),
      ])
    );
    expect(draft.decisions).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ sourceIds: ['game.camera'] })])
    );
    expect(draft.unresolved).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ relatedIds: ['game.camera'], authority: 'UNRESOLVED' }),
      ])
    );
    expect(draft.requirements.some((item) => /camera perspective/i.test(item.text))).toBe(false);
  });

  it('attaches rule-suggested criteria with explicit provenance', () => {
    const fixture = phoenixGuidedAcceptanceFixtures.find((item) => item.type === 'WEBSITE')!;
    const draft = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Suggested', type: 'WEBSITE' }),
      fixture.answers,
      'WEBSITE',
      profileQuestions
    );
    const visitorRequirement = draft.requirements.find((item) => /browse content/i.test(item.text));
    expect(visitorRequirement?.acceptanceCriteria[0]).toMatchObject({
      status: 'UNRESOLVED',
      authority: 'DERIVED',
      notes: 'RULE_SUGGESTED',
      sourceIds: [visitorRequirement?.id],
    });
  });
});

describe('reference tray colour semantics', () => {
  it('normalizes supported colour formats to canonical HEX evidence', () => {
    expect(parseColourValues('#abc, rgb(255, 0, 16) hsl(120, 100%, 50%)')).toEqual([
      '#AABBCC',
      '#FF0010',
      '#00FF00',
    ]);
    expect(createColourEvidence(['#abc', '#ABC']).palette).toEqual(['#AABBCC']);
  });
});

describe('technology rules', () => {
  it('filters forbidden alternatives and explains the selected technology', () => {
    const result = recommendTechnology({
      projectType: 'GAME',
      area: 'GAME_ENGINE',
      requirements: [],
      preferences: [
        {
          id: 'pref',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'GAME_ENGINE',
          subject: 'Godot',
          state: 'REQUIRED',
        },
      ],
      targetPlatforms: ['web'],
      profileAnswers: { 'game.dimensions': '2D' },
    });
    expect(result.decision.selected).toBe('Godot');
    expect(result.decision.excludedAlternatives).toContain('Unity');
    expect(result.decision.reasons.length).toBeGreaterThan(0);
  });

  it('handles website hard preferences without recommending an incompatible stack', () => {
    const result = recommendTechnology({
      projectType: 'WEBSITE',
      area: 'FRONTEND_FRAMEWORK',
      requirements: [],
      preferences: [
        {
          id: 'react',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'FRONTEND_FRAMEWORK',
          subject: 'React',
          state: 'REQUIRED',
        },
        {
          id: 'typescript',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'LANGUAGE',
          subject: 'TypeScript',
          state: 'PREFERRED',
        },
      ],
      targetPlatforms: ['web'],
    });
    expect(['Vite + React', 'Next.js']).toContain(result.decision.selected);
    expect(result.decision.excludedAlternatives).toContain('SvelteKit');
  });

  it('does not silently choose a stack when the required language is unavailable', () => {
    const result = recommendTechnology({
      projectType: 'WEBSITE',
      area: 'FRONTEND_FRAMEWORK',
      requirements: [],
      preferences: [
        {
          id: 'python',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'LANGUAGE',
          subject: 'Python',
          state: 'REQUIRED',
        },
        {
          id: 'react-forbidden',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'FRONTEND_FRAMEWORK',
          subject: 'React',
          state: 'FORBIDDEN',
        },
      ],
      targetPlatforms: ['web'],
    });
    expect(result.decision.selected).toBeNull();
    expect(result.decision.status).toBe('UNRESOLVED');
  });

  it('covers game dimension, licence, and engine preference scenarios', () => {
    const common = {
      projectType: 'GAME' as const,
      area: 'GAME_ENGINE' as const,
      requirements: [],
      targetPlatforms: ['desktop'],
      profileAnswers: { 'game.dimensions': '2D' },
    };
    const openSource = recommendTechnology({
      ...common,
      preferences: [
        {
          id: 'dimension',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'GAME_ENGINE',
          subject: 'Game engine',
          state: 'DONT_MIND',
        },
        {
          id: 'licence',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'LICENSE',
          subject: 'open-source',
          state: 'PREFERRED',
        },
      ],
    });
    expect(openSource.decision.selected).toBe('Godot');
    expect(openSource.decision.reasons).toContain('open-source licence is preferred');

    const unity = recommendTechnology({
      ...common,
      preferences: [
        {
          id: 'unity',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          area: 'GAME_ENGINE',
          subject: 'Unity',
          state: 'REQUIRED',
        },
      ],
    });
    expect(unity.decision.selected).toBe('Unity');
  });

  it('preserves accepted and rejected technology decisions across regeneration', () => {
    const spec = readyWebsiteSpec();
    const accepted = spec.technologyDecisions[0];
    expect(recommendForProject(spec)[0]).toEqual(accepted);
    const rejected = rejectTechnologyDecision(accepted);
    expect(recommendForProject({ ...spec, technologyDecisions: [rejected] })[0]).toEqual(rejected);
    const alternative = accepted.alternatives[0];
    expect(acceptTechnologyAlternative(rejected, alternative.name)).toMatchObject({
      selected: alternative.name,
      status: 'USER_CONFIRMED',
      userDecision: { type: 'ACCEPT_ALTERNATIVE', selected: alternative.name },
    });
  });

  it('does not promote extracted, derived, or recommended data without explicit action', () => {
    const extracted = createRequirement({
      text: 'The project must support accounts.',
      category: 'SECURITY',
      authority: 'EXTRACTED',
    });
    expect(extracted.authority).toBe('EXTRACTED');
    expect(extracted.status).not.toBe('USER_CONFIRMED');

    const recommendation = recommendTechnology({
      projectType: 'WEBSITE',
      area: 'FRONTEND_FRAMEWORK',
      requirements: [],
      preferences: [],
      targetPlatforms: ['web'],
    }).decision;
    expect(recommendation.authority).toBe('RECOMMENDED');
    expect(recommendation.status).toBe('RECOMMENDED_NOT_ACCEPTED');
    expect(acceptTechnologyDecision(recommendation).authority).toBe('USER_CONFIRMED');

    const conflict = detectConflicts({
      ...readyWebsiteSpec(),
      constraints: [
        {
          id: 'offline',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          kind: 'OFFLINE',
          mode: 'MUST',
          value: 'offline',
        },
        {
          id: 'remote',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          kind: 'REMOTE_API',
          mode: 'MUST',
          value: 'continuous API',
        },
      ],
    })[0];
    expect(conflict.authority).toBe('DERIVED');
    expect(conflict.status).not.toBe('USER_CONFIRMED');
  });
});

describe('readiness and compiler', () => {
  it('blocks contradictory constraints', () => {
    const spec = readyWebsiteSpec();
    const withConflict = {
      ...spec,
      constraints: [
        {
          id: 'offline',
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [],
          kind: 'OFFLINE' as const,
          mode: 'MUST' as const,
          value: 'offline',
        },
        {
          id: 'remote',
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [],
          kind: 'REMOTE_API' as const,
          mode: 'MUST' as const,
          value: 'continuous API',
        },
      ],
    };
    expect(
      detectConflicts(withConflict).some((conflict) => conflict.kind === 'OFFLINE_REMOTE_API')
    ).toBe(true);
    expect(lintProjectSpec(withConflict).status).toBe('CONFLICTING');
  });

  it('blocks direct opposing MUST requirements and clears stale conflict output', () => {
    const spec = readyWebsiteSpec();
    const positive = createRequirement({
      text: 'The project must support accounts.',
      category: 'SECURITY',
      priority: 'MUST',
      lifecycle: 'CONFIRMED',
      acceptanceCriteria: ['Accounts work.'],
    });
    const negative = createRequirement({
      text: 'The project must not support accounts.',
      category: 'SECURITY',
      priority: 'MUST',
      lifecycle: 'CONFIRMED',
      acceptanceCriteria: ['Accounts are not present.'],
    });
    const withConflict = { ...spec, requirements: [positive, negative] };
    expect(
      detectConflicts(withConflict).some((item) => item.kind === 'REQUIREMENT_CONTRADICTION')
    ).toBe(true);
    expect(lintProjectSpec(withConflict).status).toBe('CONFLICTING');

    const stale = {
      ...spec,
      conflicts: [
        {
          id: 'stale',
          status: 'CONFLICTING' as const,
          authority: 'DERIVED' as const,
          sourceIds: ['removed'],
          kind: 'OLD_CONFLICT',
          message: 'No longer true',
          relatedIds: ['removed'],
          blocking: true,
        },
      ],
    };
    expect(detectConflicts(stale)).toEqual([]);
  });

  it('detects account/cloud and mobile/framework contradictions and clears resolved causes', () => {
    const spec = readyWebsiteSpec();
    const accountCloud = {
      ...spec,
      constraints: [
        {
          id: 'no-accounts',
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [],
          kind: 'ACCOUNTS' as const,
          mode: 'MUST_NOT' as const,
          value: 'accounts',
        },
        {
          id: 'private-cloud',
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [],
          kind: 'PRIVATE_CLOUD_DATA' as const,
          mode: 'MUST' as const,
          value: 'per-user data',
        },
      ],
    };
    expect(detectConflicts(accountCloud).some((item) => item.kind === 'ACCOUNT_CLOUD_DATA')).toBe(
      true
    );

    const mobile = {
      ...spec,
      constraints: [
        {
          id: 'ios',
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [],
          kind: 'PLATFORM' as const,
          mode: 'MUST' as const,
          value: 'iOS',
        },
      ],
      implementationPreferences: [
        {
          id: 'native-forbidden',
          status: 'CAPTURED' as const,
          authority: 'USER_STATED' as const,
          sourceIds: [],
          area: 'MOBILE_FRAMEWORK' as const,
          subject: 'Native mobile framework',
          state: 'FORBIDDEN' as const,
        },
      ],
    };
    expect(detectConflicts(mobile).some((item) => item.kind === 'NATIVE_MOBILE_FORBIDDEN')).toBe(
      true
    );
    expect(detectConflicts({ ...mobile, constraints: [] })).toEqual([]);
  });

  it('reports incomplete specs and missing profile fields separately from decision gaps', () => {
    expect(lintProjectSpec(createEmptyProjectSpec({ name: 'Empty', type: 'WEBSITE' })).status).toBe(
      'INCOMPLETE'
    );
    const missingProfile = {
      ...readyWebsiteSpec(),
      profile: { id: 'WEBSITE' as const, answers: {} },
    };
    expect(
      lintProjectSpec(missingProfile).checks.find((item) => item.id === 'profile-fields')
    ).toMatchObject({
      status: 'BLOCKED',
    });
    expect(lintProjectSpec(missingProfile).status).toBe('NEEDS_DECISIONS');

    const game = createEmptyProjectSpec({
      name: 'Game',
      type: 'GAME',
      summary: 'A small offline game.',
    });
    const gameRequirement = createRequirement({
      text: 'The game must run offline.',
      category: 'TECHNICAL',
      priority: 'MUST',
      lifecycle: 'CONFIRMED',
      acceptanceCriteria: ['The game starts without network access.'],
    });
    const completeGame: ProjectSpec = {
      ...game,
      goals: [createStatement('Give players a compact challenge.', 'goal')],
      audience: [createStatement('Indie game players.', 'audience')],
      requirements: [gameRequirement],
      acceptanceCriteria: gameRequirement.acceptanceCriteria,
      structure: { pages: [], targetPlatforms: ['desktop'] },
      profile: {
        id: 'GAME',
        answers: {
          'game.genre': 'puzzle',
          'game.dimensions': '2D',
          'game.camera': 'top-down',
          'game.controls': ['keyboard-mouse'],
          'game.player-verbs': 'solve',
          'game.multiplayer': 'single-player',
          'game.progression': 'levels',
          'game.art-direction': 'minimal',
          'game.engine': 'Godot',
        },
      },
    };
    const completeGameWithTechnology = {
      ...completeGame,
      technologyDecisions: recommendForProject(completeGame).map(acceptTechnologyDecision),
    };
    expect(lintProjectSpec(completeGameWithTechnology).status).toBe('READY_TO_BUILD');

    const missingCriteriaRequirement = createRequirement({
      text: 'The project must have a clear success state.',
      category: 'FUNCTIONAL',
      priority: 'MUST',
      lifecycle: 'CONFIRMED',
    });
    const missingCriteria = {
      ...readyWebsiteSpec(),
      requirements: [missingCriteriaRequirement],
      acceptanceCriteria: [],
    };
    expect(lintProjectSpec(missingCriteria).status).toBe('NEEDS_DECISIONS');
    expect(
      lintProjectSpec(missingCriteria).blockingIssues.find(
        (item) => item.id === 'must-acceptance-criteria'
      )?.relatedIds
    ).toContain(missingCriteriaRequirement.id);

    const recommendationPending = readyWebsiteSpec();
    const needsTechnologyDecision: ProjectSpec = {
      ...recommendationPending,
      technologyDecisions: recommendForProject({
        ...recommendationPending,
        technologyDecisions: [],
      }),
    };
    expect(lintProjectSpec(needsTechnologyDecision).status).toBe('NEEDS_DECISIONS');
  });

  it('compiles the same semantic input to byte-stable outputs', () => {
    const spec = readyWebsiteSpec();
    const first = compileProject(spec);
    const second = compileProject(spec);
    expect(first.files).toEqual(second.files);
    expect(Object.keys(first.files)).toEqual([
      'project-spec.json',
      'project-bible.md',
      'build-plan.md',
      'agents.md',
      'requirements.md',
      'technology-decisions.md',
      'unresolved.md',
      'evidence-register.md',
    ]);
    expect(first.files['project-bible.md']).toContain('ProjectSpec:');
    expect(Object.keys(exportSpecKit(spec).files)).toEqual([
      'constitution.md',
      'spec.md',
      'requirements.md',
      'technology.md',
      'project-spec.json',
    ]);
    expect(exportSpecKit(spec).files).toEqual(
      exportSpecKit(JSON.parse(stableStringify(spec))).files
    );

    const unusual = {
      ...spec,
      technologyDecisions: [
        {
          ...spec.technologyDecisions[0],
          selected: 'Zig + Custom Runtime',
          reasons: ['Selected from an imported ProjectSpec.'],
          alternatives: [],
          excludedAlternatives: [],
        },
      ],
    };
    const unusualOutput = compileProject(unusual);
    expect(unusualOutput.files['technology-decisions.md']).toContain('Zig + Custom Runtime');
    expect(unusualOutput.files['technology-decisions.md']).not.toContain('Next.js');
    expect(isProjectSpec(JSON.parse(unusualOutput.files['project-spec.json']))).toBe(true);
    expect(canonicalDigest(JSON.parse(first.files['project-spec.json']))).toBe(
      canonicalDigest(spec)
    );
    expect(canonicalDigest(JSON.parse(exportSpecKit(spec).files['project-spec.json']))).toBe(
      canonicalDigest(spec)
    );
    expect(Object.values(unusualOutput.files).join('\n')).not.toContain('C:\\Users\\');
  });

  it('keeps generated acceptance criteria explicit until the user confirms them', () => {
    const requirement = createRequirement({
      text: 'The page loads quickly.',
      category: 'PERFORMANCE',
    });
    expect(requirement.acceptanceCriteria).toHaveLength(0);
    const criterion = createAcceptanceCriterion(
      requirement.id,
      'The page meets the agreed loading threshold.'
    );
    expect(criterion.status).toBe('UNRESOLVED');
  });
});

describe('evidence model', () => {
  it('keeps evidence observed until a user classifies it', () => {
    const evidence = createEvidence({ type: 'IMAGE', source: 'reference.png', hash: 'abc123' });
    expect(evidence.authority).toBe('OBSERVED');
    expect(evidence.classifications).toHaveLength(0);

    const classified = classifyEvidence(evidence, 'INSPIRATION_ONLY', ['COLOUR']);
    expect(classified.authority).toBe('OBSERVED');
    expect(classified.classifications[0]).toMatchObject({
      classification: 'INSPIRATION_ONLY',
      areas: ['COLOUR'],
      authority: 'USER_CONFIRMED',
    });
  });

  it('uses content identity rather than filenames and hashes bytes deterministically', async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const sameBytes = new Uint8Array([1, 2, 3]).buffer;
    const differentBytes = new Uint8Array([1, 2, 4]).buffer;
    const firstHash = await hashBytes(bytes);
    expect(firstHash).toBe(await hashBytes(sameBytes));
    expect(firstHash).not.toBe(await hashBytes(differentBytes));

    const first = createEvidence({ type: 'IMAGE', source: 'first.png', hash: firstHash });
    const renamed = createEvidence({ type: 'IMAGE', source: 'renamed.png', hash: firstHash });
    const localPath = createEvidence({
      type: 'DOCUMENT',
      source: 'C:\\Users\\USER\\private\\brief.pdf',
      hash: firstHash,
    });
    expect(renamed.id).toBe(first.id);
    expect(localPath.source).toBe('brief.pdf');
    expect(upsertEvidence([first], renamed)).toHaveLength(1);
    expect(() => createEvidence({ type: 'IMAGE', source: '', hash: firstHash })).toThrow(
      'Evidence source is required.'
    );
    expect(() =>
      createEvidence({
        type: 'IMAGE',
        source: 'too-large.png',
        hash: firstHash,
        metadata: { size: 10 * 1024 * 1024 + 1 },
      })
    ).toThrow('Evidence must be no larger than 10 MB.');
  });

  it('supports reclassification and safe removal without changing evidence identity', () => {
    const first = createEvidence({ type: 'IMAGE', source: 'first.png', hash: 'same-content' });
    const classified = classifyEvidence(first, 'REFERENCE', ['LAYOUT']);
    const reclassified = classifyEvidence(classified, 'DO_NOT_COPY', ['COLOUR'], 'Do not copy.');
    expect(reclassified.id).toBe(first.id);
    expect(reclassified.hash).toBe(first.hash);
    expect(reclassified.classifications).toHaveLength(1);
    expect(reclassified.classifications[0]).toMatchObject({
      classification: 'DO_NOT_COPY',
      areas: ['COLOUR'],
    });

    const spec = createEmptyProjectSpec({ name: 'Evidence', type: 'WEBSITE' });
    const linked: ProjectSpec = {
      ...spec,
      evidence: [reclassified],
      visual: { ...spec.visual, referenceEvidenceIds: [reclassified.id] },
      assets: [
        {
          id: 'asset',
          status: 'CAPTURED',
          authority: 'USER_STATED',
          sourceIds: [],
          name: 'hero',
          type: 'image',
          sourceEvidenceIds: [reclassified.id],
          required: false,
        },
      ],
    };
    const removed = removeEvidenceFromSpec(linked, reclassified.id);
    expect(removed.evidence).toEqual([]);
    expect(removed.visual.referenceEvidenceIds).toEqual([]);
    expect(removed.assets[0].sourceEvidenceIds).toEqual([]);
  });
});
