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
    return 'This project was saved by a newer version of Reticle. Update Reticle, then try again.';
  }
  if (detail.includes('source') && (detail.includes('missing') || detail.includes('closure'))) {
    return 'This project file is incomplete. Choose the original file or save it again.';
  }
  if (
    detail.includes('hash') ||
    detail.includes('digest') ||
    detail.includes('crc') ||
    detail.includes('tamper') ||
    detail.includes('canonical')
  ) {
    return 'This project file has changed or is damaged. Choose the original file or save it again.';
  }
  return "This isn't a valid Reticle project file. Choose another file.";
}

export function portableProjectExportError(
  status: PortableBundleExportStatus,
  error?: string
): string {
  if (status === 'INCOMPLETE') {
    return 'One original reference file is missing. Add it again, then save the portable project.';
  }
  if (status === 'STORAGE_ERROR') {
    return "Reticle couldn't read every reference file. Add any missing originals and try again.";
  }
  return error
    ? 'Reticle could not save this portable project. Review the references and try again.'
    : 'Reticle could not save this portable project. Try again.';
}
