import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  getNextQuestion,
  getRelevantQuestions,
  questionApplies,
  rebuildProjectFromAnswers,
  switchProjectProfile,
  validateAnswer,
} from '@question-engine';
import { profileQuestions } from '@profiles';
import {
  createEmptyProjectSpec,
  parseProjectSpec,
  stableHash,
  stableId,
  type ConstraintKind,
  type ConstraintMode,
  type EvidenceArea,
  type EvidenceClassification,
  type ProjectSpec,
  type ProjectType,
} from '@project-spec';
import {
  classifyEvidence,
  createColourEvidence,
  createEvidence,
  hashBytes,
  parseColourValues,
  removeEvidenceFromSpec,
  upsertEvidence,
} from '@evidence';
import {
  confirmAcceptanceCriterion as confirmAcceptanceCriterionRecord,
  confirmRequirementStatement as confirmRequirementStatementRecord,
  reviseRequirement as reviseRequirementRecord,
} from '@requirements';
import {
  recommendForProject,
  acceptTechnologyDecision,
  acceptTechnologyAlternative,
  rejectTechnologyDecision,
} from '@technology-rules';
import { lintProjectSpec } from '@readiness';
import { compileProject, type CompiledProject } from '@compiler';
import AppShell from '@components/reticle/AppShell';
import ExportCard from '@components/reticle/ExportCard';
import PrecisionInspector from '@components/reticle/PrecisionInspector';
import TechnologyDecisionCard from '@components/reticle/TechnologyDecisionCard';
import TypewriterQuestion from '@components/reticle/TypewriterQuestion';
import ReferenceTray from '@components/reticle/ReferenceTray';
import { downloadPhoenixFile } from '@/lib/phoenixDownload';
import { LOCAL_SPEC_KEY, loadPhoenixSpec, type PhoenixSavedState } from '@/lib/phoenixStorage';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';
const EVIDENCE_CLASSIFICATIONS: EvidenceClassification[] = [
  'LIKE',
  'DISLIKE',
  'REFERENCE',
  'MUST_MATCH_CHARACTER',
  'INSPIRATION_ONLY',
  'DO_NOT_COPY',
];
const EVIDENCE_CLASSIFICATION_LABELS: Record<EvidenceClassification, string> = {
  LIKE: 'Strong preference',
  DISLIKE: 'Avoid',
  REFERENCE: 'Reference',
  MUST_MATCH_CHARACTER: 'Must match character',
  INSPIRATION_ONLY: 'Inspiration only',
  DO_NOT_COPY: 'Do not copy',
};
const EVIDENCE_AREAS: EvidenceArea[] = [
  'LAYOUT',
  'COLOUR',
  'TYPOGRAPHY',
  'SPACING',
  'NAVIGATION',
  'COMPONENT_STYLE',
  'IMAGERY',
  'MOTION',
  'SCALE',
  'COMPOSITION',
  'GAMEPLAY',
  'CAMERA',
  'HUD',
  'ANIMATION',
  'OTHER',
];
const CONSTRAINT_KINDS: ConstraintKind[] = [
  'OFFLINE',
  'REMOTE_API',
  'ACCOUNTS',
  'PRIVATE_CLOUD_DATA',
  'PLATFORM',
  'TECHNOLOGY',
  'CUSTOM',
];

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

