import { normalizeProjectSpec, stableStringify, type ProjectSpec } from '@project-spec';
import type { PortableBundleExportStatus, PortableProjectSpecStore } from '@portable-bundle';
import { LOCAL_SPEC_KEY, loadPhoenixSpec } from './phoenixStorage';

export interface PortableProjectPreview {
  projectName: string;
  projectType: ProjectSpec['project']['type'];
  evidenceCount: number;
  sourceCount: number;
  requirementCount: number;
  containerSha256: string;
}

export type PortableProjectImportState =
  'IDLE' | 'READING' | 'VALIDATED' | 'IMPORTING' | 'SUCCESS' | 'ERROR' | 'CONFLICT';

/** The one-project local workspace adapter used by the C5A importer. */
export const localPortableProjectSpecStore: PortableProjectSpecStore = {
  async getProjectSpec(): Promise<ProjectSpec | null> {
    const saved = loadPhoenixSpec();
    if (saved.error) throw new Error(saved.error);
    return saved.spec;
  },

  async putProjectSpec(spec: ProjectSpec): Promise<void> {
    localStorage.setItem(LOCAL_SPEC_KEY, stableStringify(normalizeProjectSpec(spec)));
  },
};

/**
 * Convert a user-facing project name into a stable, bounded download name.
 * This is presentation metadata only and is never part of ProjectSpec or the
 * logical/physical bundle identity.
 */
export function portableProjectFilename(projectName: string): string {
  let normalized = projectName.trim();
  try {
    normalized = normalized.normalize('NFKD');
  } catch {
    // Older runtimes may not expose Unicode normalization; ASCII fallback is deterministic.
  }
  const safe = normalized
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${safe || 'reticle-project'}.reticle`;
}

export function portablePreviewFromBundle(
  projectSpec: ProjectSpec,
  sourceCount: number,
  containerSha256: string
): PortableProjectPreview {
  return {
    projectName: projectSpec.project.name,
    projectType: projectSpec.project.type,
    evidenceCount: projectSpec.evidence.length,
    sourceCount,
    requirementCount: projectSpec.requirements.length,
    containerSha256,
  };
}

export function portableProjectImportError(error: string | undefined): string {
  const detail = error?.toLowerCase() ?? '';
  if (detail.includes('unsupported') || detail.includes('version')) {
    return "This portable project uses a newer format that this version of Reticle doesn't support.";
  }
  if (detail.includes('source') && (detail.includes('missing') || detail.includes('closure'))) {
    return 'This portable project appears to be incomplete.';
  }
  if (
    detail.includes('hash') ||
    detail.includes('digest') ||
    detail.includes('crc') ||
    detail.includes('tamper') ||
    detail.includes('canonical')
  ) {
    return 'This portable project appears to have been changed or damaged.';
  }
  return "This isn't a valid Reticle project file.";
}

export function portableProjectExportError(
  status: PortableBundleExportStatus,
  error?: string
): string {
  if (status === 'INCOMPLETE') {
    return 'One of this project’s original evidence files is not available on this device.';
  }
  if (status === 'STORAGE_ERROR') {
    return "Reticle couldn't read all of the evidence needed for a portable project.";
  }
  return error
    ? 'Reticle could not prepare this portable project. Review the evidence and try again.'
    : 'Reticle could not prepare this portable project.';
}
