import { useRef, useState, type ChangeEvent } from 'react';
import type { ProjectSpec } from '@project-spec';
import {
  decodeReticleContainer,
  exportReticleContainer,
  importReticleContainer,
  RETICLE_CONTAINER_MAX_BYTES,
  type ReticleContainerEncoding,
} from '@reticle-container';
import { localEvidenceSourceStore, type EvidenceSourceStore } from '@/lib/evidenceSourceStore';
import { downloadPortableProject } from '@/lib/phoenixDownload';
import {
  localPortableProjectSpecStore,
  portablePreviewFromBundle,
  portableProjectExportError,
  portableProjectImportError,
  type PortableProjectImportState,
  type PortableProjectPreview,
} from '@/lib/phoenixPortableProject';

export interface PortableProjectControlsProps {
  spec?: ProjectSpec | null;
  showSave?: boolean;
  showOpen?: boolean;
  sourceStore?: EvidenceSourceStore;
  onImported?: (spec: ProjectSpec) => void | Promise<void>;
  onAlreadyPresent?: () => void | Promise<void>;
}

interface SaveDetails {
  containerSha256: string;
  canonicalDigest: string;
  sourceCount: number;
  totalSourceBytes: number;
}

function projectTypeLabel(type: ProjectSpec['project']['type']): string {
  return type === 'WEBSITE'
    ? 'Website project'
    : type === 'GAME'
      ? 'Game project'
      : 'Mobile app project';
}

function totalSourceBytes(encoding: ReticleContainerEncoding): number {
  return encoding.logicalBundle?.sources.reduce((total, source) => total + source.byteSize, 0) ?? 0;
}