export default function Define() {
  const [profile, setProfile] = useState<ProjectType | null>(null);
  const [spec, setSpec] = useState<ProjectSpec | null>(null);
  const [compiled, setCompiled] = useState<CompiledProject | null>(null);
  const [savedState, setSavedState] = useState<PhoenixSavedState>(() => loadPhoenixSpec());
  const savedSpec = savedState.spec;
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [pendingProfile, setPendingProfile] = useState<ProjectType | null>(null);
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [customDraft, setCustomDraft] = useState('');
  const [criterionDrafts, setCriterionDrafts] = useState<Record<string, string>>({});
  const [requirementDrafts, setRequirementDrafts] = useState<Record<string, string>>({});
  const [editingRequirementId, setEditingRequirementId] = useState<string | null>(null);
  const [evidenceAreaDrafts, setEvidenceAreaDrafts] = useState<Record<string, EvidenceArea>>({});
  const [constraintKind, setConstraintKind] = useState<ConstraintKind>('OFFLINE');
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>('MUST');
  const [constraintValue, setConstraintValue] = useState('');
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentQuestion = useMemo(() => {
    if (!spec) return null;
    if (editingQuestionId) {
      return profileQuestions.find((question) => question.id === editingQuestionId) ?? null;
    }
    return getNextQuestion(profileQuestions, spec.profile.answers, spec.project.type);
  }, [editingQuestionId, spec]);

  const relevantQuestionCount = useMemo(() => {
    if (!spec) return 0;
    return profileQuestions.filter(
      (question) => question.profile === 'COMMON' || question.profile === spec.project.type
    ).length;
  }, [spec]);

  const answeredQuestionCount = useMemo(() => {
    if (!spec) return 0;
    return (
      relevantQuestionCount -
      getRelevantQuestions(profileQuestions, spec.profile.answers, spec.project.type).length
    );
  }, [relevantQuestionCount, spec]);

  useEffect(() => {
    if (!currentQuestion || !spec) return;
    const value = spec.profile.answers[currentQuestion.id];
    setDraft(typeof value === 'string' ? value : '');
    setSelected(Array.isArray(value) ? value : []);
    setCustomDraft(
      Array.isArray(value)
        ? (value.find((item) => item.startsWith('custom:'))?.replace(/^custom:/i, '') ?? '')
        : ''
    );
    setError(null);
  }, [currentQuestion, spec]);

  function persist(compiledProject: CompiledProject): void {
    localStorage.setItem(LOCAL_SPEC_KEY, compiledProject.files['project-spec.json']);
    setSavedState({ spec: compiledProject.spec, error: null });
  }

  function persistSpec(nextSpec: ProjectSpec): void {
    localStorage.setItem(LOCAL_SPEC_KEY, compileProject(nextSpec).files['project-spec.json']);
    setSavedState({ spec: nextSpec, error: null });
  }

  function completeProject(candidate: ProjectSpec): void {
    const withRecommendation: ProjectSpec = {
      ...candidate,
      technologyDecisions: recommendForProject(candidate),
    };
    const readiness = lintProjectSpec(withRecommendation);
    const finalSpec: ProjectSpec = {
      ...withRecommendation,
      project: { ...withRecommendation.project, lifecycle: readiness.status },
    };
    const nextCompiled = compileProject(finalSpec);
    setSpec(finalSpec);
    setCompiled(nextCompiled);
    persist(nextCompiled);
  }

  function commitAnswer(value: unknown): void {
    if (!spec || !currentQuestion) return;
    let answerValue = value;
    if (Array.isArray(value) && value.includes('other')) {
      const custom = customDraft.trim();
      if (!custom) {
        setError('Describe the different action before continuing.');
        return;
      }
      answerValue = value.map((item) => (item === 'other' ? `custom:${custom}` : item));
    }
    const validation = validateAnswer(currentQuestion, answerValue);
    if (!validation.valid) {
      setError(validation.message ?? 'That answer is not valid.');
      return;
    }
    const updated = rebuildProjectFromAnswers(
      spec,
      { ...spec.profile.answers, [currentQuestion.id]: answerValue },
      spec.project.type,
      profileQuestions
    );
    setEditingQuestionId(null);
    const nextQuestion = getNextQuestion(
      profileQuestions,
      updated.profile.answers,
      updated.project.type
    );
    if (nextQuestion) {
      setSpec(updated);
      persistSpec(updated);
      return;
    }
    completeProject(updated);
  }

  function startProject(type: ProjectType): void {
    setProfile(type);
    setSpec(createEmptyProjectSpec({ name: 'Untitled project', type }));
    setCompiled(null);
    setEditingQuestionId(null);
    setPendingProfile(null);
    setError(null);
  }

  function resumeSavedProject(): void {
    if (!savedSpec) return;
    setProfile(savedSpec.project.type);
    setSpec(savedSpec);
    setEditingQuestionId(null);
    setPendingProfile(null);
    setCompiled(
      getNextQuestion(profileQuestions, savedSpec.profile.answers, savedSpec.project.type)
        ? null
        : compileProject(savedSpec)
    );
    setError(null);
  }

  function updateCompiled(nextSpec: ProjectSpec): void {
    const readiness = lintProjectSpec(nextSpec);
    const finalSpec = {
      ...nextSpec,
      project: { ...nextSpec.project, lifecycle: readiness.status },
    };
    const nextCompiled = compileProject(finalSpec);
    setSpec(finalSpec);
    setCompiled(nextCompiled);
    persist(nextCompiled);
  }

  function updateWithTechnologyRecalculation(nextSpec: ProjectSpec): void {
    const changedSpec = { ...nextSpec, technologyDecisions: [] };
    updateCompiled({
      ...changedSpec,
      technologyDecisions: recommendForProject(changedSpec),
    });
  }

  function editQuestion(questionId: string): void {
    if (!spec) return;
    setCompiled(null);
    setEditingQuestionId(questionId);
    setError(null);
  }

  function goBackToPreviousQuestion(): void {
    if (!spec) return;
    const answered = profileQuestions.filter((question) => {
      const value = spec.profile.answers[question.id];
      const hasValue = Array.isArray(value)
        ? value.length > 0
        : value !== undefined && value !== null && String(value).trim() !== '';
      return (
        hasValue &&
        (question.profile === 'COMMON' || question.profile === spec.project.type) &&
        questionApplies(question, spec.profile.answers, spec.project.type)
      );
    });
    const currentIndex = editingQuestionId
      ? answered.findIndex((question) => question.id === editingQuestionId)
      : answered.length;
    const previous = answered[currentIndex - 1];
    if (previous) editQuestion(previous.id);
  }

  function requestProfileSwitch(type: ProjectType): void {
    if (!spec || spec.project.type === type) return;
    setPendingProfile(type);
  }

  function applyProfileSwitch(): void {
    if (!spec || !pendingProfile) return;
    const switched = switchProjectProfile(spec, pendingProfile, profileQuestions);
    setProfile(pendingProfile);
    setSpec(switched);
    setCompiled(null);
    setEditingQuestionId(null);
    setPendingProfile(null);
    persistSpec(switched);
  }

  function confirmRequirementStatement(requirementId: string): void {
    if (!compiled) return;
    const requirement = compiled.spec.requirements.find((item) => item.id === requirementId);
    if (!requirement) return;
    const requirements = compiled.spec.requirements.map((item) =>
      item.id === requirementId ? confirmRequirementStatementRecord(item) : item
    );
    updateCompiled({
      ...compiled.spec,
      requirements,
      acceptanceCriteria: requirements.flatMap((item) => item.acceptanceCriteria),
    });
  }

  function confirmAcceptanceCriterion(requirementId: string): void {
    if (!compiled) return;
    const requirement = compiled.spec.requirements.find((item) => item.id === requirementId);
    if (!requirement || requirement.lifecycle !== 'CONFIRMED') return;
    const text =
      criterionDrafts[requirementId]?.trim() ||
      `The implementation demonstrates: ${requirement.text}`;
    const requirements = compiled.spec.requirements.map((item) =>
      item.id === requirementId ? confirmAcceptanceCriterionRecord(item, text) : item
    );
    updateCompiled({
      ...compiled.spec,
      requirements,
      acceptanceCriteria: requirements.flatMap((item) => item.acceptanceCriteria),
    });
  }

  function saveRequirementRevision(requirementId: string): void {
    if (!compiled) return;
    const requirement = compiled.spec.requirements.find((item) => item.id === requirementId);
    const text = requirementDrafts[requirementId]?.trim();
    if (!requirement || !text) return;
    if (text === requirement.text) {
      setEditingRequirementId(null);
      return;
    }
    const requirements = compiled.spec.requirements.map((item) =>
      item.id === requirementId
        ? reviseRequirementRecord(item, { text, acceptanceCriteria: [] })
        : item
    );
    setEditingRequirementId(null);
    setCriterionDrafts((values) => ({ ...values, [requirementId]: '' }));
    updateWithTechnologyRecalculation({
      ...compiled.spec,
      requirements,
      acceptanceCriteria: requirements.flatMap((item) => item.acceptanceCriteria),
    });
  }

  function acceptTechnology(): void {
    if (!compiled) return;
    const technologyDecisions = compiled.spec.technologyDecisions.map(acceptTechnologyDecision);
    updateCompiled({ ...compiled.spec, technologyDecisions });
  }

  function rejectTechnology(): void {
    if (!compiled) return;
    const technologyDecisions = compiled.spec.technologyDecisions.map(rejectTechnologyDecision);
    updateCompiled({ ...compiled.spec, technologyDecisions });
  }

  function regenerateTechnology(): void {
    if (!compiled) return;
    updateWithTechnologyRecalculation(compiled.spec);
  }

  function selectTechnologyAlternative(name: string): void {
    if (!compiled) return;
    const decisionArea = compiled.spec.technologyDecisions[0]?.area;
    const technologyDecisions = compiled.spec.technologyDecisions.map((decision) =>
      decision.area === decisionArea ? acceptTechnologyAlternative(decision, name) : decision
    );
    updateCompiled({ ...compiled.spec, technologyDecisions });
  }

  async function addEvidenceFile(file: File): Promise<void> {
    if (!compiled) return;
    const allowedType =
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.type === 'text/plain';
    if (!allowedType || file.size > 10 * 1024 * 1024) {
      setError('Choose an image, PDF, or text file no larger than 10 MB.');
      return;
    }
    setError(null);
    setEvidenceBusy(true);
    try {
      const evidence = createEvidence({
        source: file.name,
        type: file.type.startsWith('image/') ? 'IMAGE' : 'DOCUMENT',
        hash: await hashBytes(await file.arrayBuffer()),
        metadata: { mimeType: file.type || 'application/octet-stream', size: file.size },
      });
      updateCompiled({
        ...compiled.spec,
        evidence: upsertEvidence(compiled.spec.evidence, evidence),
        visual: {
          ...compiled.spec.visual,
          referenceEvidenceIds: [
            ...new Set([...compiled.spec.visual.referenceEvidenceIds, evidence.id]),
          ],
        },
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Evidence could not be added.');
    } finally {
      setEvidenceBusy(false);
    }
  }

  async function addEvidence(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) await addEvidenceFile(file);
  }

  async function addReferenceUrl(url: string): Promise<void> {
    if (!compiled) return;
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Use an http or https URL.');
      }
      const normalized = parsed.toString();
      const evidence = createEvidence({
        type: 'URL',
        source: normalized,
        hash: stableHash(`URL|${normalized}`),
        metadata: { format: 'URL' },
        annotation: 'URL recorded by the user; Reticle did not fetch it.',
      });
      updateCompiled({
        ...compiled.spec,
        evidence: upsertEvidence(compiled.spec.evidence, evidence),
        visual: {
          ...compiled.spec.visual,
          referenceEvidenceIds: [
            ...new Set([...compiled.spec.visual.referenceEvidenceIds, evidence.id]),
          ],
        },
      });
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The URL could not be recorded.');
    }
  }

  async function addColourReference(value: string): Promise<void> {
    if (!compiled) return;
    try {
      const evidence = createColourEvidence(parseColourValues(value));
      updateCompiled({
        ...compiled.spec,
        evidence: upsertEvidence(compiled.spec.evidence, evidence),
        visual: {
          ...compiled.spec.visual,
          referenceEvidenceIds: [
            ...new Set([...compiled.spec.visual.referenceEvidenceIds, evidence.id]),
          ],
        },
      });
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The colour reference could not be added.');
    }
  }

  function removeEvidence(evidenceId: string): void {
    if (!compiled) return;
    updateCompiled(removeEvidenceFromSpec(compiled.spec, evidenceId));
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = parseProjectSpec(await file.text());
      if (!parsed.spec) {
        setError(parsed.error ?? 'ProjectSpec import failed.');
        return;
      }
      persistSpec(parsed.spec);
      setProfile(parsed.spec.project.type);
      setSpec(parsed.spec);
      setEditingQuestionId(null);
      setCompiled(
        getNextQuestion(profileQuestions, parsed.spec.profile.answers, parsed.spec.project.type)
          ? null
          : compileProject(parsed.spec)
      );
      setError(null);
    } catch {
      setError('ProjectSpec import failed while reading the file.');
    }
  }

  function classifyEvidenceItem(evidenceId: string, classification: EvidenceClassification): void {
    if (!compiled) return;
    const evidence = compiled.spec.evidence.find((item) => item.id === evidenceId);
    if (!evidence) return;
    const area = evidenceAreaDrafts[evidenceId] ?? (evidence.palette ? 'COLOUR' : 'OTHER');
    const updatedEvidence = classifyEvidence(evidence, classification, [area]);
    updateCompiled({
      ...compiled.spec,
      evidence: compiled.spec.evidence.map((item) =>
        item.id === evidenceId ? updatedEvidence : item
      ),
    });
  }

  function addConstraint(): void {
    const value = constraintValue.trim();
    if (!compiled || !value) return;
    const constraint = {
      id: stableId('constraint', constraintKind, constraintMode, value),
      status: 'CAPTURED' as const,
      authority: 'USER_STATED' as const,
      sourceIds: [],
      kind: constraintKind,
      mode: constraintMode,
      value,
    };
    updateCompiled({ ...compiled.spec, constraints: [...compiled.spec.constraints, constraint] });
    setConstraintValue('');
  }

  function removeConstraint(constraintId: string): void {
    if (!compiled) return;
    updateCompiled({
      ...compiled.spec,
      constraints: compiled.spec.constraints.filter((item) => item.id !== constraintId),
    });
  }

  function reset(): void {
    setProfile(null);
    setSpec(null);
    setCompiled(null);
    setEditingQuestionId(null);
    setPendingProfile(null);
    setDraft('');
    setSelected([]);
    setCustomDraft('');
    setCriterionDrafts({});
    setRequirementDrafts({});
    setEditingRequirementId(null);
    setEvidenceAreaDrafts({});
    setConstraintValue('');
    setError(null);
  }

  if (!profile || !spec) {
    return (
      <AppShell>
        <div className="reticle-container py-16 sm:py-24">
          <div className="max-w-3xl w-full space-y-10">
            <div className="space-y-4">
              <p className="reticle-label">Start a new project</p>
              <h1 className="text-4xl font-semibold tracking-tight text-primary md:text-5xl">
                What are you defining?
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
                Choose a profile so Reticle can ask the right deterministic questions and build a
                traceable ProjectSpec.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <button
                type="button"
                onClick={() => startProject('WEBSITE')}
                className="reticle-card min-h-52 p-7 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span className="reticle-mono text-xs text-muted-foreground">PROFILE 01</span>
                <span className="mt-5 block text-2xl font-semibold text-primary">
                  Website / Web application
                </span>
                <span className="mt-3 block text-sm leading-6 text-muted-foreground">
                  Routes, users, data, responsive behaviour, accessibility, SEO, and hosting.
                </span>
                <span className="mt-6 block text-sm font-semibold text-primary">
                  Start defining →
                </span>
              </button>
              <button
                type="button"
                onClick={() => startProject('GAME')}
                className="reticle-card min-h-52 p-7 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span className="reticle-mono text-xs text-muted-foreground">PROFILE 02</span>
                <span className="mt-5 block text-2xl font-semibold text-primary">Game</span>
                <span className="mt-3 block text-sm leading-6 text-muted-foreground">
                  Genre, dimensions, camera, controls, player verbs, progression, and engine fit.
                </span>
                <span className="mt-6 block text-sm font-semibold text-primary">
                  Start defining →
                </span>
              </button>
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="reticle-card min-h-32 cursor-not-allowed p-7 text-left opacity-50 md:col-span-2"
              >
                <span className="reticle-mono text-xs text-muted-foreground">PROFILE 03</span>
                <span className="mt-3 block text-xl font-semibold text-foreground">
                  Other / Future profiles
                </span>
                <span className="mt-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Coming later
                </span>
              </button>
            </div>
            <label className="hal-button reticle-primary-action inline-flex cursor-pointer text-xs">
              Import ProjectSpec JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={importProject}
                className="hidden"
                aria-label="Import ProjectSpec JSON"
              />
            </label>
            {savedSpec && (
              <div className="border border-border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-muted-foreground tracking-widest">LOCAL DRAFT FOUND</p>
                  <p className="text-sm mt-2">
                    {savedSpec.project.name} · {savedSpec.project.type}
                  </p>
                </div>
                <button type="button" onClick={resumeSavedProject} className="hal-button text-xs">
                  Resume last spec
                </button>
              </div>
            )}
            {savedState.error && (
              <p role="alert" className="border border-yellow-500/50 p-4 text-sm text-yellow-700">
                Local draft ignored: {savedState.error} Start a new project to create a compatible
                draft.
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-destructive border border-destructive/30 p-3">
                {error}
              </p>
            )}
            <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-6">
              <span>Canonical output: ProjectSpec</span>
              <Link to="/" className="hover:text-primary">
                Back to overview
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (!compiled && currentQuestion) {
    const isMultiple =
      currentQuestion.answerType === 'multiple' || currentQuestion.answerType === 'ordered';
    const isChoice = Boolean(currentQuestion.options);
    const customSelected = selected.includes('other');
    return (
      <AppShell>
        <div className="reticle-container py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="min-w-0 space-y-8">
              <div className="flex items-center justify-between text-xs text-muted-foreground tracking-widest">
                <span>
                  {spec.project.type === 'WEBSITE' ? 'Website definition' : 'Game definition'} ·{' '}
                  {editingQuestionId ? 'EDITING ANSWER' : 'LOCAL-FIRST'}
                </span>
                <span>
                  {editingQuestionId
                    ? 'REVISIT'
                    : `${answeredQuestionCount + 1} OF ${relevantQuestionCount}`}
                </span>
              </div>
              <div className="h-0.5 bg-border">
                <div
                  className="h-full bg-foreground transition-all"
                  style={{
                    width: `${((answeredQuestionCount + 1) / relevantQuestionCount) * 100}%`,
                  }}
                />
              </div>
              <div className="space-y-3">
                <h1>
                  <TypewriterQuestion
                    text={currentQuestion.mainQuestion ?? currentQuestion.prompt}
                    questionId={currentQuestion.id}
                    className="text-3xl md:text-4xl"
                  />
                </h1>
                {(currentQuestion.helpText || currentQuestion.whyThisMatters) && (
                  <div className="space-y-1">
                    {currentQuestion.helpText && (
                      <p className="text-sm text-muted-foreground">{currentQuestion.helpText}</p>
                    )}
                    {currentQuestion.whyThisMatters && (
                      <p className="text-xs text-muted-foreground">
                        Why this matters: {currentQuestion.whyThisMatters}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {pendingProfile && (
                <div role="alert" className="border border-yellow-500/50 p-4 space-y-3 text-sm">
                  <p>
                    Switching to {pendingProfile} prunes answers and derived requirements that
                    belong only to {spec.project.type}. Shared answers are preserved.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button onClick={applyProfileSwitch} className="hal-button text-xs">
                      [ CONFIRM PROFILE SWITCH ]
                    </button>
                    <button
                      onClick={() => setPendingProfile(null)}
                      className="hal-button text-xs text-muted-foreground"
                    >
                      [ CANCEL ]
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 border-y border-border py-3">
                <button onClick={goBackToPreviousQuestion} className="hal-button text-xs">
                  [ BACK ]
                </button>
                {editingQuestionId && (
                  <button
                    onClick={() => {
                      setEditingQuestionId(null);
                      if (
                        !getNextQuestion(profileQuestions, spec.profile.answers, spec.project.type)
                      ) {
                        setCompiled(compileProject(spec));
                      }
                    }}
                    className="hal-button text-xs text-muted-foreground"
                  >
                    [ CANCEL EDIT ]
                  </button>
                )}
                <button
                  onClick={() =>
                    requestProfileSwitch(spec.project.type === 'WEBSITE' ? 'GAME' : 'WEBSITE')
                  }
                  className="hal-button text-xs text-muted-foreground"
                >
                  [ SWITCH TO {spec.project.type === 'WEBSITE' ? 'GAME' : 'WEBSITE'} ]
                </button>
              </div>

              {isChoice && !isMultiple && (
                <div className="grid gap-3 md:grid-cols-2">
                  {currentQuestion.options?.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        commitAnswer(
                          currentQuestion.answerType === 'boolean'
                            ? option.value === 'true'
                            : option.value
                        )
                      }
                      className="reticle-card group p-5 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="text-base font-semibold text-primary">
                          {option.humanLabel ?? option.label}
                        </span>
                        {option.semanticMeaning === 'UNRESOLVED' && (
                          <span className="reticle-mono text-[10px] text-yellow-700">
                            OPEN DECISION
                          </span>
                        )}
                        {option.semanticMeaning === 'DELEGATED' && (
                          <span className="reticle-mono text-[10px] text-muted-foreground">
                            RULES MAY CHOOSE
                          </span>
                        )}
                      </span>
                      {(option.shortHelp || option.helpText) && (
                        <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                          {option.shortHelp ?? option.helpText}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {isMultiple && currentQuestion.options && (
                <div className="space-y-3">
                  <div className="grid gap-3 md:grid-cols-2">
                    {currentQuestion.options.map((option) => {
                      const active = selected.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            setSelected((values) =>
                              active
                                ? values.filter((value) => value !== option.value)
                                : [...values, option.value]
                            )
                          }
                          className={`reticle-card p-5 text-left transition-colors ${active ? 'border-primary bg-muted' : 'hover:border-primary'}`}
                        >
                          <span className="flex items-start justify-between gap-3">
                            <span className="text-base font-semibold text-primary">
                              {active ? 'Selected: ' : ''}
                              {option.humanLabel ?? option.label}
                            </span>
                            {option.semanticMeaning === 'CUSTOM' && (
                              <span className="reticle-mono text-[10px] text-muted-foreground">
                                CUSTOM
                              </span>
                            )}
                          </span>
                          {(option.shortHelp || option.helpText) && (
                            <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                              {option.shortHelp ?? option.helpText}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {customSelected && (
                    <div className="space-y-2 border-l-2 border-primary pl-4">
                      <label htmlFor={`${currentQuestion.id}-custom`} className="reticle-label">
                        Describe the different action
                      </label>
                      <input
                        id={`${currentQuestion.id}-custom`}
                        value={customDraft}
                        onChange={(event) => setCustomDraft(event.target.value)}
                        className="w-full border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:border-primary"
                        placeholder="For example: request a quote"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => commitAnswer(selected)}
                    disabled={selected.length === 0 || (customSelected && !customDraft.trim())}
                    className="hal-button w-full disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue
                  </button>
                </div>
              )}

              {(currentQuestion.answerType === 'text' ||
                currentQuestion.answerType === 'number') && (
                <div className="space-y-3">
                  <label htmlFor={currentQuestion.id} className="reticle-label">
                    Your answer
                  </label>
                  <textarea
                    id={currentQuestion.id}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    autoFocus
                    rows={currentQuestion.id === 'common.requirements' ? 5 : 3}
                    className="w-full bg-transparent border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-foreground"
                    placeholder="Write a clear answer..."
                  />
                  <button
                    onClick={() =>
                      commitAnswer(currentQuestion.answerType === 'number' ? Number(draft) : draft)
                    }
                    className="hal-button w-full"
                  >
                    Continue
                  </button>
                </div>
              )}

              {error && (
                <p className="text-xs text-destructive border border-destructive/30 p-3">{error}</p>
              )}
              <button
                onClick={reset}
                className="text-xs text-muted-foreground hover:text-foreground tracking-widest"
              >
                [ START OVER ]
              </button>
            </div>
            <PrecisionInspector spec={spec} report={lintProjectSpec(spec)} />
          </div>
        </div>
      </AppShell>
    );
  }

  if (!compiled) return null;
  const report = lintProjectSpec(compiled.spec);
  const technology = compiled.spec.technologyDecisions[0];

  return (
    <AppShell>
      <div className="reticle-container py-10">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div>
              <p className="text-xs text-muted-foreground tracking-widest">
                PROJECTSPEC {compiled.spec.project.id}
              </p>
              <h1 className="text-3xl md:text-4xl font-bold hal-text tracking-widest mt-2">
                {compiled.spec.project.name}
              </h1>
              <p className="text-sm text-muted-foreground mt-2">{compiled.spec.project.summary}</p>
            </div>
            <span
              className={`text-xs tracking-widest border px-3 py-2 ${report.status === 'READY_TO_BUILD' ? 'border-green-500 text-green-400' : 'border-yellow-500 text-yellow-400'}`}
            >
              {report.status}
            </span>
          </div>

          <div className="flex flex-wrap gap-3 border-y border-border py-3">
            <button
              onClick={() =>
                editQuestion(profile === 'WEBSITE' ? 'website.frontend' : 'game.engine')
              }
              className="hal-button text-xs"
            >
              [ CHANGE TECHNOLOGY PREFERENCE ]
            </button>
            <button
              onClick={() => requestProfileSwitch(profile === 'WEBSITE' ? 'GAME' : 'WEBSITE')}
              className="hal-button text-xs text-muted-foreground"
            >
              [ SWITCH TO {profile === 'WEBSITE' ? 'GAME' : 'WEBSITE'} ]
            </button>
          </div>

          {pendingProfile && (
            <div role="alert" className="border border-yellow-500/50 p-4 space-y-3 text-sm">
              <p>
                Switching to {pendingProfile} prunes answers and derived requirements that belong
                only to {compiled.spec.project.type}. Evidence, constraints, and shared answers are
                preserved.
              </p>
              <div className="flex flex-wrap gap-3">
                <button onClick={applyProfileSwitch} className="hal-button text-xs">
                  [ CONFIRM PROFILE SWITCH ]
                </button>
                <button
                  onClick={() => setPendingProfile(null)}
                  className="hal-button text-xs text-muted-foreground"
                >
                  [ CANCEL ]
                </button>
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-4">
            <div className="border border-border p-5">
              <p className="text-xs text-muted-foreground tracking-widest">REQUIREMENTS</p>
              <p className="text-3xl hal-text mt-2">{compiled.spec.requirements.length}</p>
            </div>
            <div className="border border-border p-5">
              <p className="text-xs text-muted-foreground tracking-widest">BLOCKERS</p>
              <p className="text-3xl hal-text mt-2">{report.blockingIssues.length}</p>
            </div>
            <div className="border border-border p-5">
              <p className="text-xs text-muted-foreground tracking-widest">PROJECT REFERENCE</p>
              <p className="text-sm hal-text mt-3">{compiled.spec.project.id}</p>
              <p className="text-[10px] text-muted-foreground mt-1">ProjectSpec ID</p>
            </div>
          </div>

          {error && (
            <p className="text-xs text-destructive border border-destructive/30 p-3">{error}</p>
          )}

          {report.blockingIssues.length > 0 && (
            <section role="alert" className="border border-red-500/50 p-6 space-y-3">
              <p className="text-xs text-red-400 tracking-widest">PROJECT IS NOT READY TO BUILD</p>
              <ul className="text-sm text-red-100 space-y-2">
                {report.blockingIssues.map((issue) => (
                  <li key={issue.id}>
                    <span className="font-semibold">{humanReadinessTitle(issue)}</span> —{' '}
                    {humanReadinessMessage(issue)}
                    {issue.relatedIds.length > 0 && (
                      <span className="text-red-300">
                        {' '}
                        Technical IDs: {issue.relatedIds.join(', ')}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {technology && (
            <TechnologyDecisionCard
              decision={technology}
              onAccept={acceptTechnology}
              onReject={rejectTechnology}
              onAlternative={selectTechnologyAlternative}
              onRegenerate={regenerateTechnology}
              onChangePreference={() =>
                editQuestion(profile === 'WEBSITE' ? 'website.frontend' : 'game.engine')
              }
            />
          )}

          <ReferenceTray
            disabled={evidenceBusy}
            onFile={addEvidenceFile}
            onUrl={addReferenceUrl}
            onColours={addColourReference}
          />

          <section className="border border-border p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground tracking-widest">REFERENCES</p>
                <h2 className="text-2xl hal-text mt-2">TELL RETICLE WHAT THIS MEANS</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Classify each reference by what it represents. Reticle records your choice and
                  keeps the original evidence separate from product behaviour.
                </p>
              </div>
              <label className="hal-button text-xs cursor-pointer">
                {evidenceBusy ? '[ HASHING... ]' : '[ ADD REFERENCE ]'}
                <input
                  type="file"
                  accept="image/*,.pdf,.txt"
                  onChange={addEvidence}
                  disabled={evidenceBusy}
                  className="hidden"
                  aria-label="Add image or document evidence"
                />
              </label>
            </div>
            {compiled.spec.evidence.length === 0 ? (
              <p className="text-sm text-muted-foreground border-t border-border pt-4">
                No evidence added. That is valid; references are optional and never inferred.
              </p>
            ) : (
              <div className="space-y-3">
                {compiled.spec.evidence.map((evidence) => (
                  <div
                    key={evidence.id}
                    className="border-t border-border pt-4 grid md:grid-cols-[1fr_auto_auto_auto] gap-3 items-center"
                  >
                    <div>
                      <p className="text-sm">{evidence.source}</p>
                      {evidence.palette && (
                        <div className="mt-3 flex flex-wrap gap-2" aria-label="Colour values">
                          {evidence.palette.map((colour) => (
                            <span key={colour} className="flex items-center gap-1 text-xs">
                              <span
                                className="h-5 w-5 rounded-full border border-border"
                                style={{ backgroundColor: colour }}
                                aria-hidden="true"
                              />
                              {colour}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {evidence.type} · {evidence.hash.slice(0, 16)}…
                      </p>
                    </div>
                    <select
                      aria-label={`Evidence area for ${evidence.source}`}
                      value={
                        evidenceAreaDrafts[evidence.id] ??
                        evidence.classifications.at(-1)?.areas[0] ??
                        (evidence.palette ? 'COLOUR' : 'OTHER')
                      }
                      onChange={(event) =>
                        setEvidenceAreaDrafts((values) => ({
                          ...values,
                          [evidence.id]: event.target.value as EvidenceArea,
                        }))
                      }
                      className="bg-background border border-border px-3 py-2 text-xs"
                    >
                      {EVIDENCE_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`Classification for ${evidence.source}`}
                      value={evidence.classifications.at(-1)?.classification ?? ''}
                      onChange={(event) => {
                        if (event.target.value) {
                          classifyEvidenceItem(
                            evidence.id,
                            event.target.value as EvidenceClassification
                          );
                        }
                      }}
                      className="bg-background border border-border px-3 py-2 text-xs"
                    >
                      <option value="">CLASSIFY…</option>
                      {EVIDENCE_CLASSIFICATIONS.map((classification) => (
                        <option key={classification} value={classification}>
                          {EVIDENCE_CLASSIFICATION_LABELS[classification]}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => removeEvidence(evidence.id)}
                      className="hal-button text-xs text-muted-foreground"
                    >
                      [ REMOVE ]
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="border border-border p-6 space-y-5">
            <div>
              <p className="text-xs text-muted-foreground tracking-widest">PROJECT BOUNDARIES</p>
              <h2 className="text-2xl hal-text mt-2">MAKE CONTRADICTIONS VISIBLE</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Constraints are explicit user statements. Add opposing constraints to see a blocking
                conflict, then remove or revise one.
              </p>
            </div>
            <div className="grid md:grid-cols-[auto_auto_1fr_auto] gap-2">
              <select
                aria-label="Constraint kind"
                value={constraintKind}
                onChange={(event) => setConstraintKind(event.target.value as ConstraintKind)}
                className="bg-background border border-border px-3 py-2 text-xs"
              >
                {CONSTRAINT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
              <select
                aria-label="Constraint mode"
                value={constraintMode}
                onChange={(event) => setConstraintMode(event.target.value as ConstraintMode)}
                className="bg-background border border-border px-3 py-2 text-xs"
              >
                <option value="MUST">MUST</option>
                <option value="MUST_NOT">MUST NOT</option>
              </select>
              <input
                aria-label="Constraint value"
                value={constraintValue}
                onChange={(event) => setConstraintValue(event.target.value)}
                placeholder="Constraint value..."
                className="bg-transparent border border-border px-3 py-2 text-sm focus:outline-none focus:border-foreground"
              />
              <button onClick={addConstraint} className="hal-button text-xs">
                [ ADD ]
              </button>
            </div>
            {compiled.spec.constraints.length > 0 && (
              <div className="space-y-2">
                {compiled.spec.constraints.map((constraint) => (
                  <div
                    key={constraint.id}
                    className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm"
                  >
                    <span>
                      <span className="text-muted-foreground">
                        [{constraint.kind} / {constraint.mode}]
                      </span>{' '}
                      {constraint.value}
                    </span>
                    <button
                      onClick={() => removeConstraint(constraint.id)}
                      className="text-xs text-muted-foreground hover:text-red-400"
                    >
                      [ REMOVE ]
                    </button>
                  </div>
                ))}
              </div>
            )}
            {report.conflicts.length > 0 && (
              <div className="border border-red-500/50 p-4 space-y-2">
                <p className="text-xs text-red-400 tracking-widest">BLOCKING CONFLICTS</p>
                {report.conflicts.map((conflict) => (
                  <div key={conflict.id} className="text-sm text-red-200 space-y-1">
                    <p>WHAT / WHY: {conflict.message}</p>
                    <p className="text-xs text-red-300">
                      CAUSES: {conflict.relatedIds.join(', ') || 'current project state'}
                    </p>
                    <p className="text-xs text-red-300">
                      NEEDED DECISION: remove or revise one of the listed causes, then recheck
                      readiness.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="border border-border p-6 space-y-5">
            <div>
              <p className="text-xs text-muted-foreground tracking-widest">YOUR DECISIONS</p>
              <h2 className="text-2xl hal-text mt-2">CONFIRM MUST REQUIREMENTS</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Confirm the requirement statement first, then confirm its acceptance criterion as a
                separate decision. Missing criteria remain a readiness blocker.
              </p>
            </div>
            <div className="space-y-4">
              {compiled.spec.requirements.map((requirement) => {
                const confirmed = requirement.lifecycle === 'CONFIRMED';
                const criterion = requirement.acceptanceCriteria.at(-1);
                const criterionConfirmed = criterion?.status === 'CONFIRMED';
                const editing = editingRequirementId === requirement.id;
                return (
                  <div key={requirement.id} className="border-t border-border pt-4 space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm">
                          <span className="text-muted-foreground">[{requirement.priority}]</span>{' '}
                          {requirement.text}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {requirement.entityId} · REVISION {requirement.revision}
                        </p>
                      </div>
                      <span
                        className={confirmed ? 'text-xs text-green-400' : 'text-xs text-yellow-400'}
                      >
                        Requirement: {confirmed ? 'Confirmed' : 'Needs your confirmation'}
                      </span>
                    </div>
                    {editing ? (
                      <div className="flex flex-col md:flex-row gap-2">
                        <label htmlFor={`requirement-${requirement.id}`} className="sr-only">
                          Revised requirement wording
                        </label>
                        <input
                          id={`requirement-${requirement.id}`}
                          value={requirementDrafts[requirement.id] ?? requirement.text}
                          onChange={(event) =>
                            setRequirementDrafts((values) => ({
                              ...values,
                              [requirement.id]: event.target.value,
                            }))
                          }
                          className="flex-1 bg-transparent border border-border px-3 py-2 text-sm focus:outline-none focus:border-foreground"
                        />
                        <button
                          onClick={() => saveRequirementRevision(requirement.id)}
                          className="hal-button text-xs"
                        >
                          [ SAVE REVISION ]
                        </button>
                        <button
                          onClick={() => setEditingRequirementId(null)}
                          className="hal-button text-xs text-muted-foreground"
                        >
                          [ CANCEL ]
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setRequirementDrafts((values) => ({
                            ...values,
                            [requirement.id]: requirement.text,
                          }));
                          setEditingRequirementId(requirement.id);
                        }}
                        className="hal-button text-xs"
                      >
                        [ EDIT WORDING ]
                      </button>
                    )}
                    <div className="border-l border-border pl-4 space-y-2">
                      <p
                        className={
                          criterionConfirmed ? 'text-xs text-green-400' : 'text-xs text-yellow-400'
                        }
                      >
                        Criterion:{' '}
                        {criterionConfirmed
                          ? 'Confirmed'
                          : criterion?.notes === 'RULE_SUGGESTED'
                            ? 'Suggested · needs your confirmation'
                            : 'Needs your confirmation'}
                      </p>
                      {criterion?.notes === 'RULE_SUGGESTED' && (
                        <p className="text-xs text-muted-foreground">
                          Suggested by deterministic rules · source {criterion.sourceIds.join(', ')}
                        </p>
                      )}
                      <div className="flex flex-col md:flex-row gap-2">
                        <label htmlFor={`criterion-${requirement.id}`} className="sr-only">
                          Acceptance criterion for {requirement.text}
                        </label>
                        <input
                          id={`criterion-${requirement.id}`}
                          value={
                            criterionDrafts[requirement.id] ??
                            criterion?.text ??
                            `The implementation demonstrates: ${requirement.text}`
                          }
                          onChange={(event) =>
                            setCriterionDrafts((values) => ({
                              ...values,
                              [requirement.id]: event.target.value,
                            }))
                          }
                          className="flex-1 bg-transparent border border-border px-3 py-2 text-sm focus:outline-none focus:border-foreground"
                        />
                        <button
                          onClick={() => confirmAcceptanceCriterion(requirement.id)}
                          disabled={!confirmed}
                          className="hal-button text-xs disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {confirmed ? 'Accept criterion' : 'Confirm requirement first'}
                        </button>
                        {!confirmed && (
                          <button
                            onClick={() => confirmRequirementStatement(requirement.id)}
                            className="hal-button text-xs"
                          >
                            Confirm requirement
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="border border-border p-6 space-y-4">
            <p className="text-xs text-muted-foreground tracking-widest">
              WHAT STILL NEEDS ATTENTION
            </p>
            <div className="grid md:grid-cols-2 gap-3">
              {report.checks.map((check) => (
                <div key={check.id} className="border border-border/70 p-3 text-sm">
                  <span
                    className={
                      check.status === 'PASS'
                        ? 'text-green-400'
                        : check.status === 'WARNING'
                          ? 'text-yellow-400'
                          : 'text-red-400'
                    }
                  >
                    {check.status}
                  </span>
                  <p className="mt-1">{humanReadinessTitle(check)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {humanReadinessMessage(check)}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-2">
                    {check.id} · {check.label}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section
            className="space-y-5 border-t border-border pt-6"
            aria-labelledby="define-exports"
          >
            <div>
              <p className="reticle-label">Implementation handoff</p>
              <h2 id="define-exports" className="mt-2 text-2xl font-semibold text-primary">
                Exports & deliverables
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <button onClick={reset} className="hal-button text-xs">
              [ NEW PROJECT ]
            </button>
            <span className="text-xs text-muted-foreground self-center">
              Saved locally · {profile} profile
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
