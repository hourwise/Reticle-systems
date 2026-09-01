import {
  normalizeProjectSpec,
  stableStringify,
  type EvidenceCitation,
  type ProjectSpec,
} from '../../../project-spec/src/index';

export interface SpecKitExport {
  files: Record<string, string>;
}

function citationLabel(citation: EvidenceCitation): string {
  if (citation.kind === 'TEXT_RANGE') {
    return `${citation.evidenceId} lines ${citation.startLine}-${citation.endLine} offsets ${citation.startOffset}-${citation.endOffset}`;
  }
  if (citation.kind === 'IMAGE_FACT') {
    return `${citation.evidenceId} observed colour ${citation.value}`;
  }
  return `${citation.evidenceId} whole evidence item`;
}

/**
 * Minimal deterministic GitHub Spec Kit-compatible handoff.
 *
 * This exporter is deliberately a view over ProjectSpec; it cannot add
 * semantic requirements that are absent from the canonical model.
 */
export function exportSpecKit(spec: ProjectSpec): SpecKitExport {
  const canonical = normalizeProjectSpec(spec);
  const requirementLines = canonical.requirements
    .map(
      (requirement) =>
        `${requirement.id}: ${requirement.text} [${requirement.priority}/${requirement.lifecycle}]${requirement.sourceCitations?.length ? ` — source ${requirement.sourceCitations.map(citationLabel).join('; ')}` : ''}`
    )
    .map((line) => `- ${line}`)
    .join('\n');
  const technologyLines = canonical.technologyDecisions
    .map(
      (decision) => `- ${decision.area}: ${decision.selected ?? 'unresolved'} [${decision.status}]`
    )
    .join('\n');
  return {
    files: {
      'constitution.md': `# ${canonical.project.name} Constitution\n\n- ProjectSpec ID: ${canonical.project.id}\n- Profile: ${canonical.project.type}\n- Rule: ProjectSpec is authoritative.\n- Rule: Do not invent requirements.\n`,
      'spec.md': `# ${canonical.project.name}\n\n${canonical.project.summary}\n\n## Goals\n\n${canonical.goals.map((goal) => `- ${goal.text}`).join('\n')}\n\n## Platforms\n\n${canonical.structure.targetPlatforms.map((platform) => `- ${platform}`).join('\n')}\n`,
      'requirements.md': `# Requirements\n\n${requirementLines || '_None recorded._'}\n`,
      'technology.md': `# Technology decisions\n\n${technologyLines || '_None recorded._'}\n`,
      'project-spec.json': stableStringify(canonical),
    },
  };
}
