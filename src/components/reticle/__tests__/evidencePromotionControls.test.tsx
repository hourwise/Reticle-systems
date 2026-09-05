import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EvidencePromotionControls from '../EvidencePromotionControls';
import {
  attachImageExtraction,
  attachTextExtraction,
  classifyEvidence,
  createEvidence,
  extractTextFactsForEvidence,
} from '@evidence';
import { stableHash, type EvidenceItem } from '@project-spec';

const TEXT = '# Product brief\n\n- Visitors can search.\n- Visitors can browse photographs.';

async function textEvidence(value = TEXT): Promise<{
  evidence: EvidenceItem;
  normalizedText: string;
}> {
  const bytes = new TextEncoder().encode(value);
  const evidence = createEvidence({
    type: 'DOCUMENT',
    source: 'brief.md',
    hash: stableHash(String.fromCharCode(...bytes)),
    metadata: { mimeType: 'text/plain', size: bytes.byteLength },
  });
  const facts = await extractTextFactsForEvidence(evidence, bytes, 'MARKDOWN');
  return { evidence: attachTextExtraction(evidence, facts), normalizedText: value };
}

function imageEvidence(): EvidenceItem {
  const evidence = createEvidence({
    type: 'IMAGE',
    source: 'reference.png',
    hash: 'a'.repeat(64),
    metadata: { mimeType: 'image/png', size: 42 },
  });
  return attachImageExtraction(evidence, {
    evidenceId: evidence.id,
    authority: 'EXTRACTED',
    extractorVersion: '1.0.0',
    sourceContentHash: evidence.hash,
    format: 'PNG',
    byteSize: 42,
    width: 2,
    height: 1,
    aspectRatio: { numerator: 2, denominator: 1 },
    palette: ['#183C40', '#FBF9F5'],
    status: 'EXTRACTED',
    warnings: [],
  });
}

function openControls(): void {
  fireEvent.click(screen.getByText('Use this in my project'));
}

function selectListItem(text = 'Visitors can search.', line = 3): void {
  fireEvent.click(screen.getByRole('button', { name: `List item · ${text} · line ${line}` }));
}

