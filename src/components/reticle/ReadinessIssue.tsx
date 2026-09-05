import type { ReadinessCheck } from '@readiness';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';

export default function ReadinessIssue({ issue }: { issue: ReadinessCheck }) {
  return (
    <li className="reticle-card border-l-4 border-l-destructive p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-xs font-semibold text-destructive">Needs attention</span>
      </div>
      <p className="mt-2 font-semibold text-foreground">{humanReadinessTitle(issue)}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{humanReadinessMessage(issue)}</p>
      <details className="mt-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer">Technical details</summary>
        <p className="mt-2">
          ID: {issue.id}
          <br />
          Status: {issue.status}
          <br />
          {issue.label}: {issue.message}
        </p>
        {issue.relatedIds.length > 0 && (
          <p className="mt-2">Related: {issue.relatedIds.join(', ')}</p>
        )}
      </details>
    </li>
  );
}
