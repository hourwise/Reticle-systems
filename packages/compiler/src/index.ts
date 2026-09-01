import {
  normalizeProjectSpec,
  stableStringify,
  type Conflict,
  type EvidenceCitation,
  type EvidenceItem,
  type ProjectSpec,
  type Requirement,
  type TechnologyDecision,
} from '../../project-spec/src/index';
import { lintProjectSpec } from '../../readiness/src/index';

export interface CompiledProject {
  spec: ProjectSpec;
  files: Record<string, string>;
}

function markdownList(values: string[], empty = '_None recorded._'): string {
  return values.length > 0 ? values.map((value) => `- ${value}`).join('\n') : empty;
}

function citationLabel(citation: EvidenceCitation): string {
  if (citation.kind === 'TEXT_RANGE') {
    return `${citation.evidenceId} · lines ${citation.startLine}-${citation.endLine} · offsets ${citation.startOffset}-${citation.endOffset}`;
  }
  if (citation.kind === 'IMAGE_FACT') {
    return `${citation.evidenceId} · observed colour ${citation.value}`;
  }
  return `${citation.evidenceId} · whole evidence item`;
}

function provenanceLabel(sourceCitations: EvidenceCitation[] | undefined): string {
  return sourceCitations?.length
    ? `\n  - Provenance: ${sourceCitations.map(citationLabel).join('; ')}`
    : '';
}

function requirementLine(requirement: Requirement): string {
  const criteria =
    requirement.acceptanceCriteria.length > 0
      ? requirement.acceptanceCriteria
          .map((criterion) => `${criterion.status}: ${criterion.text}`)
          .join('; ')
      : 'No acceptance criteria recorded.';
  return `- **${requirement.id}** — [${requirement.priority}] ${requirement.text} _(${requirement.lifecycle})_\n  - Acceptance: ${criteria}${provenanceLabel(requirement.sourceCitations)}`;
}

function technologyLine(decision: TechnologyDecision): string {
  const selected = decision.selected ?? 'No eligible technology';
  const alternatives =
    decision.alternatives.length > 0
      ? decision.alternatives
          .map((alternative) => `${alternative.name} (${alternative.score})`)
          .join(', ')
      : 'None';
  return `- **${decision.id}** — ${decision.area}: **${selected}**${decision.score === null ? '' : ` (${decision.score}/100)`} — ${decision.status}\n  - Why: ${decision.reasons.join('; ')}\n  - Alternatives: ${alternatives}`;
}

function conflictLine(conflict: Conflict): string {
  return `- **${conflict.id}** — ${conflict.message} (${conflict.blocking ? 'BLOCKING' : 'NON-BLOCKING'})`;
}

function evidenceLine(evidence: EvidenceItem): string {
  const classifications =
    evidence.classifications.length > 0
      ? evidence.classifications
          .map(
            (item) =>
              `${item.classification}${item.areas.length > 0 ? `: ${item.areas.join(', ')}` : ''}`
          )
          .join('; ')
      : 'UNCLASSIFIED';
  const relationships = evidence.relationships.length
    ? ` — used by ${evidence.relationships.join(', ')}`
    : '';
  return `- **${evidence.id}** — ${evidence.type} — ${evidence.source} — hash \`${evidence.hash}\` — ${classifications}${relationships}`;
}

function projectBible(spec: ProjectSpec): string {
  const readiness = lintProjectSpec(spec);
  return `# ${spec.project.name}\n\n## Project Bible\n\n- ProjectSpec: \`${spec.project.id}\`\n- Schema: ${spec.schemaVersion}\n- Profile: ${spec.project.type}\n- Readiness: ${readiness.status}\n\n## Purpose\n\n${spec.project.summary || '_Not defined._'}\n\n## Goals\n\n${markdownList(spec.goals.map((goal) => goal.text))}\n\n## Audience\n\n${markdownList(spec.audience.map((item) => item.text))}\n\n## Structure\n\n${markdownList(spec.structure.pages.map((page) => `${page.name} (${page.route}) — ${page.purpose}`))}\n\n## Target platforms\n\n${markdownList(spec.structure.targetPlatforms)}\n\n## Visual direction\n\n${markdownList(spec.visual.direction.map((item) => `${item.text}${provenanceLabel(item.sourceCitations)}`))}\n\n## Project notes\n\n${markdownList((spec.projectNotes ?? []).map((note) => `${note.text}${provenanceLabel(note.sourceCitations)}`))}\n\n## Behaviour\n\n${markdownList(spec.behaviour.flows.map((flow) => `${flow.name}: ${flow.steps.join(' → ')}`))}\n\n## Authority boundary\n\nThis document is compiled from the canonical ProjectSpec. It does not add requirements. User-confirmed items are authoritative; recommendations and extracted evidence remain labelled.\n`;
}

