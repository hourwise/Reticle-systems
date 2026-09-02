import { useMemo } from 'react';
import AppShell from '@components/reticle/AppShell';
import RequirementRow from '@components/reticle/RequirementRow';
import PhoenixNoProject from './PhoenixNoProject';
import { loadPhoenixSpec } from '@/lib/phoenixStorage';
import { getProfileDefinition } from '@profiles';

export default function PhoenixRequirements() {
  const saved = useMemo(() => loadPhoenixSpec(), []);
  if (!saved.spec) {
    return (
      <PhoenixNoProject
        title="Requirements"
        description="Create or resume a local project to review its requirement ledger."
      />
    );
  }
  return (
    <AppShell>
      <div className="reticle-container py-12 sm:py-16">
        <header className="border-b border-border pb-8">
          <p className="reticle-label">
            {saved.spec.project.name} · {getProfileDefinition(saved.spec.project.type).label}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-primary">Requirements</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            A traceable requirement ledger with stable identity, priority, wording, source, and
            acceptance-criterion state.
          </p>
        </header>
        {saved.error && (
          <p
            role="alert"
            className="mt-6 border border-destructive/40 p-4 text-sm text-destructive"
          >
            {saved.error}
          </p>
        )}
        <main className="mt-8 space-y-4">
          {saved.spec.requirements.length === 0 ? (
            <div className="reticle-card p-10 text-center text-muted-foreground">
              No requirements captured yet.
            </div>
          ) : (
            saved.spec.requirements.map((requirement) => (
              <RequirementRow key={requirement.id} requirement={requirement} />
            ))
          )}
        </main>
      </div>
    </AppShell>
  );
}
