import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '@components/reticle/AppShell';
import ExportCard from '@components/reticle/ExportCard';
import PrecisionInspector from '@components/reticle/PrecisionInspector';
import ReadinessIssue from '@components/reticle/ReadinessIssue';
import RequirementRow from '@components/reticle/RequirementRow';
import TechnologyDecisionCard from '@components/reticle/TechnologyDecisionCard';
import PhoenixNoProject from './PhoenixNoProject';
import { loadPhoenixSpec } from '@/lib/phoenixStorage';
import { downloadPhoenixFile } from '@/lib/phoenixDownload';
import { compileProject } from '@compiler';
import { lintProjectSpec } from '@readiness';

const EXPORT_DESCRIPTIONS: Record<string, string> = {
  'project-spec.json': 'Machine-readable spec.',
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
  const acceptedDecisions = saved.spec.technologyDecisions.filter(
    (decision) => decision.status === 'USER_CONFIRMED'
  );
  return (
    <AppShell>
      <div className="reticle-container py-12 sm:py-16">
        <header className="border-b border-border pb-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold tracking-wide text-primary-foreground">
              {report.status.replace(/_/g, ' ')}
            </span>
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-primary">
            Project readiness
          </h1>
          <p className="mt-3 max-w-3xl text-lg leading-8 text-muted-foreground">
            Here are the things that still need your attention before this becomes a build target.
          </p>
          <details className="mt-4 text-xs text-muted-foreground">
            <summary className="cursor-pointer">Technical details</summary>
            <p className="mt-2">ProjectSpec ID: {saved.spec.project.id}</p>
          </details>
        </header>
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <main className="min-w-0 space-y-12">
            {report.blockingIssues.length > 0 && (
              <section aria-labelledby="readiness-blockers">
                <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-border pb-3">
                  <h2 id="readiness-blockers" className="text-2xl font-semibold text-primary">
                    {report.blockingIssues.length === 1
                      ? '1 thing still needs your attention'
                      : `${report.blockingIssues.length} things still need your attention`}
                  </h2>
                  <span className="reticle-label">What to review</span>
                </div>
                <ul className="space-y-3">
                  {report.blockingIssues.map((issue) => (
                    <ReadinessIssue key={issue.id} issue={issue} />
                  ))}
                </ul>
              </section>
            )}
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
            {saved.spec.technologyDecisions[0] && (
              <section aria-labelledby="readiness-technology">
                <div className="mb-4 border-b border-border pb-3">
                  <h2 id="readiness-technology" className="text-2xl font-semibold text-primary">
                    Technology recommendation
                  </h2>
                </div>
                <TechnologyDecisionCard decision={saved.spec.technologyDecisions[0]} />
              </section>
            )}
            <section aria-labelledby="readiness-exports">
              <div className="mb-4 border-b border-border pb-3">
                <h2 id="readiness-exports" className="text-2xl font-semibold text-primary">
                  Exports & deliverables
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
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
              <p className="mt-4 text-sm text-muted-foreground">
                Agent Instructions — implementation handoff for coding agents.
              </p>
            </section>
            {acceptedDecisions.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {acceptedDecisions.length} technology decision(s) accepted by user.
              </p>
            )}
          </main>
          <PrecisionInspector spec={saved.spec} report={report} />
        </div>
      </div>
    </AppShell>
  );
}
