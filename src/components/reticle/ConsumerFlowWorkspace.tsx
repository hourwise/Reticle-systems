import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type {
  ConstraintKind,
  ConstraintMode,
  EvidenceArea,
  EvidenceClassification,
  EvidenceItem,
  ProjectSpec,
  ProjectType,
  Requirement,
} from '@project-spec';
import type { EvidencePromotionInput } from '@evidence';
import type { CompiledProject } from '@compiler';
import type { ReadinessReport } from '@readiness';
import ExportCard from '@components/reticle/ExportCard';
import EvidencePromotionControls from '@components/reticle/EvidencePromotionControls';
import PortableProjectControls from '@components/reticle/PortableProjectControls';
import ReferenceTray from '@components/reticle/ReferenceTray';
import TechnologyDecisionCard from '@components/reticle/TechnologyDecisionCard';
import { eligibleConsumerRequirements, groupConsumerRequirements } from '@/lib/consumerReview';
import { auditOpenDecisions } from '@/lib/openDecisionAudit';
import { profileQuestions } from '@profiles';
import {
  REFERENCE_CLASSIFICATION_OPTIONS,
  friendlyEvidenceType,
  referenceAreaOptions,
} from '@/lib/referencePresentation';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';
import type { EvidenceSourceStatus } from '@/lib/evidenceSourceStore';
import { getProfileDefinition } from '@profiles';

export type ConsumerStage =
  'REFERENCES' | 'REVIEW' | 'CHECKS' | 'TECHNOLOGY' | 'READINESS' | 'EXPORT';

export const CONSUMER_STAGES: Array<{ value: ConsumerStage; label: string }> = [
  { value: 'REFERENCES', label: 'References' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'CHECKS', label: 'Checks' },
  { value: 'TECHNOLOGY', label: 'Technology' },
  { value: 'READINESS', label: 'Readiness' },
  { value: 'EXPORT', label: 'Export' },
];

export interface ConsumerFlowWorkspaceProps {
  compiled: CompiledProject;
  profile: ProjectType;
  report: ReadinessReport;
  stage: ConsumerStage;
  error: string | null;
  evidenceBusy: boolean;
  evidenceAreaDrafts: Record<string, EvidenceArea>;
  setEvidenceAreaDrafts: Dispatch<SetStateAction<Record<string, EvidenceArea>>>;
  constraintKind: ConstraintKind;
  constraintMode: ConstraintMode;
  constraintValue: string;
  setConstraintKind: (value: ConstraintKind) => void;
  setConstraintMode: (value: ConstraintMode) => void;
  setConstraintValue: (value: string) => void;
  confirmedRequirementCount: number;
  confirmedCriterionCount: number;
  onStageChange: (stage: ConsumerStage) => void;
  onFile: (file: File) => void | Promise<void>;
  onUrl: (url: string) => void | Promise<void>;
  onColours: (value: string) => void | Promise<void>;
  onClassifyEvidence: (evidenceId: string, classification: EvidenceClassification) => void;
  onRemoveEvidence: (evidenceId: string) => void;
  textSources?: Record<string, string>;
  evidenceSourceStatuses?: Record<string, EvidenceSourceStatus>;
  onReimportEvidence?: (evidenceId: string, file: File) => void | Promise<void>;
  onPromoteEvidence?: (input: EvidencePromotionInput) => boolean | void;
  onConfirmRequirements: () => void;
  onConfirmRequirement: (requirementId: string) => void;
  onConfirmCriteria: () => void;
  onConfirmCriterion: (requirementId: string, text?: string) => void;
  onEditQuestion: (questionId: string) => void;
  onAcceptTechnology: () => void;
  onRejectTechnology: () => void;
  onAlternative: (name: string) => void;
  onChangeTechnologyPreference: () => void;
  onAddConstraint: () => void;
  onRemoveConstraint: (constraintId: string) => void;
  onDownload: (name: string, contents: string) => void;
  onReset: () => void;
}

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

