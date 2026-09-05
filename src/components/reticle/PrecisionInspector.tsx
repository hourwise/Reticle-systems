import { History, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProjectSpec } from '@project-spec';
import type { ReadinessReport } from '@readiness';

interface PrecisionInspectorProps {
  spec: ProjectSpec;
  report: ReadinessReport;
}

function statusLabel(status: ReadinessReport['status']): string {
  const labels: Record<ReadinessReport['status'], string> = {
    DRAFT: 'Getting started',
    INCOMPLETE: 'Choices still needed',
    NEEDS_DECISIONS: 'Choices still needed',
    CONFLICTING: 'Choices conflict',
    READY_TO_BUILD: 'Ready to build',
  };
  return labels[status];
}

export default function PrecisionInspector({ spec, report }: PrecisionInspectorProps) {
  const confirmedRequirements = spec.requirements.filter(
    (requirement) => requirement.lifecycle === 'CONFIRMED'
  ).length;
  const mustCriteriaMissing = spec.requirements.filter(
    (requirement) =>
      requirement.priority === 'MUST' &&
      (requirement.acceptanceCriteria.length === 0 ||
        requirement.acceptanceCriteria.some((criterion) => criterion.status !== 'CONFIRMED'))
  ).length;
  const recentTechnology = spec.technologyDecisions.find(
    (decision) => decision.status === 'USER_CONFIRMED'
  );

  return (
    <aside
      className="reticle-card h-fit overflow-hidden lg:sticky lg:top-24"
      aria-label="Project summary"
    >
      <div className="border-b border-border px-6 py-5">
        <p className="reticle-label">Project workspace</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-primary">Project summary</h2>
      </div>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <span className="reticle-label">Where things stand</span>
          <span
            className={`rounded px-3 py-1.5 text-xs font-semibold tracking-wide ${
              report.status === 'READY_TO_BUILD'
                ? 'bg-primary text-primary-foreground'
                : report.status === 'CONFLICTING'
                  ? 'bg-destructive text-destructive-foreground'
                  : 'bg-muted text-foreground'
            }`}
          >
            {statusLabel(report.status)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="reticle-card p-4">
            <p className="text-3xl font-medium text-primary">{confirmedRequirements}</p>
            <p className="reticle-label mt-1">Confirmed</p>
          </div>
          <div className="reticle-card p-4">
            <p className="text-3xl font-medium text-foreground">{report.blockingIssues.length}</p>
            <p className="reticle-label mt-1">Choices left</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="reticle-label">Conflicts</p>
            <p className="mt-1 font-semibold">{report.conflicts.length}</p>
          </div>
          <div>
            <p className="reticle-label">Checks to confirm</p>
            <p className="mt-1 font-semibold">{mustCriteriaMissing}</p>
          </div>
        </div>
        <div className="border-t border-border pt-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <History size={16} aria-hidden="true" />
            <span>Recent decision</span>
          </div>
          <div className="mt-3 rounded bg-muted p-4 text-sm">
            {recentTechnology ? (
              <>
                <p className="font-semibold">{recentTechnology.selected}</p>
                <p className="mt-2 text-xs text-muted-foreground">Chosen by you</p>
              </>
            ) : (
              <p className="text-muted-foreground">No confirmed decision yet.</p>
            )}
          </div>
        </div>
        {report.conflicts.length > 0 && (
          <div className="flex gap-3 border-t border-border pt-5 text-sm text-destructive">
            <ShieldAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              {report.conflicts.length} choice(s) do not fit together. Review them before moving on.
            </p>
          </div>
        )}
        <Link to="/evidence" className="hal-button block w-full text-center text-xs">
          Review references
        </Link>
      </div>
    </aside>
  );
}