function buildPlan(spec: ProjectSpec): string {
  const requirements = [...spec.requirements].sort((left, right) =>
    left.id.localeCompare(right.id)
  );
  const groups = [...new Set(requirements.map((requirement) => requirement.category))].sort();
  const sections = groups.map((category) => {
    const items = requirements.filter((requirement) => requirement.category === category);
    return `## ${category}\n\n${items.map((requirement) => `1. ${requirement.text} — trace ${requirement.id}`).join('\n')}`;
  });
  return `# ${spec.project.name} — Build Plan\n\n## Execution rules\n\n1. Implement only the approved ProjectSpec.\n2. Resolve blocking readiness issues before implementation begins.\n3. Keep each implementation slice traceable to a requirement ID.\n4. Report newly discovered decisions instead of inventing behaviour.\n\n${sections.length > 0 ? sections.join('\n\n') : '_No requirements have been captured yet._'}\n`;
}

function agents(spec: ProjectSpec): string {
  const mustIds = spec.requirements
    .filter((requirement) => requirement.priority === 'MUST')
    .map((requirement) => requirement.id)
    .sort();
  return `# Agent Instructions — ${spec.project.name}\n\n## Authority\n\n- Treat \`project-spec.json\` and its ProjectSpec IDs as authoritative.\n- Do not invent requirements, pages, flows, technologies, or acceptance criteria.\n- Do not replace accepted technologies without updating the corresponding technology decision.\n- If implementation reveals an unresolved design decision, stop that slice and report the relevant ProjectSpec gap.\n- Every implemented MUST requirement should be traceable to its requirement ID.\n\n## MUST requirement IDs\n\n${markdownList(mustIds)}\n\n## Current profile\n\n${spec.project.type}\n`;
}

function requirementsMarkdown(spec: ProjectSpec): string {
  return `# Requirements — ${spec.project.name}\n\n${markdownList(spec.requirements.map(requirementLine))}\n`;
}

function technologyMarkdown(spec: ProjectSpec): string {
  return `# Technology Decisions — ${spec.project.name}\n\n${markdownList(spec.technologyDecisions.map(technologyLine))}\n\nRecommendations are not authoritative until explicitly accepted by the user.\n`;
}

function unresolvedMarkdown(spec: ProjectSpec): string {
  const report = lintProjectSpec(spec);
  return `# Unresolved Items — ${spec.project.name}\n\n## Readiness\n\n- Status: ${report.status}\n- Blocking issues: ${report.blockingIssues.length}\n\n## Items\n\n${markdownList(report.unresolved.map((item) => `**${item.id}** — ${item.prompt} (${item.blocking ? 'BLOCKING' : 'NON-BLOCKING'})`))}\n\n## Conflicts\n\n${markdownList(report.conflicts.map(conflictLine))}\n`;
}

function evidenceMarkdown(spec: ProjectSpec): string {
  return `# Evidence Register — ${spec.project.name}\n\n${markdownList(spec.evidence.map(evidenceLine))}\n\nEvidence extraction is not an authoritative requirement unless the user explicitly confirms the resulting decision.\n`;
}

export function compileProject(input: ProjectSpec): CompiledProject {
  const spec = normalizeProjectSpec(input);
  return {
    spec,
    files: {
      'project-spec.json': stableStringify(spec),
      'project-bible.md': projectBible(spec),
      'build-plan.md': buildPlan(spec),
      'agents.md': agents(spec),
      'requirements.md': requirementsMarkdown(spec),
      'technology-decisions.md': technologyMarkdown(spec),
      'unresolved.md': unresolvedMarkdown(spec),
      'evidence-register.md': evidenceMarkdown(spec),
    },
  };
}