const CONSTRAINT_LABELS: Record<ConstraintKind, string> = {
  OFFLINE: 'Works without an internet connection',
  REMOTE_API: 'Uses an online service',
  ACCOUNTS: 'Uses user accounts',
  PRIVATE_CLOUD_DATA: 'Keeps private data online',
  PLATFORM: 'Works on a particular platform',
  TECHNOLOGY: 'Uses a particular technology',
  CUSTOM: 'A custom project rule',
};

function stageNumber(stage: ConsumerStage): number {
  return CONSUMER_STAGES.findIndex((item) => item.value === stage) + 2;
}

function isEvidenceClassified(evidence: EvidenceItem): boolean {
  return evidence.classifications.length > 0;
}

function evidenceSourceStatusLabel(status: EvidenceSourceStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Original file available on this device.';
    case 'MISSING':
      return 'The original file is not available on this device. Add it again to use its contents.';
    case 'CORRUPT':
      return 'This file no longer matches the original. Add the original file again.';
    case 'UNSUPPORTED':
      return 'Local source storage is not available on this browser.';
  }
}

function displayCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function shortRequirementText(requirement: Requirement): string {
  const type = requirement.sourceIds.some((id) => id.startsWith('game.'))
    ? 'GAME'
    : requirement.sourceIds.some((id) => id.startsWith('mobile.'))
      ? 'MOBILE_APP'
      : 'WEBSITE';
  const noun = getProfileDefinition(type).consumerNoun;
  return requirement.text
    .replace(/^The product\b/i, `The ${noun}`)
    .replace(/^The site\b/i, `The ${noun}`)
    .replace(/^Site administrators\b/i, 'Website administrators');
}

function HumanSummary({ spec }: { spec: ProjectSpec }) {
  return (
    <div className="border-b border-border pb-6">
      <p className="reticle-label">Project definition</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-primary">
        {spec.project.name}
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
        {spec.project.summary}
      </p>
    </div>
  );
}

