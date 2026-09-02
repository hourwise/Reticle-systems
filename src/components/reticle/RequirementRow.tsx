import type { Requirement } from '@project-spec';

const PRIORITY_LABELS: Record<Requirement['priority'], string> = {
  MUST: 'Essential',
  SHOULD: 'Important',
  COULD: 'Nice to have',
  WONT: 'Out of scope',
};

interface RequirementRowProps {
  requirement: Requirement;
  showControls?: boolean;
  children?: React.ReactNode;
}

export default function RequirementRow({
  requirement,
  showControls = false,
  children,
}: RequirementRowProps) {
  const criterionConfirmed =
    requirement.acceptanceCriteria.length > 0 &&
    requirement.acceptanceCriteria.every((criterion) => criterion.status === 'CONFIRMED');
  return (
    <article className="reticle-card relative overflow-hidden p-5">
      <div className="absolute inset-y-0 left-0 w-1 bg-primary" aria-hidden="true" />
      <div className="pl-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-muted px-2 py-1 text-xs font-semibold">
              {PRIORITY_LABELS[requirement.priority]}
            </span>
            <span
              className={`text-xs font-semibold ${requirement.lifecycle === 'CONFIRMED' ? 'text-green-400' : 'text-yellow-400'}`}
            >
              {requirement.lifecycle === 'CONFIRMED' ? 'Confirmed' : 'Needs your confirmation'}
            </span>
          </div>
        </div>
        <p className="mt-4 text-base leading-7 text-foreground">{requirement.text}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>
            How we’ll check it: {criterionConfirmed ? 'Confirmed' : 'Needs your confirmation'}
          </span>
        </div>
        <details className="mt-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer">Technical details</summary>
          <p className="mt-2">
            Requirement ID: {requirement.entityId} · Revision {requirement.revision}
            <br />
            Source:{' '}
            {requirement.sourceIds.length > 0 ? requirement.sourceIds.join(', ') : 'user stated'}
          </p>
        </details>
        {showControls && children}
      </div>
    </article>
  );
}
