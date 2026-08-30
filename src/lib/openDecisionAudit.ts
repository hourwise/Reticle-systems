import type { UnresolvedItem, ProjectSpec } from '@project-spec';
import { questionApplies, type QuestionDefinition } from '@question-engine';
import type { ReadinessReport } from '@readiness';

export interface OpenDecisionAuditEntry {
  item: UnresolvedItem;
  sourceQuestionId?: string;
  answer?: unknown;
  applicable: boolean;
  blocking: boolean;
  optional: boolean;
  stale: boolean;
  duplicate: boolean;
}

export interface OpenDecisionAudit {
  entries: OpenDecisionAuditEntry[];
  current: OpenDecisionAuditEntry[];
  blocking: OpenDecisionAuditEntry[];
}

function decisionKey(item: UnresolvedItem): string {
  return `${item.category}|${[...item.sourceIds].sort().join('|')}|${item.prompt}`;
}

/**
 * Audit unresolved work against the current profile answers. This is a read-only
 * presentation helper: the linter remains the semantic authority, while this
 * makes applicability, optionality, and stale/duplicate filtering explicit.
 */
export function auditOpenDecisions(
  spec: ProjectSpec,
  report: ReadinessReport,
  definitions: QuestionDefinition[]
): OpenDecisionAudit {
  const seen = new Set<string>();
  const entries = report.unresolved.map((item) => {
    const question = definitions.find((candidate) => item.sourceIds.includes(candidate.id));
    const applicable = question
      ? questionApplies(question, spec.profile.answers, spec.project.type)
      : item.relatedIds.some((id) =>
          spec.requirements.some((requirement) => requirement.id === id)
        );
    const stale =
      item.status === 'SUPERSEDED' ||
      item.authority === 'SUPERSEDED' ||
      (question ? !applicable : item.category === 'REQUIREMENT' && !applicable);
    const optional = question ? !question.required : !item.blocking;
    const key = decisionKey(item);
    const duplicate = seen.has(key);
    seen.add(key);
    return {
      item,
      sourceQuestionId: question?.id,
      answer: question ? spec.profile.answers[question.id] : undefined,
      applicable,
      blocking: item.blocking && applicable && !optional,
      optional,
      stale,
      duplicate,
    };
  });
  const current = entries.filter((entry) => !entry.stale && !entry.duplicate);
  return {
    entries,
    current,
    blocking: current.filter((entry) => entry.blocking),
  };
}
