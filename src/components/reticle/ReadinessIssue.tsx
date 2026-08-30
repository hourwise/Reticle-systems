import type { ReadinessCheck } from '@readiness';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';

export default function ReadinessIssue({ issue }: { issue: ReadinessCheck }) {
  return (
    <li className="reticle-card border-l-4 border-l-destructive p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="reticle-mono text-xs text-destructive">{issue.id}</span>
        <span className="text-xs font-semibold text-destructive">{issue.status}</span>
      </div>
      <p className="mt-2 font-semibold text-foreground">{humanReadinessTitle(issue)}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{humanReadinessMessage(issue)}</p>
      <details className="mt-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer">Technical detail</summary>
        <p className="mt-2">
          {issue.label}: {issue.message}
        </p>
      </details>
      {issue.relatedIds.length > 0 && (
        <p className="reticle-mono mt-3 text-xs text-muted-foreground">
          Related: {issue.relatedIds.join(', ')}
        </p>
      )}
    </li>
  );
}
