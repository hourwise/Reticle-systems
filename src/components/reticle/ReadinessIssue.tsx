import type { ReadinessCheck } from '@readiness';

export default function ReadinessIssue({ issue }: { issue: ReadinessCheck }) {
  return (
    <li className="reticle-card border-l-4 border-l-destructive p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="reticle-mono text-xs text-destructive">{issue.id}</span>
        <span className="text-xs font-semibold text-destructive">{issue.status}</span>
      </div>
      <p className="mt-2 font-semibold text-foreground">{issue.label}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{issue.message}</p>
      {issue.relatedIds.length > 0 && (
        <p className="reticle-mono mt-3 text-xs text-muted-foreground">
          Related: {issue.relatedIds.join(', ')}
        </p>
      )}
    </li>
  );
}
