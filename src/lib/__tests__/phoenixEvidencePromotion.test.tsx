import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PhoenixEvidence from '../../pages/PhoenixEvidence';
import {
  attachImageExtraction,
  attachTextExtraction,
  classifyEvidence,
  createEvidence,
  extractTextFactsForEvidence,
} from '@evidence';
import { createEmptyProjectSpec, stableHash } from '@project-spec';
import { LOCAL_SPEC_KEY } from '@/lib/phoenixStorage';

vi.mock('@/lib/evidenceSourcePersistence', () => ({
  restoreLocalEvidenceSources: async (spec: {
    evidence: Array<{ id: string; textFacts?: unknown }>;
  }) => ({
    textSources: Object.fromEntries(
      spec.evidence
        .filter((evidence) => evidence.textFacts)
        .map((evidence) => [evidence.id, '# Product brief\n\n- Visitors can search.\n'])
    ),
    statuses: Object.fromEntries(
      spec.evidence.map((evidence) => [evidence.id, evidence.textFacts ? 'AVAILABLE' : 'MISSING'])
    ),
  }),
}));

function imageEvidence() {
  const source = createEvidence({
    type: 'IMAGE',
    source: 'human-reference.png',
    hash: stableHash('human-reference-bytes'),
    metadata: { mimeType: 'image/png', size: 42 },
  });
  return attachImageExtraction(source, {
    evidenceId: source.id,
    authority: 'EXTRACTED',
    extractorVersion: '1.0.0',
    sourceContentHash: source.hash,
    format: 'PNG',
    byteSize: 42,
    width: 2,
    height: 1,
    aspectRatio: { numerator: 2, denominator: 1 },
    palette: ['#183C40'],
    status: 'EXTRACTED',
    warnings: [],
  });
}

async function textEvidence() {
  const normalizedText = '# Product brief\n\n- Visitors can search.\n';
  const bytes = new TextEncoder().encode(normalizedText);
  const source = createEvidence({
    type: 'DOCUMENT',
    source: 'brief.md',
    hash: stableHash(String.fromCharCode(...bytes)),
    metadata: { mimeType: 'text/markdown', size: bytes.byteLength },
  });
  return attachTextExtraction(source, await extractTextFactsForEvidence(source, bytes, 'MARKDOWN'));
}

