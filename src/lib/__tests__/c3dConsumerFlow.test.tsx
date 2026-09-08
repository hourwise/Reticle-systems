import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyProjectSpec } from '@project-spec';
import { rebuildProjectFromAnswers, type QuestionAnswers } from '@question-engine';
import { profileQuestions } from '@profiles';
import { recommendForProject } from '@technology-rules';
import { compileProject, type CompiledProject } from '@compiler';
import { lintProjectSpec } from '@readiness';
import {
  DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
  createColourEvidence,
  lookupDescriptiveColour,
  parseColourInput,
} from '@evidence';
import {
  REFERENCE_CLASSIFICATION_OPTIONS,
  referenceAreaOptions,
} from '@/lib/referencePresentation';
import { auditOpenDecisions } from '@/lib/openDecisionAudit';
import { phoenixC3DAcceptanceFixtures } from '../../../packages/project-spec/fixtures/characterisation';
import ConsumerFlowWorkspace, {
  type ConsumerFlowWorkspaceProps,
  type ConsumerStage,
} from '@components/reticle/ConsumerFlowWorkspace';
import App from '@/App';
import { LOCAL_SPEC_KEY } from '@/lib/phoenixStorage';

function c3dCompiled(): CompiledProject {
  const fixture = phoenixC3DAcceptanceFixtures[0];
  const draft = rebuildProjectFromAnswers(
    createEmptyProjectSpec({
      name: fixture.answers['common.project-name'] as string,
      type: fixture.type,
    }),
    fixture.answers as QuestionAnswers,
    fixture.type,
    profileQuestions
  );
  return compileProject({ ...draft, technologyDecisions: recommendForProject(draft) });
}

function workspaceProps(stage: ConsumerStage): ConsumerFlowWorkspaceProps {
  const compiled = c3dCompiled();
  const callbacks = {
    onStageChange: vi.fn(),
    onFile: vi.fn(),
    onUrl: vi.fn(),
    onColours: vi.fn(),
    onClassifyEvidence: vi.fn(),
    onRemoveEvidence: vi.fn(),
    onConfirmRequirements: vi.fn(),
    onConfirmRequirement: vi.fn(),
    onConfirmCriteria: vi.fn(),
    onConfirmCriterion: vi.fn(),
    onEditQuestion: vi.fn(),
    onAcceptTechnology: vi.fn(),
    onRejectTechnology: vi.fn(),
    onAlternative: vi.fn(),
    onChangeTechnologyPreference: vi.fn(),
    onAddConstraint: vi.fn(),
    onRemoveConstraint: vi.fn(),
    onDownload: vi.fn(),
    onReset: vi.fn(),
  };
  return {
    compiled,
    profile: 'WEBSITE',
    report: lintProjectSpec(compiled.spec),
    stage,
    error: null,
    evidenceBusy: false,
    evidenceAreaDrafts: {},
    setEvidenceAreaDrafts: vi.fn(),
    constraintKind: 'OFFLINE',
    constraintMode: 'MUST',
    constraintValue: '',
    setConstraintKind: vi.fn(),
    setConstraintMode: vi.fn(),
    setConstraintValue: vi.fn(),
    confirmedRequirementCount: compiled.spec.requirements.length,
    confirmedCriterionCount: 0,
    ...callbacks,
  };
}

