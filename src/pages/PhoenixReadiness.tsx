import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '@components/reticle/AppShell';
import ExportCard from '@components/reticle/ExportCard';
import PrecisionInspector from '@components/reticle/PrecisionInspector';
import RequirementRow from '@components/reticle/RequirementRow';
import TechnologyDecisionCard from '@components/reticle/TechnologyDecisionCard';
import PhoenixNoProject from './PhoenixNoProject';
import { loadPhoenixSpec } from '@/lib/phoenixStorage';
import { downloadPhoenixFile } from '@/lib/phoenixDownload';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';
import { compileProject } from '@compiler';
import { lintProjectSpec } from '@readiness';

const EXPORT_DESCRIPTIONS: Record<string, string> = {
  'project-spec.json': 'Machine-readable project definition.',
  'project-bible.md': 'Complete project context.',
  'build-plan.md': 'Milestones and phasing.',
  'agents.md': 'Implementation handoff.',
  'requirements.md': 'Requirement ledger.',
  'technology-decisions.md': 'Explainable choices.',
  'unresolved.md': 'Open decisions.',
  'evidence-register.md': 'Reference provenance.',
};

export default function PhoenixReadiness() {
  const saved = useMemo(() => loadPhoenixSpec(), []);
  if (!saved.spec) {
    return (
      <PhoenixNoProject
        title="Project Readiness"
        description="Create or resume a local project to inspect deterministic readiness and exports."
      />
    );
  }
  const report = lintProjectSpec(saved.spec);
  const compiled = compileProject(saved.spec);
  const blockingIssues = report.blockingIssues.filter(
    (issue, index, issues) => issues.findIndex((candidate) => candidate.id === issue.id) === index
  );
  return (
    <AppShell>
      <div className="reticle-container py-12 sm:py-16">
        <header className="border-b border-border pb-8">
          <p className="reticle-label">{saved.spec.project.name}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-primary">
            {report.status === 'READY_TO_BUILD' ? 'Ready to build' : 'Almost ready'}
          </h1>
          <p className="mt-3 max-w-3xl text-lg leading-8 text-muted-foreground">
            Here are the few things that still need your attention before this becomes a build
            target.
          </p>
          <details className="mt-4 text-xs text-muted-foreground">
            <summary className="cursor-pointer">Technical details</summary>
            <p className="mt-2">ProjectSpec ID: {saved.spec.project.id}</p>
          </details>
        </header>
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <main className="min-w-0 space-y-8">
            {blockingIssues.length > 0 ? (
              <section aria-labelledby="readiness-blockers">
                <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-border pb-3">
                  <h2 id="readiness-blockers" className="text-2xl font-semibold text-primary">
                    {blockingIssues.length === 1
                      ? '1 thing still needs your attention'
                      : `${blockingIssues.length} things still need your attention`}
                  </h2>
                  <span className="reticle-label">What to review</span>
                </div>
                <ul className="space-y-3">
                  {blockingIssues.slice(0, 6).map((issue) => (
                    <li key={issue.id} className="reticle-card border-l-4 border-l-destructive p-4">
                      <p className="font-semibold text-foreground">{humanReadinessTitle(issue)}</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {humanReadinessMessage(issue)}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <section className="reticle-card border-l-4 border-l-primary p-4">
                <p className="font-semibold text-foreground">Everything important is in place.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  The definition is ready for the next build step.
                </p>
              </section>
            )}
            <details className="border border-border p-5">
              <summary className="cursor-pointer text-sm font-semibold text-primary">
                See technical checks
              </summary>
              <div className="mt-5 space-y-8">
                <section aria-labelledby="readiness-requirements">
                  <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-border pb-3">
                    <h2 id="readiness-requirements" className="text-2xl font-semibold text-primary">
                      What Reticle understood
                    </h2>
                    <Link
                      to="/requirements"
                      className="text-sm font-semibold text-primary hover:underline"
                    >
                      View ledger
                    </Link>
                  </div>
                  <div className="space-y-4">
                    {saved.spec.requirements.slice(0, 5).map((requirement) => (
                      <RequirementRow key={requirement.id} requirement={requirement} />
                    ))}
                  </div>
                </section>
                <section aria-labelledby="readiness-checks">
                  <h2
                    id="readiness-checks"
                    className="border-b border-border pb-3 text-2xl font-semibold text-primary"
                  >
                    Readiness checks
                  </h2>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {report.checks.map((check) => (
                      <article key={check.id} className="border border-border/70 p-3 text-sm">
                        <span
                          className={
                            check.status === 'PASS'
                              ? 'text-green-500'
                              : check.status === 'WARNING'
                                ? 'text-yellow-500'
                                : 'text-red-500'
                          }
                        >
                          {check.status}
                        </span>
                        <p className="mt-1">{check.label}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{check.message}</p>
                        <p className="mt-2 text-[10px] text-muted-foreground">
                          {check.id} · {check.relatedIds.join(', ') || 'no related records'}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>
                {saved.spec.technologyDecisions[0] && (
                  <section aria-labelledby="readiness-technology">
                    <h2
                      id="readiness-technology"
                      className="border-b border-border pb-3 text-2xl font-semibold text-primary"
                    >
                      Technology recommendation
                    </h2>
                    <div className="mt-4">
                      <TechnologyDecisionCard decision={saved.spec.technologyDecisions[0]} />
                    </div>
                  </section>
                )}
                <section aria-labelledby="readiness-exports">
                  <h2
                    id="readiness-exports"
                    className="border-b border-border pb-3 text-2xl font-semibold text-primary"
                  >
                    Exports & deliverables
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {Object.entries(compiled.files).map(([name, contents]) => (
                      <ExportCard
                        key={name}
                        name={name}
                        contents={contents}
                        description={EXPORT_DESCRIPTIONS[name] ?? 'Deterministic project output.'}
                        onDownload={downloadPhoenixFile}
                      />
                    ))}
                  </div>
                </section>
              </div>
            </details>
          </main>
          <PrecisionInspector spec={saved.spec} report={report} />
        </div>
      </div>
    </AppShell>
  );
}
