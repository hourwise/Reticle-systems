import { ArrowRight, FileOutput, GitBranch, ListChecks, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '@components/reticle/AppShell';
import PortableProjectControls from '@components/reticle/PortableProjectControls';
import TypewriterQuestion from '@components/reticle/TypewriterQuestion';

const FEATURES = [
  {
    icon: ListChecks,
    code: 'FUNC-01',
    title: 'No model required',
    description: 'Same inputs, same rules, same result. Reticle operates on deterministic logic.',
    tag: 'Deterministic',
  },
  {
    icon: GitBranch,
    code: 'TRACE-02',
    title: 'Traceable requirements',
    description:
      'Trace every requirement to its source — a user decision, constraint, reference, answer, or extracted fact.',
    tag: 'Lineage map',
  },
  {
    icon: ShieldCheck,
    code: 'DEC-03',
    title: 'Explainable technology choices',
    description:
      "Move from ambiguous 'RECOMMENDED' to binary 'ACCEPTED' states with documented rationales.",
    tag: 'Accepted by user',
  },
  {
    icon: FileOutput,
    code: 'EXP-04',
    title: 'Export for implementation',
    description:
      'Generate structured schemas and documentation ready for handoff to humans or coding agents.',
    tag: 'Structured output',
  },
];

export default function PhoenixHome() {
  const navigate = useNavigate();

  return (
    <AppShell>
      <div className="reticle-container flex flex-col gap-16 py-16 sm:py-24">
        <section className="mx-auto flex max-w-3xl flex-col items-center gap-7 text-center">
          <h1>
            <TypewriterQuestion
              text="Define before you build."
              className="justify-center text-center text-[clamp(2.25rem,6vw,4rem)]"
            />
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
            Turn ideas, requirements, and references into an implementation-ready project
            specification before the first line of code is written.
          </p>
          <Link to="/define" className="reticle-primary-action mt-2">
            Define a project <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>

        <section className="mx-auto w-full max-w-3xl">
          <PortableProjectControls
            showSave={false}
            onImported={() => navigate('/define', { state: { portableProjectOpened: true } })}
            onAlreadyPresent={() => navigate('/define', { state: { portableProjectOpened: true } })}
          />
        </section>

        <section
          aria-labelledby="precision-features"
          className="grid grid-cols-1 gap-6 md:grid-cols-2"
        >
          <h2 id="precision-features" className="sr-only">
            Intelligent Precision principles
          </h2>
          {FEATURES.map(({ icon: Icon, code, title, description, tag }) => (
            <article
              key={code}
              className="reticle-card group relative flex min-h-64 flex-col gap-4 overflow-hidden p-7 transition-colors hover:border-primary"
            >
              <div
                className="absolute inset-y-0 left-0 w-1 bg-border transition-colors group-hover:bg-primary"
                aria-hidden="true"
              />
              <div className="flex items-start justify-between pl-1">
                <Icon size={23} strokeWidth={1.8} className="text-primary" aria-hidden="true" />
                <span className="reticle-mono text-xs text-muted-foreground">{code}</span>
              </div>
              <h3 className="mt-3 pl-1 text-2xl font-semibold tracking-tight text-foreground">
                {title}
              </h3>
              <p className="pl-1 text-base leading-7 text-muted-foreground">{description}</p>
              <span className="mt-auto w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {tag}
              </span>
            </article>
          ))}
        </section>

        <p className="border-t border-border pt-6 text-center text-sm text-muted-foreground">
          No model required. Same inputs, same rules, same result.
        </p>
      </div>
    </AppShell>
  );
}