describe('C3D progressive consumer flow', () => {
  it('keeps named colour input friendly and exact formats advanced', () => {
    expect(lookupDescriptiveColour('dark blue')).toEqual({
      label: 'Dark blue',
      canonical: '#17324D',
      vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
    });
    expect(parseColourInput('light green, dark blue')).toEqual({
      labels: ['Light green', 'Dark blue'],
      values: ['#A8D5BA', '#17324D'],
      source: 'DESCRIPTIVE',
      vocabularyVersion: '1.0.0',
    });
    expect(parseColourInput('#123456, rgb(10, 20, 30)')).toMatchObject({
      source: 'EXACT',
      values: ['#123456', '#0A141E'],
    });
    const evidence = createColourEvidence(['#17324D'], {
      labels: ['Dark blue'],
      source: 'DESCRIPTIVE',
      vocabularyVersion: DESCRIPTIVE_COLOUR_VOCABULARY_VERSION,
    });
    expect(evidence.palette).toEqual(['#17324D']);
    expect(evidence.metadata).toMatchObject({
      labels: 'Dark blue',
      source: 'DESCRIPTIVE',
      vocabularyVersion: '1.0.0',
    });
  });

  it('filters reference areas to the active profile and gives classifications friendly labels', () => {
    const websiteLabels = referenceAreaOptions('WEBSITE', 'SCREENSHOT').map(
      (option) => option.label
    );
    const gameLabels = referenceAreaOptions('GAME', 'SCREENSHOT').map((option) => option.label);
    expect(websiteLabels).not.toContain('Gameplay');
    expect(websiteLabels).not.toContain('Camera');
    expect(websiteLabels).not.toContain('HUD');
    expect(gameLabels).toContain('Gameplay');
    expect(REFERENCE_CLASSIFICATION_OPTIONS).toEqual(
      expect.arrayContaining([
        { value: 'MUST_MATCH_CHARACTER', label: 'I want something very close to this' },
        { value: 'LIKE', label: 'Strong preference' },
        { value: 'INSPIRATION_ONLY', label: 'Inspiration only' },
        { value: 'DISLIKE', label: 'Avoid this' },
        { value: 'DO_NOT_COPY', label: 'Do not copy this' },
      ])
    );
  });

  it('shows one current stage and exposes explicit review-to-checks transition', () => {
    const props = workspaceProps('REFERENCES');
    render(<ConsumerFlowWorkspace {...props} />);
    expect(
      screen.getByRole('heading', { name: 'That’s enough to sketch the first version.' })
    ).toBeInTheDocument();
    expect(screen.getByText('Add anything that helps show what you mean')).toBeInTheDocument();
    expect(screen.queryByText('How we’ll check it works')).not.toBeInTheDocument();
    expect(screen.queryByText(/ProjectSpec ID/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review what Reticle understood' }));
    expect(props.onStageChange).toHaveBeenCalledWith('REVIEW');

    const reviewProps = workspaceProps('REVIEW');
    render(<ConsumerFlowWorkspace {...reviewProps} />);
    expect(
      screen.getByRole('heading', { name: 'Here’s what Reticle understood' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, that’s right' }));
    expect(reviewProps.onConfirmRequirements).toHaveBeenCalledTimes(1);
  });

  it('moves the real Define workspace through review, checks, technology, readiness, and export', () => {
    const compiled = c3dCompiled();
    window.localStorage.clear();
    window.localStorage.setItem(LOCAL_SPEC_KEY, compiled.files['project-spec.json']);
    window.history.pushState({}, '', '/define');
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Continue this project' }));
    expect(
      screen.getByRole('heading', { name: 'That’s enough to sketch the first version.' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review what Reticle understood' }));
    expect(
      screen.getByRole('heading', { name: 'Here’s what Reticle understood' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, that’s right' }));
    expect(screen.getByRole('heading', { name: 'How we’ll check it works' })).toBeInTheDocument();
    expect(
      screen.getByText('These checks describe something you can see or do in the finished project.')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm these checks' }));
    expect(
      screen.getByRole('heading', { name: 'Now we can work out the technical approach' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use this' }));
    expect(
      screen.getByRole('heading', {
        name: /Ready to build|Almost ready|What’s left before this is ready to build\?/,
      })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare the project handoff' }));
    expect(
      screen.getByRole('heading', { name: 'Your project handoff is ready' })
    ).toBeInTheDocument();
  });

  it('shows deferred questions as directly resumable choices in readiness', () => {
    const deferred = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
      {
        'common.project-name': 'A game',
        'game.experience': 'explore',
        'game.audience': 'UNRESOLVED',
        'common.references': 'NOT_YET',
        'common.guidance': 'GUIDANCE_ASSISTED',
      },
      'GAME',
      profileQuestions
    );
    const compiled = compileProject(deferred);
    const props = workspaceProps('READINESS');
    render(
      <ConsumerFlowWorkspace
        {...props}
        compiled={compiled}
        profile="GAME"
        report={lintProjectSpec(compiled.spec)}
      />
    );

    expect(screen.getByRole('heading', { name: 'Still to decide' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Return to this question' }));
    expect(props.onEditQuestion).toHaveBeenCalledWith('game.audience');
  });
});

describe('C3D open-decision audit', () => {
  it('removes stale, superseded, and duplicate entries from current blocking decisions', () => {
    const base = createEmptyProjectSpec({ name: 'Audit', type: 'WEBSITE' });
    const unresolved = [
      {
        id: 'question-one',
        status: 'UNRESOLVED' as const,
        authority: 'UNRESOLVED' as const,
        sourceIds: ['common.audience'],
        category: 'AUDIENCE',
        prompt: 'Who is this for?',
        blocking: true,
        relatedIds: ['common.audience'],
      },
      {
        id: 'question-duplicate',
        status: 'UNRESOLVED' as const,
        authority: 'UNRESOLVED' as const,
        sourceIds: ['common.audience'],
        category: 'AUDIENCE',
        prompt: 'Who is this for?',
        blocking: true,
        relatedIds: ['common.audience'],
      },
      {
        id: 'stale-question',
        status: 'UNRESOLVED' as const,
        authority: 'UNRESOLVED' as const,
        sourceIds: ['website.content-ownership'],
        category: 'CONTENT',
        prompt: 'Who manages content?',
        blocking: true,
        relatedIds: ['website.content-ownership'],
      },
      {
        id: 'superseded-question',
        status: 'SUPERSEDED' as const,
        authority: 'SUPERSEDED' as const,
        sourceIds: ['common.audience'],
        category: 'AUDIENCE',
        prompt: 'An old audience question',
        blocking: true,
        relatedIds: ['common.audience'],
      },
    ];
    const spec = { ...base, unresolved };
    const report = lintProjectSpec(spec);
    const audit = auditOpenDecisions(spec, report, profileQuestions);
    expect(audit.entries.find((entry) => entry.item.id === 'stale-question')?.stale).toBe(true);
    expect(audit.entries.find((entry) => entry.item.id === 'superseded-question')).toBeUndefined();
    expect(audit.current.filter((entry) => entry.item.id === 'question-one')).toHaveLength(1);
    expect(audit.current.some((entry) => entry.item.id === 'question-duplicate')).toBe(false);
    expect(audit.blocking.every((entry) => entry.applicable && !entry.optional)).toBe(true);
  });
});
