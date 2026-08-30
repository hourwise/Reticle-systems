import type { TechnologyDecision } from '@project-spec';

interface TechnologyDecisionCardProps {
  decision: TechnologyDecision;
  onAccept?: () => void;
  onReject?: () => void;
  onAlternative?: (name: string) => void;
  onRegenerate?: () => void;
  onChangePreference?: () => void;
}

function stateLabel(decision: TechnologyDecision): string {
  if (decision.status === 'USER_CONFIRMED') {
    return decision.userDecision?.type === 'ACCEPT_ALTERNATIVE'
      ? 'ALTERNATIVE_ACCEPTED'
      : 'ACCEPTED';
  }
  if (decision.status === 'REJECTED') return 'REJECTED';
  if (decision.status === 'RECOMMENDED_NOT_ACCEPTED') return 'RECOMMENDED — NOT YET ACCEPTED';
  return 'UNRESOLVED';
}

export default function TechnologyDecisionCard({
  decision,
  onAccept,
  onReject,
  onAlternative,
  onRegenerate,
  onChangePreference,
}: TechnologyDecisionCardProps) {
  const interactive = Boolean(
    onAccept || onReject || onAlternative || onRegenerate || onChangePreference
  );
  return (
    <section className="reticle-card relative overflow-hidden p-6" aria-label="Technology decision">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="reticle-label">Technology recommendation</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-primary">
            {decision.selected ?? 'No eligible technology'}
          </h2>
        </div>
        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold tracking-wide ${decision.status === 'USER_CONFIRMED' ? 'border-green-400/50 text-green-400' : decision.status === 'REJECTED' ? 'border-destructive/50 text-destructive' : 'border-border text-muted-foreground'}`}
        >
          {stateLabel(decision)}
        </span>
      </div>
      {decision.status === 'USER_CONFIRMED' && (
        <p className="reticle-mono mt-3 text-xs text-green-400">Accepted by user</p>
      )}
      <div className="mt-5 rounded bg-muted p-4">
        <p className="reticle-label">Explainable reasoning</p>
        <ul className="mt-2 space-y-1 text-sm leading-6">
          {decision.reasons.map((reason) => (
            <li key={reason}>• {reason}</li>
          ))}
        </ul>
      </div>
      <details className="mt-4 text-xs text-muted-foreground">
        <summary className="cursor-pointer">Technical details</summary>
        <div className="mt-2 flex flex-wrap gap-3">
          <span className="reticle-mono">Ruleset {decision.rulesetVersion}</span>
          <span className="reticle-mono">Catalogue {decision.catalogueVersion}</span>
          <span className="reticle-mono">Decision {decision.id}</span>
        </div>
      </details>
      {interactive && (
        <div className="mt-5 flex flex-wrap gap-3">
          {onAccept && decision.selected && decision.status !== 'USER_CONFIRMED' && (
            <button onClick={onAccept} className="reticle-primary-action text-xs">
              Use this
            </button>
          )}
          {onReject && decision.status !== 'REJECTED' && decision.status !== 'USER_CONFIRMED' && (
            <button onClick={onReject} className="hal-button text-xs">
              Show alternatives
            </button>
          )}
          {onChangePreference && (
            <button onClick={onChangePreference} className="hal-button text-xs">
              I want to choose myself
            </button>
          )}
          {onRegenerate && (
            <button onClick={onRegenerate} className="hal-button text-xs">
              REGENERATE
            </button>
          )}
        </div>
      )}
      {decision.status === 'REJECTED' && onAlternative && decision.alternatives.length > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="reticle-label">Choose an alternative</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {decision.alternatives.map((alternative) => (
              <button
                key={alternative.name}
                onClick={() => onAlternative(alternative.name)}
                className="hal-button text-xs"
              >
                ACCEPT {alternative.name} · {alternative.score}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
