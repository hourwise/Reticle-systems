import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProjectSpec } from '@project-spec';
import { exportReticleContainer } from '@reticle-container';
import PortableProjectControls from '../PortableProjectControls';
import {
  createInMemoryEvidenceSourceStore,
  type EvidenceSourceStore,
} from '@/lib/evidenceSourceStore';
import { LOCAL_SPEC_KEY } from '@/lib/phoenixStorage';
import { portableProjectFilename } from '@/lib/phoenixPortableProject';
import { downloadPortableProject } from '@/lib/phoenixDownload';

vi.mock('@/lib/phoenixDownload', () => ({
  downloadPortableProject: vi.fn(),
}));

async function validProjectFile(name = 'portable-project.reticle'): Promise<File> {
  const spec = createEmptyProjectSpec({ name: 'Portable Pickles', type: 'WEBSITE' });
  const encoded = await exportReticleContainer(spec, createInMemoryEvidenceSourceStore());
  if (!encoded.containerBytes) throw new Error('Test container could not be encoded.');
  return new File([encoded.containerBytes], name, { type: 'application/octet-stream' });
}

function renderOpen(
  sourceStore: EvidenceSourceStore = createInMemoryEvidenceSourceStore(),
  callbacks: { onImported?: (spec: ReturnType<typeof createEmptyProjectSpec>) => void } = {}
) {
  return render(
    <PortableProjectControls
      showSave={false}
      sourceStore={sourceStore}
      onImported={callbacks.onImported}
    />
  );
}

describe('C5C portable project controls', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('uses a bounded deterministic download filename', () => {
    expect(portableProjectFilename('  Pickles & Sausage / Demo  ')).toBe(
      'pickles-sausage-demo.reticle'
    );
    expect(portableProjectFilename('***')).toBe('reticle-project.reticle');
    expect(portableProjectFilename('x'.repeat(200)).length).toBe(88);
  });

  it('does not mutate the current project when a file is only selected', async () => {
    const onImported = vi.fn();
    renderOpen(createInMemoryEvidenceSourceStore(), { onImported });
    const file = await validProjectFile('different-name.reticle');

    fireEvent.change(screen.getByLabelText('Choose portable project file'), {
      target: { files: [file] },
    });

    expect(window.localStorage.getItem(LOCAL_SPEC_KEY)).toBeNull();
    expect(onImported).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByText('Review this project before opening it')).toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: 'Open this project' })).toBeEnabled();
  });

  it('requires an explicit final confirmation and restores through the C5A importer', async () => {
    const onImported = vi.fn();
    renderOpen(createInMemoryEvidenceSourceStore(), { onImported });
    const file = await validProjectFile();
    fireEvent.change(screen.getByLabelText('Choose portable project file'), {
      target: { files: [file] },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Open this project' })).toBeEnabled()
    );

    expect(window.localStorage.getItem(LOCAL_SPEC_KEY)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open this project' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Portable project opened.')
    );
    expect(onImported).toHaveBeenCalledWith(
      expect.objectContaining({ project: expect.objectContaining({ name: 'Portable Pickles' }) })
    );
    expect(window.localStorage.getItem(LOCAL_SPEC_KEY)).not.toBeNull();
  });

  it('fails closed without mutating an existing project for invalid files', async () => {
    const existing = createEmptyProjectSpec({ name: 'Keep this project', type: 'WEBSITE' });
    window.localStorage.setItem(LOCAL_SPEC_KEY, JSON.stringify(existing));
    renderOpen();
    const file = new File(['not a reticle project'], 'broken.reticle', {
      type: 'application/vnd.reticle.project',
    });

    fireEvent.change(screen.getByLabelText('Choose portable project file'), {
      target: { files: [file] },
    });

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        "This isn't a valid Reticle project file."
      )
    );
    expect(window.localStorage.getItem(LOCAL_SPEC_KEY)).toBe(JSON.stringify(existing));
  });

  it('clears a previous review when a different file is selected', async () => {
    renderOpen();
    const valid = await validProjectFile();
    const invalid = new File(['bad'], 'bad.reticle', { type: 'application/octet-stream' });
    const input = screen.getByLabelText('Choose portable project file');

    fireEvent.change(input, { target: { files: [valid] } });
    await waitFor(() => expect(screen.getByText('Portable Pickles')).toBeInTheDocument());
    fireEvent.change(input, { target: { files: [invalid] } });

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.queryByText('Portable Pickles')).not.toBeInTheDocument();
  });

  it('downloads the exact C5B bytes and keeps technical details secondary', async () => {
    const spec = createEmptyProjectSpec({ name: 'Download Pickles', type: 'WEBSITE' });
    const sourceStore = createInMemoryEvidenceSourceStore();
    const encoded = await exportReticleContainer(spec, sourceStore);
    render(<PortableProjectControls spec={spec} showOpen={false} sourceStore={sourceStore} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save portable project' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Portable project ready.')
    );
    expect(downloadPortableProject).toHaveBeenCalledWith(
      encoded.containerBytes,
      'Download Pickles'
    );
    expect(screen.queryByText(encoded.containerSha256 ?? '')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Technical details'));
    expect(screen.getByText(new RegExp(encoded.containerSha256 ?? ''))).toBeInTheDocument();
  });
});
