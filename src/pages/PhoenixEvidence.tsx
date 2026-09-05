import { FileImage, Plus, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { EvidenceArea, EvidenceClassification } from '@project-spec';
import { compileProject } from '@compiler';
import { promoteEvidence as promoteEvidenceRecord, type EvidencePromotionInput } from '@evidence';
import AppShell from '@components/reticle/AppShell';
import EvidencePromotionControls from '@components/reticle/EvidencePromotionControls';
import PhoenixNoProject from './PhoenixNoProject';
import { LOCAL_SPEC_KEY, loadPhoenixSpec } from '@/lib/phoenixStorage';
import { restoreLocalEvidenceSources } from '@/lib/evidenceSourcePersistence';
import type { EvidenceSourceStatus } from '@/lib/evidenceSourceStore';

const AREAS: Array<'ALL' | EvidenceArea> = [
  'ALL',
  'LAYOUT',
  'COLOUR',
  'TYPOGRAPHY',
  'SPACING',
  'NAVIGATION',
  'COMPONENT_STYLE',
  'IMAGERY',
  'MOTION',
  'COMPOSITION',
  'GAMEPLAY',
  'CAMERA',
  'HUD',
  'ANIMATION',
  'OTHER',
];

const CLASSIFICATION_LABELS: Record<EvidenceClassification, string> = {
  LIKE: 'Strong preference',
  DISLIKE: 'Avoid',
  REFERENCE: 'Reference',
  MUST_MATCH_CHARACTER: 'I want something very close to this',
  INSPIRATION_ONLY: 'Inspiration only',
  DO_NOT_COPY: 'Do not copy',
};

function areaLabel(value: 'ALL' | EvidenceArea): string {
  const labels: Partial<Record<'ALL' | EvidenceArea, string>> = {
    ALL: 'All references',
    COMPONENT_STYLE: 'Buttons and controls',
    COMPOSITION: 'Overall look',
    GAMEPLAY: 'Gameplay',
    HUD: 'On-screen information',
    OTHER: 'Something else',
  };
  return labels[value] ?? value.toLowerCase().replace(/_/g, ' ');
}

export default function PhoenixEvidence() {
  const [saved, setSaved] = useState(() => loadPhoenixSpec());
  const [area, setArea] = useState<'ALL' | EvidenceArea>('ALL');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [textSources, setTextSources] = useState<Record<string, string>>({});
  const [sourceStatuses, setSourceStatuses] = useState<Record<string, EvidenceSourceStatus>>({});
  useEffect(() => {
    if (!saved.spec) return;
    let active = true;
    void restoreLocalEvidenceSources(saved.spec).then((restored) => {
      if (!active) return;
      setTextSources(restored.textSources);
      setSourceStatuses(restored.statuses);
    });
    return () => {
      active = false;
    };
  }, [saved.spec]);
  if (!saved.spec) {
    return (
      <PhoenixNoProject
        title="References"
        description="Create or open a project to review its references."
      />
    );
  }

  function promoteEvidence(input: EvidencePromotionInput): boolean {
    if (!saved.spec) return false;
    const result = promoteEvidenceRecord(saved.spec, input);
    if (result.error) {
      setFeedback({ kind: 'error', text: result.error });
      return false;
    }
    try {
      const compiled = compileProject(result.spec);
      localStorage.setItem(LOCAL_SPEC_KEY, compiled.files['project-spec.json']);
      setSaved({ spec: result.spec, error: null });
      setFeedback({
        kind: 'success',
        text:
          input.target === 'VISUAL_DIRECTION_CANDIDATE'
            ? 'Added as a design reference.'
            : input.target === 'PROJECT_NOTE'
              ? 'Added as a project note.'
              : input.target === 'REQUIREMENT_CANDIDATE'
                ? 'Added as a project need for review.'
                : input.target === 'CONSTRAINT_CANDIDATE'
                  ? 'Added as a project rule.'
                  : 'Added as an observed colour.',
      });
      return result.created;
    } catch {
      setFeedback({
        kind: 'error',
        text: 'The project could not be saved. Try again without leaving this page.',
      });
      return false;
    }
  }

  const evidence = saved.spec.evidence.filter((item) =>
    area === 'ALL'
      ? true
      : item.classifications.some((classification) => classification.areas.includes(area))
  );
  const projectType = saved.spec.project.type;
  return (
    <AppShell>
      <div className="reticle-container py-12 sm:py-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <aside className="w-full shrink-0 lg:w-56" aria-label="Reference filters">
            <p className="reticle-label mb-4">Filters</p>
            <div className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
              {AREAS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setArea(filter)}
                  className={`whitespace-nowrap rounded px-3 py-2 text-left text-sm transition-colors ${area === filter ? 'bg-muted font-semibold text-primary' : 'text-muted-foreground hover:text-primary'}`}
                >
                  {areaLabel(filter)}
                </button>
              ))}
            </div>
          </aside>
          <main className="min-w-0 flex-1">
            <div className="flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="reticle-label">{saved.spec.project.name}</p>
                <h1 className="mt-2 text-4xl font-semibold tracking-tight text-primary">
                  References
                </h1>
                <p className="mt-2 text-base text-muted-foreground">
                  Things you added to show how the project should look, feel, or work.
                </p>
              </div>
              <Link to="/define" className="reticle-primary-action text-xs">
                <Plus size={16} aria-hidden="true" /> Add a reference
              </Link>
            </div>
            {feedback && (
              <p
                role={feedback.kind === 'error' ? 'alert' : 'status'}
                className={`mt-6 border p-4 text-sm ${feedback.kind === 'error' ? 'border-destructive/40 text-destructive' : 'border-border text-foreground'}`}
              >
                {feedback.text}
              </p>
            )}
            {saved.error && (
              <p
                role="alert"
                className="mt-6 border border-destructive/40 p-4 text-sm text-destructive"
              >
                {saved.error}
              </p>
            )}
            {evidence.length === 0 ? (
              <div className="reticle-card mt-8 p-10 text-center text-muted-foreground">
                No references in this category.
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-5 xl:grid-cols-2">
                {evidence.map((item) => {
                  const classification = item.classifications.at(-1);
                  return (
                    <article key={item.id} className="reticle-card overflow-hidden">
                      <div className="flex min-h-52 items-center justify-center bg-muted p-8 text-primary">
                        {item.palette ? (
                          <div
                            className="flex flex-wrap justify-center gap-3"
                            aria-label="Colour palette"
                          >
                            {item.palette.map((colour) => (
                              <span
                                key={colour}
                                className="h-16 w-16 rounded-full border border-border shadow-sm"
                                style={{ backgroundColor: colour }}
                                title={colour}
                                aria-label={colour}
                              />
                            ))}
                          </div>
                        ) : (
                          <FileImage size={44} strokeWidth={1.2} aria-hidden="true" />
                        )}
                      </div>
                      <div className="space-y-3 p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-lg font-semibold text-primary">{item.source}</p>
                            <details className="mt-2 text-xs text-muted-foreground">
                              <summary className="cursor-pointer">Technical details</summary>
                              <p className="reticle-mono mt-1">
                                {item.type} · source hash {item.hash.slice(0, 16)}…
                              </p>
                            </details>
                          </div>
                          <Tag size={18} className="shrink-0 text-primary" aria-hidden="true" />
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {classification
                            ? CLASSIFICATION_LABELS[classification.classification]
                            : 'Needs your input'}
                        </p>
                        {classification && (
                          <p className="reticle-mono text-xs text-muted-foreground">
                            {classification.areas.map(areaLabel).join(' · ')}
                          </p>
                        )}
                        {item.type === 'IMAGE' && item.imageFacts && (
                          <details
                            className="space-y-3 border-t border-border pt-3"
                            aria-label="Image facts"
                          >
                            <summary className="cursor-pointer text-xs font-semibold text-primary">
                              Technical details for this image
                            </summary>
                            <div>
                              <p className="reticle-label">Image facts</p>
                              {item.imageFacts.status === 'EXTRACTED' &&
                              item.imageFacts.width &&
                              item.imageFacts.height &&
                              item.imageFacts.aspectRatio ? (
                                <p className="mt-1 text-sm text-foreground">
                                  Observed in this image: {item.imageFacts.width} ×{' '}
                                  {item.imageFacts.height} · {item.imageFacts.aspectRatio.numerator}
                                  :{item.imageFacts.aspectRatio.denominator} ·{' '}
                                  {item.imageFacts.format}
                                </p>
                              ) : (
                                <p className="mt-1 text-sm text-destructive">
                                  {item.imageFacts.error ??
                                    'Observable image facts are unavailable.'}
                                </p>
                              )}
                            </div>
                            {item.imageFacts.palette.length > 0 && (
                              <div>
                                <p className="text-xs text-muted-foreground">Observed colours</p>
                                <div
                                  className="mt-2 flex flex-wrap gap-2"
                                  aria-label="Observed colours"
                                >
                                  {item.imageFacts.palette.map((colour) => (
                                    <span
                                      key={colour}
                                      className="h-7 w-7 rounded-full border border-border"
                                      style={{ backgroundColor: colour }}
                                      title={colour}
                                      aria-label={colour}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                            {item.imageFacts.warnings.map((warning) => (
                              <p key={warning} className="text-xs text-muted-foreground">
                                {warning}
                              </p>
                            ))}
                            <p className="reticle-mono text-xs text-muted-foreground">
                              {item.imageFacts.status} · extractor{' '}
                              {item.imageFacts.extractorVersion}
                            </p>
                          </details>
                        )}
                        {item.textFacts && (
                          <details
                            className="space-y-3 border-t border-border pt-3"
                            aria-label="Text facts"
                          >
                            <summary className="cursor-pointer text-xs font-semibold text-primary">
                              Technical details for this document
                            </summary>
                            <div>
                              <p className="reticle-label">Text facts</p>
                              {item.textFacts.status === 'EXTRACTED' ? (
                                <p className="mt-1 text-sm text-foreground">
                                  Observed in this document: {item.textFacts.format} ·{' '}
                                  {item.textFacts.lineCount} lines ·{' '}
                                  {item.textFacts.headings.length} headings ·{' '}
                                  {item.textFacts.lists.length} lists · {item.textFacts.urls.length}{' '}
                                  links
                                </p>
                              ) : (
                                <p className="mt-1 text-sm text-destructive">
                                  {item.textFacts.error ?? 'Observable text facts are unavailable.'}
                                </p>
                              )}
                            </div>
                            {item.textFacts.colourCodes.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                Observed colour codes: {item.textFacts.colourCodes.length}
                              </p>
                            )}
                            <p className="reticle-mono text-xs text-muted-foreground">
                              {item.textFacts.status} · extractor {item.textFacts.extractorVersion}
                            </p>
                          </details>
                        )}
                        {item.htmlFacts && (
                          <details
                            className="space-y-3 border-t border-border pt-3"
                            aria-label="HTML facts"
                          >
                            <summary className="cursor-pointer text-xs font-semibold text-primary">
                              Technical details for this page
                            </summary>
                            <div>
                              <p className="reticle-label">HTML facts</p>
                              {item.htmlFacts.status === 'EXTRACTED' ? (
                                <div className="mt-1 space-y-1 text-sm text-foreground">
                                  <p>
                                    Observed in this HTML file: {item.htmlFacts.counts.elements}{' '}
                                    elements · {item.htmlFacts.counts.headings} headings ·{' '}
                                    {item.htmlFacts.counts.links} links ·{' '}
                                    {item.htmlFacts.counts.media} media references ·{' '}
                                    {item.htmlFacts.counts.forms} forms
                                  </p>
                                  {item.htmlFacts.title !== undefined && (
                                    <p>Title: {item.htmlFacts.title || '(empty)'}</p>
                                  )}
                                </div>
                              ) : (
                                <p className="mt-1 text-sm text-destructive">
                                  {item.htmlFacts.error ?? 'Observable HTML facts are unavailable.'}
                                </p>
                              )}
                            </div>
                            {item.htmlFacts.colourLiterals.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                Observed colour literals: {item.htmlFacts.colourLiterals.length}
                              </p>
                            )}
                            <p className="reticle-mono text-xs text-muted-foreground">
                              {item.htmlFacts.status} · HTML extractor{' '}
                              {item.htmlFacts.extractorVersion}
                            </p>
                          </details>
                        )}
                        <EvidencePromotionControls
                          evidence={item}
                          profile={projectType}
                          normalizedText={textSources[item.id]}
                          sourceStatus={sourceStatuses[item.id]}
                          onPromote={promoteEvidence}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <p className="mt-8 text-sm text-muted-foreground">
              References are recorded and classified by you. Reticle does not claim to automatically
              understand an image.
            </p>
          </main>
        </div>
      </div>
    </AppShell>
  );
}
