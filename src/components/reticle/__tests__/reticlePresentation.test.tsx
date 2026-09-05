import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PrecisionInspector from '../PrecisionInspector';
import ReadinessIssue from '../ReadinessIssue';
import RequirementRow from '../RequirementRow';
import TechnologyDecisionCard from '../TechnologyDecisionCard';
import TypewriterQuestion from '../TypewriterQuestion';
import ReferenceTray from '../ReferenceTray';
import { createEmptyProjectSpec, createRequirement } from '@project-spec';
import { acceptTechnologyDecision, recommendForProject } from '@technology-rules';
import { lintProjectSpec } from '@readiness';

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches } as MediaQueryList));
}

describe('Reticle presentation contract', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders the typewriter question in full immediately for reduced motion', () => {
    mockReducedMotion(true);
    render(<TypewriterQuestion text="What is the project called?" />);

    const question = screen.getByRole('button', { name: 'What is the project called?' });
    expect(question.querySelector('[aria-hidden="true"]')).toHaveTextContent(
      'What is the project called?'
    );
  });

  it('reveals the complete question immediately when activated', async () => {
    mockReducedMotion(false);
    render(<TypewriterQuestion text="What is the intended audience?" />);

    const question = screen.getByRole('button', { name: 'What is the intended audience?' });
    fireEvent.click(question);
    await waitFor(() =>
      expect(question.querySelector('[aria-hidden="true"]')).toHaveTextContent(
        'What is the intended audience?'
      )
    );
  });

  it('derives Inspector state from deterministic readiness data without percentages', () => {
    const spec = createEmptyProjectSpec({ name: 'Inspector test', type: 'WEBSITE' });
    render(
      <MemoryRouter>
        <PrecisionInspector spec={spec} report={lintProjectSpec(spec)} />
      </MemoryRouter>
    );

    expect(screen.getByText('Project summary')).toBeInTheDocument();
    expect(screen.getByText('No confirmed decision yet.')).toBeInTheDocument();
    expect(screen.getByText('Recent decision')).toBeInTheDocument();
    expect(screen.queryByText(/\d+%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Latest commit/i)).not.toBeInTheDocument();
  });

  it('keeps technology recommendation and user acceptance distinct', () => {
    const spec = createEmptyProjectSpec({ name: 'Technology test', type: 'WEBSITE' });
    const recommendation = recommendForProject(spec)[0];
    const accepted = acceptTechnologyDecision(recommendation);

    render(
      <MemoryRouter>
        <TechnologyDecisionCard decision={recommendation} />
        <TechnologyDecisionCard decision={accepted} />
      </MemoryRouter>
    );

    expect(screen.getByText('Your decision needed')).toBeInTheDocument();
    expect(screen.getByText('Chosen')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Reticle recommends this setup because the site needs/)
    ).toHaveLength(2);
    expect(screen.getByText('Status RECOMMENDED_NOT_ACCEPTED')).not.toBeVisible();
  });

  it('shows a revised requirement as a new unresolved revision', () => {
    const requirement = createRequirement({
      text: 'The dashboard supports keyboard navigation.',
      category: 'FUNCTIONAL',
      priority: 'MUST',
      revision: 2,
      previousContentDigest: 'previous-digest',
    });

    render(<RequirementRow requirement={requirement} />);

    expect(screen.getByText('Technical details')).toBeInTheDocument();
    expect(screen.getByText('How we’ll check it: Needs your confirmation')).toBeInTheDocument();
    expect(screen.getByText(requirement.text)).toBeInTheDocument();
    expect(screen.queryByText('CONFIRMED')).not.toBeInTheDocument();
  });

  it('makes exact readiness blockers visible as text', () => {
    const spec = createEmptyProjectSpec({ name: 'Readiness test', type: 'WEBSITE' });
    const issue = lintProjectSpec(spec).blockingIssues[0];

    render(<ReadinessIssue issue={issue} />);

    fireEvent.click(screen.getByText('Technical details'));
    expect(screen.getByText(new RegExp(issue.id))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(issue.label))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(issue.message))).toBeInTheDocument();
  });

  it('accepts an image pasted into the reference tray', () => {
    const onFile = vi.fn();
    render(<ReferenceTray onFile={onFile} onUrl={vi.fn()} onColours={vi.fn()} />);
    const file = new File(['image-bytes'], 'reference.png', { type: 'image/png' });
    fireEvent.paste(screen.getByRole('region', { name: 'Reference tray' }), {
      clipboardData: { files: [file] },
    });
    expect(onFile).toHaveBeenCalledWith(file);
  });

  it('leads with friendly named colours and keeps exact entry advanced', () => {
    render(<ReferenceTray onFile={vi.fn()} onUrl={vi.fn()} onColours={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Add colours' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark blue' })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/rgb\(/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enter an exact colour' }));
    expect(screen.getByPlaceholderText(/rgb\(/i)).toBeInTheDocument();
  });
});