describe('C3F-R1 integrated References promotion', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('promotes an explicitly selected whole image through References and persists provenance', async () => {
    const classified = classifyEvidence(imageEvidence(), 'LIKE', ['COMPOSITION']);
    const spec = createEmptyProjectSpec({ name: 'Evidence journey', type: 'WEBSITE' });
    localStorage.setItem(
      LOCAL_SPEC_KEY,
      JSON.stringify({
        ...spec,
        evidence: [classified],
        visual: { ...spec.visual, referenceEvidenceIds: [classified.id] },
      })
    );

    render(
      <MemoryRouter>
        <PhoenixEvidence />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('human-reference.png')).toBeInTheDocument());
    expect(screen.queryByText('Added as a design reference.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Use this in my project'));
    fireEvent.click(screen.getByRole('button', { name: 'Whole image' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'What should it become part of?' }), {
      target: { value: 'VISUAL_DIRECTION_CANDIDATE' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Which part matters?' }), {
      target: { value: 'COMPOSITION' },
    });
    fireEvent.change(screen.getByPlaceholderText('What should the project carry forward?'), {
      target: { value: 'the colour scheme' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add it to the project' }));

    await waitFor(() =>
      expect(screen.getAllByText('Added as a design reference.')).not.toHaveLength(0)
    );

    const saved = JSON.parse(localStorage.getItem(LOCAL_SPEC_KEY) ?? '{}');
    expect(saved.visual.direction).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          authority: 'USER_STATED',
          text: 'the colour scheme',
          sourceIds: [classified.id],
        }),
      ])
    );
    expect(saved.visual.direction[0].sourceCitations[0]).toMatchObject({
      evidenceId: classified.id,
      kind: 'WHOLE_EVIDENCE',
    });
    expect(saved.evidence[0].relationships).toEqual(
      expect.arrayContaining([
        saved.visual.direction.find((item: { text: string }) => item.text === 'the colour scheme')
          .id,
      ])
    );
    expect(saved.evidence[0].classifications).toEqual(classified.classifications);
    expect(saved.evidence[0].imageFacts).toEqual(classified.imageFacts);
  }, 15000);

  it('persists whole-image notes and project rules through References', async () => {
    const classified = classifyEvidence(imageEvidence(), 'LIKE', ['COMPOSITION']);
    const spec = createEmptyProjectSpec({ name: 'Evidence choices', type: 'WEBSITE' });
    localStorage.setItem(
      LOCAL_SPEC_KEY,
      JSON.stringify({
        ...spec,
        evidence: [classified],
        visual: { ...spec.visual, referenceEvidenceIds: [classified.id] },
      })
    );

    render(
      <MemoryRouter>
        <PhoenixEvidence />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('human-reference.png')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Use this in my project'));
    fireEvent.click(screen.getByRole('button', { name: 'Whole image' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'What should it become part of?' }), {
      target: { value: 'PROJECT_NOTE' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Keep the selected wording, or add a short note'),
      {
        target: { value: 'Keep the colour scheme in mind.' },
      }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add it to the project' }));
    await waitFor(() =>
      expect(screen.getAllByText('Added as a project note.')).not.toHaveLength(0)
    );

    const withNote = JSON.parse(localStorage.getItem(LOCAL_SPEC_KEY) ?? '{}');
    expect(withNote.projectNotes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          authority: 'USER_STATED',
          text: 'Keep the colour scheme in mind.',
          sourceIds: [classified.id],
        }),
      ])
    );

    fireEvent.click(screen.getByText('Use this in my project'));
    fireEvent.click(screen.getByRole('button', { name: 'Whole image' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'What should it become part of?' }), {
      target: { value: 'CONSTRAINT_CANDIDATE' },
    });
    fireEvent.change(screen.getByLabelText('Rule type'), { target: { value: 'CUSTOM' } });
    fireEvent.change(screen.getByLabelText('What must the project do?'), {
      target: { value: 'MUST' },
    });
    fireEvent.change(screen.getByPlaceholderText('Describe the project rule'), {
      target: { value: 'Keep the composition spacious.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add it to the project' }));
    await waitFor(() =>
      expect(screen.getAllByText('Added as a project rule.')).not.toHaveLength(0)
    );

    const withRule = JSON.parse(localStorage.getItem(LOCAL_SPEC_KEY) ?? '{}');
    expect(withRule.constraints).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          authority: 'USER_STATED',
          kind: 'CUSTOM',
          mode: 'MUST',
          value: 'Keep the composition spacious.',
          sourceIds: [classified.id],
        }),
      ])
    );
  }, 15000);

  it('persists an explicitly selected observed colour promotion through References', async () => {
    const classified = classifyEvidence(imageEvidence(), 'LIKE', ['COLOUR']);
    const spec = createEmptyProjectSpec({ name: 'Colour evidence', type: 'WEBSITE' });
    localStorage.setItem(
      LOCAL_SPEC_KEY,
      JSON.stringify({
        ...spec,
        evidence: [classified],
        visual: { ...spec.visual, referenceEvidenceIds: [classified.id] },
      })
    );

    render(
      <MemoryRouter>
        <PhoenixEvidence />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('human-reference.png')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Use this in my project'));
    fireEvent.click(screen.getByRole('button', { name: '#183C40' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'What should it become part of?' }), {
      target: { value: 'EXTRACTED_COLOUR' },
    });
    fireEvent.change(screen.getByLabelText('What does this observed colour mean?'), {
      target: { value: 'STRONG_PREFERENCE' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add it to the project' }));
    await waitFor(() =>
      expect(screen.getAllByText('Added as an observed colour.')).not.toHaveLength(0)
    );

    const saved = JSON.parse(localStorage.getItem(LOCAL_SPEC_KEY) ?? '{}');
    expect(saved.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          authority: 'USER_STATED',
          type: 'TEXT_STATEMENT',
          sourceIds: [classified.id],
          sourceCitations: [expect.objectContaining({ kind: 'IMAGE_FACT', value: '#183C40' })],
        }),
      ])
    );
    expect(
      saved.evidence.find((item: { id: string }) => item.id === classified.id).classifications
    ).toEqual(classified.classifications);
  }, 15000);

  it('persists a text selection as an unconfirmed requirement candidate', async () => {
    const evidence = await textEvidence();
    const spec = createEmptyProjectSpec({ name: 'Text evidence', type: 'WEBSITE' });
    localStorage.setItem(LOCAL_SPEC_KEY, JSON.stringify({ ...spec, evidence: [evidence] }));

    render(
      <MemoryRouter>
        <PhoenixEvidence />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('brief.md')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Use this in my project'));
    fireEvent.click(screen.getByRole('button', { name: /List item.*Visitors can search.*line 3/ }));
    fireEvent.change(screen.getByRole('combobox', { name: 'What should it become part of?' }), {
      target: { value: 'REQUIREMENT_CANDIDATE' },
    });
    fireEvent.change(screen.getByLabelText('What kind of project need is this?'), {
      target: { value: 'FUNCTIONAL' },
    });
    fireEvent.change(screen.getByLabelText('How important is it?'), {
      target: { value: 'MUST' },
    });
    fireEvent.change(screen.getByLabelText('How should it be worded?'), {
      target: { value: 'EXACT' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add it to the project' }));
    await waitFor(() =>
      expect(screen.getAllByText('Added as a project need for review.')).not.toHaveLength(0)
    );

    const saved = JSON.parse(localStorage.getItem(LOCAL_SPEC_KEY) ?? '{}');
    expect(saved.requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          authority: 'USER_STATED',
          status: 'CAPTURED',
          sourceIds: [evidence.id],
          sourceCitations: [expect.objectContaining({ kind: 'TEXT_RANGE' })],
        }),
      ])
    );
    expect(saved.requirements).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ authority: 'USER_CONFIRMED' })])
    );
  }, 15000);
});