export default function PortableProjectControls({
  spec,
  showSave,
  showOpen = true,
  sourceStore = localEvidenceSourceStore,
  onImported,
  onAlreadyPresent,
}: PortableProjectControlsProps) {
  const inputBytes = useRef<ArrayBuffer | null>(null);
  const [importState, setImportState] = useState<PortableProjectImportState>('IDLE');
  const [preview, setPreview] = useState<PortableProjectPreview | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveDetails, setSaveDetails] = useState<SaveDetails | null>(null);
  const hasSaveAction = showSave ?? Boolean(spec);

  function clearImportState(): void {
    inputBytes.current = null;
    setImportState('IDLE');
    setPreview(null);
    setImportMessage(null);
  }

  async function selectPortableProject(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    clearImportState();
    if (!file) return;
    if (file.size > RETICLE_CONTAINER_MAX_BYTES) {
      setImportState('ERROR');
      setImportMessage('This file is too large to open. Choose a smaller Reticle project file.');
      return;
    }

    setImportState('READING');
    try {
      const bytes = await file.arrayBuffer();
      const decoded = await decodeReticleContainer(bytes);
      if (decoded.status !== 'VALID' || !decoded.logicalBundle) {
        setImportState('ERROR');
        setImportMessage(portableProjectImportError(decoded.error));
        return;
      }
      inputBytes.current = bytes;
      setPreview(
        portablePreviewFromBundle(
          decoded.logicalBundle.projectSpec,
          decoded.logicalBundle.manifest.sources.length,
          decoded.containerSha256 ?? ''
        )
      );
      setImportState('VALIDATED');
    } catch {
      setImportState('ERROR');
      setImportMessage("This isn't a valid Reticle project file. Choose another file.");
    }
  }

  async function openPortableProject(): Promise<void> {
    const bytes = inputBytes.current;
    if (!bytes || !preview) {
      setImportState('ERROR');
      setImportMessage('Choose a valid Reticle project file before opening it.');
      return;
    }
    setImportState('IMPORTING');
    setImportMessage(null);
    try {
      const result = await importReticleContainer(bytes, {
        sourceStore,
        projectStore: localPortableProjectSpecStore,
      });
      if (result.status === 'IMPORTED') {
        inputBytes.current = null;
        setImportState('SUCCESS');
        setImportMessage('Portable project opened.');
        if (result.projectSpec) await onImported?.(result.projectSpec);
        return;
      }
      if (result.status === 'ALREADY_PRESENT') {
        inputBytes.current = null;
        setImportState('SUCCESS');
        setImportMessage('This project is already here.');
        await onAlreadyPresent?.();
        return;
      }
      inputBytes.current = null;
      if (result.status === 'CONFLICT') setImportState('CONFLICT');
      else setImportState('ERROR');
      setImportMessage(
        result.status === 'CONFLICT'
          ? result.collision === 'SAME_PROJECT_DIFFERENT_DIGEST'
            ? 'A different version of this project is already saved here. Review the saved project before replacing it.'
            : 'Another project is already saved here. Open that project or choose a different file.'
          : result.status === 'STORAGE_ERROR'
            ? "Reticle couldn't open this project on this device. Check browser storage and try again."
            : portableProjectImportError(result.error ?? result.errors?.join(' '))
      );
    } catch {
      inputBytes.current = null;
      setImportState('ERROR');
      setImportMessage(
        "Reticle couldn't open this project on this device. Try again or choose another file."
      );
    }
  }

  async function savePortableProject(): Promise<void> {
    if (!spec) return;
    setSaveBusy(true);
    setSaveMessage(null);
    setSaveDetails(null);
    try {
      const result = await exportReticleContainer(spec, sourceStore);
      if (result.status !== 'COMPLETE' || !result.containerBytes || !result.logicalBundle) {
        setSaveMessage(portableProjectExportError(result.status, result.error));
        return;
      }
      downloadPortableProject(result.containerBytes, spec.project.name);
      setSaveMessage('Portable project ready.');
      setSaveDetails({
        containerSha256: result.containerSha256 ?? '',
        canonicalDigest: result.logicalBundle.manifest.canonicalDigest,
        sourceCount: result.logicalBundle.sources.length,
        totalSourceBytes: totalSourceBytes(result),
      });
    } catch {
      setSaveMessage(
        "Reticle couldn't read every reference file. Add any missing originals and try again."
      );
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {hasSaveAction && spec && (
        <section className="reticle-card space-y-4 p-5" aria-labelledby="portable-save-title">
          <div>
            <p className="reticle-label">Portable project</p>
            <h2 id="portable-save-title" className="mt-2 text-2xl font-semibold text-primary">
              Save your project
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Save the project together with the reference files currently stored with it.
            </p>
            <p className="mt-2 text-sm text-foreground">
              A portable project includes copies of the references and files stored with this
              project.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void savePortableProject()}
            disabled={saveBusy}
            className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveBusy ? 'Preparing portable project…' : 'Save portable project'}
          </button>
          {saveMessage && (
            <p
              role={saveMessage === 'Portable project ready.' ? 'status' : 'alert'}
              className={`border p-3 text-sm ${saveMessage === 'Portable project ready.' ? 'border-primary/30 text-foreground' : 'border-destructive/30 text-destructive'}`}
            >
              {saveMessage}
            </p>
          )}
          {saveDetails && (
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Technical details</summary>
              <div className="mt-2 space-y-1">
                <p>Sources: {saveDetails.sourceCount}</p>
                <p>Total evidence bytes: {saveDetails.totalSourceBytes}</p>
                <p>Container SHA-256: {saveDetails.containerSha256}</p>
                <p>Canonical ProjectSpec digest: {saveDetails.canonicalDigest}</p>
              </div>
            </details>
          )}
        </section>
      )}

      {showOpen && (
        <section className="reticle-card space-y-4 p-5" aria-labelledby="portable-open-title">
          <div>
            <p className="reticle-label">Portable project file</p>
            <h2 id="portable-open-title" className="mt-2 text-2xl font-semibold text-primary">
              Open portable project
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Open a saved project together with the references included in the file. Reticle checks
              it before opening anything.
            </p>
          </div>
          <label className="hal-button inline-flex cursor-pointer text-xs">
            Choose portable project file
            <input
              type="file"
              accept=".reticle,application/vnd.reticle.project"
              onChange={(event) => void selectPortableProject(event)}
              disabled={importState === 'READING' || importState === 'IMPORTING'}
              className="hidden"
              aria-label="Choose portable project file"
            />
          </label>

          {importState === 'READING' && (
            <p role="status" className="text-sm text-muted-foreground">
              Checking portable project…
            </p>
          )}
          {preview && (importState === 'VALIDATED' || importState === 'IMPORTING') && (
            <div className="border border-border p-4" aria-labelledby="portable-review-title">
              <p id="portable-review-title" className="text-sm font-semibold text-primary">
                Review this project before opening it
              </p>
              <dl className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
                <div>
                  <dt className="text-xs uppercase tracking-wide">Project</dt>
                  <dd className="mt-1 text-foreground">{preview.projectName}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide">Type</dt>
                  <dd className="mt-1 text-foreground">{projectTypeLabel(preview.projectType)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide">Included references</dt>
                  <dd className="mt-1 text-foreground">
                    {preview.sourceCount} {preview.sourceCount === 1 ? 'file' : 'files'} ·{' '}
                    {preview.evidenceCount} {preview.evidenceCount === 1 ? 'record' : 'records'}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-sm text-muted-foreground">
                Reticle will open this project and store its included references on this device.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void openPortableProject()}
                  disabled={importState !== 'VALIDATED'}
                  className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {importState === 'IMPORTING' ? 'Opening portable project…' : 'Open this project'}
                </button>
                <button type="button" onClick={clearImportState} className="hal-button text-xs">
                  Choose another file
                </button>
              </div>
            </div>
          )}
          {(importState === 'ERROR' || importState === 'CONFLICT') && importMessage && (
            <div role="alert" className="border border-destructive/30 p-4 text-sm text-destructive">
              <p>{importMessage}</p>
              <button type="button" onClick={clearImportState} className="hal-button mt-3 text-xs">
                Choose another file
              </button>
            </div>
          )}
          {importState === 'SUCCESS' && importMessage && (
            <p role="status" className="border border-primary/30 p-4 text-sm text-foreground">
              {importMessage}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