function change(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('EvidencePromotionControls explicit choices', () => {
  it('has no target default and keeps submission disabled until a target is chosen', async () => {
    const { evidence, normalizedText } = await textEvidence();
    const onPromote = vi.fn(() => true);
    render(
      <EvidencePromotionControls
        evidence={evidence}
        profile="WEBSITE"
        normalizedText={normalizedText}
        onPromote={onPromote}
      />
    );

    openControls();
    const target = screen.getByLabelText('How should Reticle use this?');
    const add = screen.getByRole('button', { name: 'Use this in the project' });
    expect(target).toHaveValue('');
    expect(add).toBeDisabled();

    selectListItem();
    expect(target).toHaveValue('');
    expect(add).toBeDisabled();

    change('How should Reticle use this?', 'REQUIREMENT_CANDIDATE');
    expect(screen.getByLabelText('What kind of project need is this?')).toHaveValue('');
    expect(screen.getByLabelText('How important is it?')).toHaveValue('');
    expect(screen.getByLabelText('How should it be worded?')).toHaveValue('');
    expect(add).toBeDisabled();
    expect(onPromote).not.toHaveBeenCalled();
  });

  it('requires explicit requirement category, priority, and wording mode', async () => {
    const { evidence, normalizedText } = await textEvidence();
    const onPromote = vi.fn(() => true);
    render(
      <EvidencePromotionControls
        evidence={evidence}
        profile="WEBSITE"
        normalizedText={normalizedText}
        onPromote={onPromote}
      />
    );

    openControls();
    selectListItem();
    change('How should Reticle use this?', 'REQUIREMENT_CANDIDATE');
    const add = screen.getByRole('button', { name: 'Use this in the project' });

    change('What kind of project need is this?', 'FUNCTIONAL');
    expect(add).toBeDisabled();
    change('How important is it?', 'MUST');
    expect(add).toBeDisabled();
    change('How should it be worded?', 'EXACT');
    expect(add).toBeEnabled();

    fireEvent.click(add);
    expect(onPromote).toHaveBeenCalledWith(
      expect.objectContaining({
        target: 'REQUIREMENT_CANDIDATE',
        category: 'FUNCTIONAL',
        priority: 'MUST',
        wording: 'EXACT',
      })
    );
    expect(screen.getByLabelText('How should Reticle use this?')).toHaveValue('');
    expect(screen.getByText(/Choose how Reticle should use it/)).toBeInTheDocument();
  });

  it('requires explicit observed-colour significance and resets it after success', () => {
    const evidence = imageEvidence();
    const onPromote = vi.fn(() => true);
    render(
      <EvidencePromotionControls evidence={evidence} profile="WEBSITE" onPromote={onPromote} />
    );

    openControls();
    fireEvent.click(screen.getByRole('button', { name: '#183C40' }));
    change('How should Reticle use this?', 'EXTRACTED_COLOUR');
    const significance = screen.getByLabelText('What does this observed colour mean?');
    const add = screen.getByRole('button', { name: 'Use this in the project' });
    expect(significance).toHaveValue('');
    expect(add).toBeDisabled();

    change('What does this observed colour mean?', 'STRONG_PREFERENCE');
    expect(add).toBeEnabled();
    fireEvent.click(add);
    expect(onPromote).toHaveBeenCalledWith(
      expect.objectContaining({ target: 'EXTRACTED_COLOUR', significance: 'STRONG_PREFERENCE' })
    );
    expect(screen.getByLabelText('How should Reticle use this?')).toHaveValue('');
  });

  it('requires both explicit constraint choices and a human boundary value', async () => {
    const { evidence, normalizedText } = await textEvidence();
    const onPromote = vi.fn(() => true);
    render(
      <EvidencePromotionControls
        evidence={evidence}
        profile="WEBSITE"
        normalizedText={normalizedText}
        onPromote={onPromote}
      />
    );

    openControls();
    selectListItem();
    change('How should Reticle use this?', 'CONSTRAINT_CANDIDATE');
    const kind = screen.getByLabelText('Rule type');
    const mode = screen.getByLabelText('What must the project do?');
    const value = screen.getByPlaceholderText('Describe the project rule');
    const add = screen.getByRole('button', { name: 'Use this in the project' });
    expect(kind).toHaveValue('');
    expect(mode).toHaveValue('');
    expect(add).toBeDisabled();

    change('Rule type', 'OFFLINE');
    expect(add).toBeDisabled();
    change('What must the project do?', 'MUST');
    expect(add).toBeDisabled();
    fireEvent.change(value, { target: { value: 'Works without an internet connection' } });
    expect(add).toBeEnabled();
    fireEvent.click(add);
    expect(onPromote).toHaveBeenCalledWith(
      expect.objectContaining({
        target: 'CONSTRAINT_CANDIDATE',
        kind: 'OFFLINE',
        mode: 'MUST',
        value: 'Works without an internet connection',
      })
    );
  });

  it('requires a fresh visual area choice even when classification has one area', async () => {
    const { evidence: source, normalizedText } = await textEvidence('# The layout matters.');
    const evidence = classifyEvidence(source, 'LIKE', ['LAYOUT']);
    const onPromote = vi.fn(() => true);
    render(
      <EvidencePromotionControls
        evidence={evidence}
        profile="WEBSITE"
        normalizedText={normalizedText}
        onPromote={onPromote}
      />
    );

    openControls();
    fireEvent.click(screen.getByRole('button', { name: 'Heading · The layout matters. · line 1' }));
    change('How should Reticle use this?', 'VISUAL_DIRECTION_CANDIDATE');
    const area = screen.getByLabelText('Which part matters?');
    const add = screen.getByRole('button', { name: 'Use this in the project' });
    expect(area).toHaveValue('');
    fireEvent.change(screen.getByPlaceholderText('What should the project carry forward?'), {
      target: { value: 'Keep the layout spacious.' },
    });
    expect(add).toBeDisabled();

    change('Which part matters?', 'LAYOUT');
    expect(add).toBeEnabled();
    fireEvent.click(add);
    expect(onPromote).toHaveBeenCalledWith(
      expect.objectContaining({ target: 'VISUAL_DIRECTION_CANDIDATE', area: 'LAYOUT' })
    );
  });

  it('clears incompatible choices when the citation or target changes', async () => {
    const { evidence, normalizedText } = await textEvidence();
    const onPromote = vi.fn(() => true);
    render(
      <EvidencePromotionControls
        evidence={evidence}
        profile="WEBSITE"
        normalizedText={normalizedText}
        onPromote={onPromote}
      />
    );

    openControls();
    selectListItem();
    change('How should Reticle use this?', 'REQUIREMENT_CANDIDATE');
    change('What kind of project need is this?', 'ACCESSIBILITY');
    change('How important is it?', 'MUST');
    change('How should it be worded?', 'EXACT');
    change('How should Reticle use this?', 'PROJECT_NOTE');
    change('How should Reticle use this?', 'REQUIREMENT_CANDIDATE');
    expect(screen.getByLabelText('What kind of project need is this?')).toHaveValue('');
    expect(screen.getByLabelText('How important is it?')).toHaveValue('');
    expect(screen.getByLabelText('How should it be worded?')).toHaveValue('');

    selectListItem('Visitors can browse photographs.', 4);
    expect(screen.getByLabelText('How should Reticle use this?')).toHaveValue('');
    expect(onPromote).not.toHaveBeenCalled();
  });
});
