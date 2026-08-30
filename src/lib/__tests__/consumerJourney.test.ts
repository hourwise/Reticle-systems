import { describe, expect, it } from 'vitest';
import {
  createAcceptanceCriterion,
  createEmptyProjectSpec,
  createRequirement,
  createSuggestedAcceptanceCriterion,
} from '@project-spec';
import {
  deriveWebsitePageProposal,
  deriveWebsiteStoredDataProposal,
  getNextQuestion,
  questionApplies,
  rebuildProjectFromAnswers,
} from '@question-engine';
import { profileQuestions } from '@profiles';
import { confirmAcceptanceCriterionBatch, confirmRequirementBatch } from '@requirements';
import { phoenixC3CAcceptanceFixtures } from '../../../packages/project-spec/fixtures/characterisation';

describe('C3C consumer guided journey', () => {
  it('defaults to assisted guidance and gates technical controls', () => {
    const websiteFrontend = profileQuestions.find(
      (question) => question.id === 'website.frontend'
    )!;
    const answers = { 'common.guidance': 'GUIDANCE_ASSISTED' };
    expect(questionApplies(websiteFrontend, answers, 'WEBSITE')).toBe(false);
    expect(
      questionApplies(websiteFrontend, { 'common.guidance': 'GUIDANCE_EXPLAINED' }, 'WEBSITE')
    ).toBe(false);
    expect(
      questionApplies(websiteFrontend, { 'common.guidance': 'GUIDANCE_EXPERT' }, 'WEBSITE')
    ).toBe(true);
  });

  it('uses bounded Website steps and no redundant opening essays', () => {
    const answers = { 'common.project-name': 'Pickles and gherkins' };
    expect(getNextQuestion(profileQuestions, answers, 'WEBSITE')?.id).toBe(
      'common.primary-purpose'
    );
    expect(
      profileQuestions.find((question) => question.id === 'common.project-summary')?.required
    ).toBe(false);
    expect(profileQuestions.find((question) => question.id === 'common.goal')?.required).toBe(
      false
    );
  });

  it('proposes only pages and stored information justified by selected capabilities', () => {
    const answers = {
      'common.primary-purpose': 'show-content',
      'website.visitor-actions': [
        'browse-content',
        'search',
        'filter-sort',
        'upload-something',
        'share',
      ],
      'website.auth': 'partial',
    };
    expect(deriveWebsitePageProposal(answers).map((item) => item.label)).toEqual([
      'Home',
      'Browse',
      'Search',
      'Upload',
      'Sign in / account',
    ]);
    expect(deriveWebsiteStoredDataProposal(answers).map((item) => item.label)).toEqual([
      'Uploaded content',
      'Who uploaded it',
      'Account details',
    ]);
    expect(deriveWebsiteStoredDataProposal({ 'website.visitor-actions': ['share'] })).toEqual([]);
  });

  it('keeps the Pickles and gherkins custom detail explicit and assisted', () => {
    const answers = {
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
      'website.page-proposal': 'CONFIRM:Home|Browse|Search|Upload|Sign in / account',
      'website.stored-data-proposal': 'CONFIRM:Uploaded content|Who uploaded it|Account details',
      'website.devices': ['Phone', 'Tablet', 'Computer'],
      'website.seo': 'true',
      'website.accessibility': 'baseline',
      'common.references': 'NOT_YET',
      'common.guidance': 'GUIDANCE_ASSISTED',
    };
    const draft = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Pickles and gherkins', type: 'WEBSITE' }),
      answers,
      'WEBSITE',
      profileQuestions
    );
    expect(draft.requirements.some((item) => /compare pickle sizes/i.test(item.text))).toBe(true);
    expect(draft.profile.answers['website.frontend']).toBeUndefined();
    expect(draft.profile.answers['website.hosting']).toBeUndefined();
    expect(draft.structure.pages.map((page) => page.name)).toContain('Browse');
  });

  it('rebuilds the bounded C3C website and vague Game journeys from fixtures', () => {
    for (const fixture of phoenixC3CAcceptanceFixtures) {
      const draft = rebuildProjectFromAnswers(
        createEmptyProjectSpec({
          name: fixture.answers['common.project-name'] as string,
          type: fixture.type,
        }),
        fixture.answers,
        fixture.type,
        profileQuestions
      );
      expect(getNextQuestion(profileQuestions, draft.profile.answers, fixture.type)).toBeNull();
    }
  });
});

describe('C3C safe batch confirmation', () => {
  it('confirms only visible eligible requirements and preserves identity', () => {
    const visible = createRequirement({
      text: 'Visitors can browse published content.',
      category: 'FUNCTIONAL',
      acceptanceCriteria: ['A visitor can browse published content.'],
    });
    const hidden = createRequirement({
      text: 'Visitors can export content.',
      category: 'FUNCTIONAL',
    });
    const unresolved = createRequirement({
      text: 'Visitors can compare sizes.',
      category: 'FUNCTIONAL',
      authority: 'UNRESOLVED',
    });
    const result = confirmRequirementBatch(
      [visible, hidden, unresolved],
      [visible.id, unresolved.id]
    );
    expect(result.confirmedIds).toEqual([visible.id]);
    expect(result.skippedIds).toEqual([unresolved.id]);
    expect(result.items.find((item) => item.id === visible.id)).toMatchObject({
      id: visible.id,
      entityId: visible.entityId,
      authority: 'USER_CONFIRMED',
      lifecycle: 'CONFIRMED',
      sourceIds: visible.sourceIds,
    });
    expect(result.items.find((item) => item.id === hidden.id)?.lifecycle).toBe('CAPTURED');
  });

  it('batch-confirms only deterministic suggested criteria', () => {
    const suggestedRequirement = createRequirement({
      text: 'Visitors can search published content.',
      category: 'FUNCTIONAL',
      lifecycle: 'CONFIRMED',
    });
    const suggested = {
      ...suggestedRequirement,
      acceptanceCriteria: [
        createSuggestedAcceptanceCriterion(
          suggestedRequirement.id,
          'A visitor can search and see matching content.'
        ),
      ],
    };
    const customRequirement = createRequirement({
      text: 'Visitors can compare pickle sizes.',
      category: 'FUNCTIONAL',
      lifecycle: 'CONFIRMED',
      acceptanceCriteria: [],
    });
    const customWithUnresolvedCriterion = {
      ...customRequirement,
      acceptanceCriteria: [
        createAcceptanceCriterion(
          customRequirement.id,
          'A person demonstrates the comparison works.'
        ),
      ],
    };
    const result = confirmAcceptanceCriterionBatch(
      [suggested, customWithUnresolvedCriterion],
      [suggested.id, customWithUnresolvedCriterion.id]
    );
    expect(result.confirmedIds).toEqual([suggested.id]);
    expect(result.skippedIds).toEqual([customRequirement.id]);
    expect(
      result.items.find((item) => item.id === suggested.id)?.acceptanceCriteria[0]
    ).toMatchObject({
      status: 'CONFIRMED',
      authority: 'USER_CONFIRMED',
      requirementId: suggested.id,
    });
    expect(
      result.items.find((item) => item.id === customRequirement.id)?.acceptanceCriteria[0].status
    ).toBe('UNRESOLVED');
  });
});