function StageProgress({ stage }: { stage: ConsumerStage }) {
  return (
    <div className="border-b border-border py-4" aria-label="Definition stages">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="reticle-label">Stage {stageNumber(stage)} of 7</span>
        {CONSUMER_STAGES.map((item) => (
          <span
            key={item.value}
            className={item.value === stage ? 'font-semibold text-primary' : undefined}
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function PrimaryActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">{children}</div>
  );
}

function FriendlyEvidenceCard({
  evidence,
  profile,
  area,
  onAreaChange,
  onClassify,
  onRemove,
  normalizedText,
  evidenceBusy,
  onPromote,
  sourceStatus,
  onReimport,
}: {
  evidence: EvidenceItem;
  profile: ProjectType;
  area: EvidenceArea;
  onAreaChange: (area: EvidenceArea) => void;
  onClassify: (classification: EvidenceClassification) => void;
  onRemove: () => void;
  normalizedText?: string;
  evidenceBusy: boolean;
  onPromote?: (input: EvidencePromotionInput) => boolean | void;
  sourceStatus?: EvidenceSourceStatus;
  onReimport?: (evidenceId: string, file: File) => void | Promise<void>;
}) {
  const selectedClassification = evidence.classifications.at(-1)?.classification ?? '';
  const hasLocalSource = Boolean(evidence.textFacts || evidence.imageFacts || evidence.htmlFacts);
  return (
    <article className="reticle-card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">
            {friendlyEvidenceType(evidence.type)}
          </p>
          <p className="mt-1 break-all text-sm text-foreground">{evidence.source}</p>
          {evidence.palette && evidence.palette.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {evidence.palette.map((colour) => (
                <span
                  key={colour}
                  className="inline-flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <span
                    className="h-4 w-4 rounded-full border border-border"
                    style={{ backgroundColor: colour }}
                    aria-hidden="true"
                  />
                  {colour}
                </span>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Remove
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Which part does this help explain?</span>
          <select
            aria-label={`Reference area for ${evidence.source}`}
            value={area}
            onChange={(event) => onAreaChange(event.target.value as EvidenceArea)}
            className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {referenceAreaOptions(profile, evidence.type).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>
            {evidence.palette
              ? 'How important are these colours?'
              : 'How closely should the project follow this?'}
          </span>
          <select
            aria-label={`Reference classification for ${evidence.source}`}
            value={selectedClassification}
            onChange={(event) => {
              if (event.target.value) onClassify(event.target.value as EvidenceClassification);
            }}
            className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">Choose one</option>
            {REFERENCE_CLASSIFICATION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {evidence.palette && option.value === 'MUST_MATCH_CHARACTER'
                  ? 'These colours are part of identity'
                  : evidence.palette && option.value === 'DISLIKE'
                    ? 'Avoid these colours'
                    : option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!isEvidenceClassified(evidence) && (
        <p className="text-xs text-muted-foreground">
          Choose an area and a meaning before reviewing what Reticle understood.
        </p>
      )}
      {evidence.relationships.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Used by: {evidence.relationships.length}{' '}
          {evidence.relationships.length === 1 ? 'project item' : 'project items'}
        </p>
      )}
      {hasLocalSource && sourceStatus && (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">{evidenceSourceStatusLabel(sourceStatus)}</p>
          {sourceStatus !== 'AVAILABLE' && onReimport && (
            <label className="hal-button inline-flex cursor-pointer text-xs">
              Add original file again
              <input
                type="file"
                accept={
                  evidence.imageFacts
                    ? 'image/*'
                    : evidence.htmlFacts
                      ? 'text/html,.html,.htm'
                      : 'text/plain,.txt,.md,.markdown'
                }
                className="hidden"
                disabled={evidenceBusy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void onReimport(evidence.id, file);
                }}
                aria-label={`Re-import source for ${evidence.source}`}
              />
            </label>
          )}
        </div>
      )}
      {onPromote && (
        <EvidencePromotionControls
          evidence={evidence}
          profile={profile}
          normalizedText={normalizedText}
          sourceStatus={sourceStatus}
          onPromote={onPromote}
        />
      )}
    </article>
  );
}

export default function ConsumerFlowWorkspace({
  compiled,
  profile,
  report,
  stage,
  error,
  evidenceBusy,
  evidenceAreaDrafts,
  setEvidenceAreaDrafts,
  constraintKind,
  constraintMode,
  constraintValue,
  setConstraintKind,
  setConstraintMode,
  setConstraintValue,
  confirmedRequirementCount,
  confirmedCriterionCount,
  onStageChange,
  onFile,
  onUrl,
  onColours,
  onClassifyEvidence,
  onRemoveEvidence,
  textSources,
  evidenceSourceStatuses,
  onReimportEvidence,
  onPromoteEvidence,
  onConfirmRequirements,
  onConfirmRequirement,
  onConfirmCriteria,
  onConfirmCriterion,
  onEditQuestion,
  onAcceptTechnology,
  onRejectTechnology,
  onAlternative,
  onChangeTechnologyPreference,
  onAddConstraint,
  onRemoveConstraint,
  onDownload,
  onReset,
}: ConsumerFlowWorkspaceProps) {
  const [showIndividualReview, setShowIndividualReview] = useState(false);
  const [showTechnicalChecks, setShowTechnicalChecks] = useState(false);
  const [customCriterion, setCustomCriterion] = useState('');
  const spec = compiled.spec;
  const blockedRequirementIds = useMemo(
    () => [
      ...report.conflicts.flatMap((conflict) => conflict.relatedIds),
      ...spec.unresolved.flatMap((item) => item.relatedIds),
    ],
    [report.conflicts, spec.unresolved]
  );
  const visibleRequirements = useMemo(
    () =>
      spec.requirements.filter(
        (requirement) =>
          !blockedRequirementIds.includes(requirement.id) && requirement.lifecycle !== 'REJECTED'
      ),
    [blockedRequirementIds, spec.requirements]
  );
  const eligibleRequirements = useMemo(
    () => eligibleConsumerRequirements(spec.requirements, blockedRequirementIds),
    [blockedRequirementIds, spec.requirements]
  );
  const suggestedCriteria = useMemo(
    () =>
      visibleRequirements.filter(
        (requirement) =>
          requirement.lifecycle === 'CONFIRMED' &&
          requirement.acceptanceCriteria.at(-1)?.notes === 'RULE_SUGGESTED' &&
          requirement.acceptanceCriteria.at(-1)?.status === 'UNRESOLVED'
      ),
    [visibleRequirements]
  );
  const customCriteria = useMemo(
    () =>
      visibleRequirements.filter(
        (requirement) =>
          requirement.lifecycle === 'CONFIRMED' &&
          requirement.acceptanceCriteria.at(-1)?.status !== 'CONFIRMED' &&
          requirement.acceptanceCriteria.at(-1)?.notes !== 'RULE_SUGGESTED'
      ),
    [visibleRequirements]
  );
  const sections = useMemo(
    () => groupConsumerRequirements(visibleRequirements, profile),
    [profile, visibleRequirements]
  );
  const allEvidenceClassified = spec.evidence.every(isEvidenceClassified);
  const technology = spec.technologyDecisions[0];
  const openDecisionAudit = useMemo(
    () => auditOpenDecisions(spec, report, profileQuestions),
    [report, spec]
  );
  const attention = report.blockingIssues.filter(
    (issue, index, issues) =>
      (issue.id !== 'unresolved' || openDecisionAudit.blocking.length > 0) &&
      issues.findIndex((candidate) => candidate.id === issue.id) === index
  );
  const resumableDecisions = openDecisionAudit.current.filter(
    (entry) => entry.sourceQuestionId !== undefined
  );

  function renderReferences() {
    return (
      <section className="space-y-6" aria-labelledby="references-stage">
        <div>
          <p className="reticle-label">References</p>
          <h2 id="references-stage" className="mt-2 text-3xl font-semibold text-primary">
            That’s enough to sketch the first version.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Now add anything that helps show what you mean, or continue without a reference.
          </p>
        </div>
        <ReferenceTray
          disabled={evidenceBusy}
          onFile={onFile}
          onUrl={onUrl}
          onColours={onColours}
        />
        {spec.evidence.length > 0 && (
          <div className="space-y-4" aria-label="Added references">
            <div>
              <p className="reticle-label">Your references</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tell Reticle which parts matter and how closely to follow them.
              </p>
            </div>
            {spec.evidence.map((evidence) => (
              <FriendlyEvidenceCard
                key={evidence.id}
                evidence={evidence}
                profile={profile}
                area={
                  evidenceAreaDrafts[evidence.id] ??
                  evidence.classifications.at(-1)?.areas[0] ??
                  (evidence.palette ? 'COLOUR' : 'OTHER')
                }
                onAreaChange={(area) =>
                  setEvidenceAreaDrafts((values) => ({ ...values, [evidence.id]: area }))
                }
                onClassify={(classification) => onClassifyEvidence(evidence.id, classification)}
                onRemove={() => onRemoveEvidence(evidence.id)}
                normalizedText={textSources?.[evidence.id]}
                evidenceBusy={evidenceBusy}
                sourceStatus={evidenceSourceStatuses?.[evidence.id]}
                onReimport={onReimportEvidence}
                onPromote={onPromoteEvidence}
              />
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="border border-destructive/30 p-3 text-xs text-destructive">
            {error}
          </p>
        )}
        <PrimaryActions>
          <button
            type="button"
            onClick={() => onStageChange('REVIEW')}
            disabled={!allEvidenceClassified}
            className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            Review what Reticle understood
          </button>
          <button
            type="button"
            onClick={() =>
              document
                .querySelector('[aria-label="Reference tray"]')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="hal-button text-xs"
          >
            Add references first
          </button>
          <button
            type="button"
            onClick={() => onStageChange('REVIEW')}
            className="hal-button text-xs"
          >
            Skip for now
          </button>
        </PrimaryActions>
      </section>
    );
  }

  function renderReview() {
    return (
      <section className="space-y-6" aria-labelledby="review-stage">
        <div>
          <p className="reticle-label">Review</p>
          <h2 id="review-stage" className="mt-2 text-3xl font-semibold text-primary">
            Here’s what Reticle understood
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Check that these statements describe the first version you want to build.
          </p>
        </div>
        <div className="space-y-6">
          {sections.map((section) => (
            <section
              key={section.title}
              className="reticle-card p-5"
              aria-labelledby={`review-${section.title}`}
            >
              <h3 id={`review-${section.title}`} className="reticle-label">
                {section.title}
              </h3>
              <ul className="mt-3 space-y-3">
                {section.requirements.map((requirement) => (
                  <li key={requirement.id} className="flex gap-3 text-sm leading-6">
                    <span className="text-primary" aria-hidden="true">
                      ✓
                    </span>
                    <span>{shortRequirementText(requirement)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {sections.length === 0 && (
            <p className="border border-border p-4 text-sm text-muted-foreground">
              There are no statements to review yet.
            </p>
          )}
        </div>
        <PrimaryActions>
          <button
            type="button"
            onClick={onConfirmRequirements}
            disabled={eligibleRequirements.length === 0}
            className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            Yes, that’s right
          </button>
          <button
            type="button"
            onClick={() =>
              onEditQuestion(
                profile === 'WEBSITE'
                  ? 'website.visitor-actions'
                  : profile === 'GAME'
                    ? 'game.player-verbs'
                    : 'mobile.app-purpose'
              )
            }
            className="hal-button text-xs"
          >
            Change something
          </button>
          <button
            type="button"
            onClick={() => setShowIndividualReview((value) => !value)}
            className="hal-button text-xs"
          >
            Review individually
          </button>
        </PrimaryActions>
        {showIndividualReview && (
          <div className="space-y-3 border-t border-border pt-5">
            <p className="text-sm font-semibold text-primary">Review one statement at a time</p>
            {visibleRequirements.map((requirement) => (
              <div
                key={requirement.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 text-sm"
              >
                <span>{shortRequirementText(requirement)}</span>
                <button
                  type="button"
                  onClick={() => onConfirmRequirement(requirement.id)}
                  disabled={requirement.lifecycle === 'CONFIRMED'}
                  className="hal-button text-xs disabled:opacity-50"
                >
                  {requirement.lifecycle === 'CONFIRMED' ? 'Confirmed' : 'Confirm this'}
                </button>
              </div>
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="border border-destructive/30 p-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </section>
    );
  }

  function renderChecks() {
    return (
      <section className="space-y-6" aria-labelledby="checks-stage">
        <div>
          <p className="reticle-label">Checks</p>
          <h2 id="checks-stage" className="mt-2 text-3xl font-semibold text-primary">
            How we’ll check it works
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {displayCount(confirmedRequirementCount, 'project requirement')} confirmed.
            {confirmedCriterionCount > 0
              ? ` ${displayCount(confirmedCriterionCount, 'check')} confirmed.`
              : ''}
          </p>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            These checks describe something you can see or do in the finished project.
          </p>
        </div>
        <div className="space-y-3">
          {suggestedCriteria.length > 0 ? (
            suggestedCriteria.map((requirement) => (
              <article key={requirement.id} className="reticle-card p-5">
                <p className="text-sm font-semibold text-primary">
                  {shortRequirementText(requirement)}
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {requirement.acceptanceCriteria.at(-1)?.text}
                </p>
              </article>
            ))
          ) : (
            <p className="border border-border p-4 text-sm text-muted-foreground">
              We’ll help you write the remaining checks one at a time.
            </p>
          )}
        </div>
        <PrimaryActions>
          <button
            type="button"
            onClick={onConfirmCriteria}
            disabled={suggestedCriteria.length === 0}
            className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            Confirm these checks
          </button>
          <button
            type="button"
            onClick={() => setShowIndividualReview((value) => !value)}
            className="hal-button text-xs"
          >
            Review individually
          </button>
        </PrimaryActions>
        {(customCriteria.length > 0 || showIndividualReview) && (
          <div className="space-y-4 border-t border-border pt-5">
            <div>
              <p className="text-sm font-semibold text-primary">We need your help with these</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                This one needs a check. Write a short, observable example of what should work.
              </p>
            </div>
            {customCriteria.map((requirement) => (
              <div key={requirement.id} className="space-y-2 border-b border-border pb-4">
                <p className="text-sm">{shortRequirementText(requirement)}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowIndividualReview(true)}
                    className="hal-button text-xs"
                  >
                    Write my own
                  </button>
                </div>
              </div>
            ))}
            {showIndividualReview && customCriteria.length === 0 && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={customCriterion}
                  onChange={(event) => setCustomCriterion(event.target.value)}
                  placeholder="What would prove this works?"
                  className="min-w-0 flex-1 border border-border bg-transparent px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customCriterion.trim() && visibleRequirements[0])
                      onConfirmCriterion(visibleRequirements[0].id, customCriterion.trim());
                  }}
                  className="hal-button text-xs"
                >
                  Write my own
                </button>
              </div>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="border border-destructive/30 p-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </section>
    );
  }

  function renderTechnology() {
    return (
      <section className="space-y-6" aria-labelledby="technology-stage">
        <div>
          <p className="reticle-label">Technology</p>
          <h2 id="technology-stage" className="mt-2 text-3xl font-semibold text-primary">
            Now we can work out the technical approach
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Based on the choices you made, Reticle recommends a suitable starting point. It only
            becomes part of the project when you choose it.
          </p>
        </div>
        {technology ? (
          <TechnologyDecisionCard
            decision={technology}
            onAccept={onAcceptTechnology}
            onReject={onRejectTechnology}
            onAlternative={onAlternative}
            onChangePreference={onChangeTechnologyPreference}
          />
        ) : (
          <p className="border border-border p-4 text-sm text-muted-foreground">
            No technology recommendation is available yet.
          </p>
        )}
        {error && (
          <p role="alert" className="border border-destructive/30 p-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </section>
    );
  }

  function renderReadiness() {
    return (
      <section className="space-y-6" aria-labelledby="readiness-stage">
        <div>
          <p className="reticle-label">Readiness</p>
          <h2 id="readiness-stage" className="mt-2 text-3xl font-semibold text-primary">
            {report.status === 'READY_TO_BUILD'
              ? 'Ready to build'
              : attention.length === 0
                ? 'Almost ready'
                : 'What’s left before this is ready to build?'}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {attention.length === 0
              ? 'There are no remaining decisions.'
              : `${displayCount(attention.length, 'thing')} still ${attention.length === 1 ? 'needs' : 'need'} your attention.`}
          </p>
        </div>
        {attention.length > 0 ? (
          <ul className="space-y-3">
            {attention.slice(0, 6).map((issue) => (
              <li key={issue.id} className="reticle-card border-l-4 border-l-destructive p-4">
                <p className="font-semibold text-foreground">{humanReadinessTitle(issue)}</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {humanReadinessMessage(issue)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="reticle-card border-l-4 border-l-primary p-4 text-sm text-foreground">
            The definition, checks, and technology choice are all in place.
          </p>
        )}
        {resumableDecisions.length > 0 && (
          <section className="space-y-3" aria-labelledby="remaining-decisions">
            <div>
              <h3 id="remaining-decisions" className="text-lg font-semibold text-primary">
                Still to decide
              </h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                These choices were left open. Return to one when you are ready; the rest of your
                definition will stay in place.
              </p>
            </div>
            <ul className="space-y-3">
              {resumableDecisions.map((entry) => (
                <li key={entry.item.id} className="reticle-card space-y-3 p-4">
                  <div>
                    <p className="font-semibold text-foreground">{entry.item.prompt}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {entry.optional ? 'Optional choice' : 'Required choice'} · Decide later
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditQuestion(entry.sourceQuestionId as string)}
                    className="hal-button w-full text-xs sm:w-auto"
                  >
                    Return to this question
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <details
          open={showTechnicalChecks}
          onToggle={(event) => setShowTechnicalChecks(event.currentTarget.open)}
          className="border border-border p-4"
        >
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            See technical checks
          </summary>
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
                <p className="mt-1 font-semibold">{humanReadinessTitle(check)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{humanReadinessMessage(check)}</p>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {check.id} · {check.label}
                </p>
              </article>
            ))}
            <p className="text-xs text-muted-foreground md:col-span-2">
              Current open decisions: {openDecisionAudit.current.length}; applicable blocking
              decisions: {openDecisionAudit.blocking.length}.
            </p>
          </div>
        </details>
        <details className="border border-border p-4">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            Project rules
          </summary>
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">
              Add a rule when there’s something the project absolutely needs to do or avoid.
            </p>
            <div className="grid gap-2 md:grid-cols-[1fr_auto_1fr_auto]">
              <select
                aria-label="Project rule type"
                value={constraintKind}
                onChange={(event) => setConstraintKind(event.target.value as ConstraintKind)}
                className="border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {Object.entries(CONSTRAINT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Project rule mode"
                value={constraintMode}
                onChange={(event) => setConstraintMode(event.target.value as ConstraintMode)}
                className="border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="MUST">Must have</option>
                <option value="MUST_NOT">Must avoid</option>
              </select>
              <input
                aria-label="Project rule detail"
                value={constraintValue}
                onChange={(event) => setConstraintValue(event.target.value)}
                placeholder="Describe what must happen or be avoided"
                className="border border-border bg-transparent px-3 py-2 text-sm"
              />
              <button type="button" onClick={onAddConstraint} className="hal-button text-xs">
                Add project rule
              </button>
            </div>
            {spec.constraints.length > 0 && (
              <ul className="space-y-2 text-sm">
                {spec.constraints.map((constraint) => (
                  <li
                    key={constraint.id}
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2"
                  >
                    <span>
                      {constraint.mode === 'MUST_NOT' ? 'Avoid' : 'Must have'}:{' '}
                      {CONSTRAINT_LABELS[constraint.kind]} — {constraint.value}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveConstraint(constraint.id)}
                      className="text-xs text-muted-foreground"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
        <PrimaryActions>
          <button
            type="button"
            onClick={() => onStageChange('EXPORT')}
            className="reticle-primary-action text-xs"
          >
            Prepare the project handoff
          </button>
        </PrimaryActions>
      </section>
    );
  }

  function renderExport() {
    return (
      <section className="space-y-6" aria-labelledby="export-stage">
        <div>
          <p className="reticle-label">Export</p>
          <h2 id="export-stage" className="mt-2 text-3xl font-semibold text-primary">
            Your project handoff is ready
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Save the project or download the files you need to begin building it.
          </p>
        </div>
        <PortableProjectControls spec={spec} showOpen={false} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(compiled.files).map(([name, contents]) => (
            <ExportCard
              key={name}
              name={name}
              contents={contents}
              description={EXPORT_DESCRIPTIONS[name] ?? 'Deterministic project output.'}
              onDownload={onDownload}
            />
          ))}
        </div>
        <PrimaryActions>
          <button
            type="button"
            onClick={() => onStageChange('READINESS')}
            className="hal-button text-xs"
          >
            Back to readiness
          </button>
          <button type="button" onClick={onReset} className="hal-button text-xs">
            Start a new project
          </button>
        </PrimaryActions>
      </section>
    );
  }

  const currentStage =
    stage === 'REFERENCES'
      ? renderReferences()
      : stage === 'REVIEW'
        ? renderReview()
        : stage === 'CHECKS'
          ? renderChecks()
          : stage === 'TECHNOLOGY'
            ? renderTechnology()
            : stage === 'READINESS'
              ? renderReadiness()
              : renderExport();

  return (
    <div className="reticle-container py-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <HumanSummary spec={spec} />
        <StageProgress stage={stage} />
        {currentStage}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6 text-xs text-muted-foreground">
          {stage !== 'REFERENCES' && (
            <button
              type="button"
              onClick={() =>
                onStageChange(
                  CONSUMER_STAGES[
                    Math.max(0, CONSUMER_STAGES.findIndex((item) => item.value === stage) - 1)
                  ]?.value ?? 'REFERENCES'
                )
              }
              className="hal-button text-xs"
            >
              Back
            </button>
          )}
          <span>Saved locally · {getProfileDefinition(profile).label} project</span>
        </div>
      </div>
    </div>
  );
}
