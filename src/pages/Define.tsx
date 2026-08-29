import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  applyQuestionAnswer,
  getNextQuestion,
  getRelevantQuestions,
  validateAnswer,
} from '@question-engine';
import { profileQuestions } from '@profiles';
import {
  createEmptyProjectSpec,
  parseProjectSpec,
  stableId,
  type ConstraintKind,
  type ConstraintMode,
  type EvidenceArea,
  type EvidenceClassification,
  type ProjectSpec,
  type ProjectType,
} from '@project-spec';
import { classifyEvidence, createEvidence, hashBytes, upsertEvidence } from '@evidence';
import { confirmRequirement as confirmRequirementRecord } from '@requirements';
import {
  recommendForProject,
  acceptTechnologyDecision,
  acceptTechnologyAlternative,
  rejectTechnologyDecision,
} from '@technology-rules';
import { lintProjectSpec } from '@readiness';
import { compileProject, type CompiledProject } from '@compiler';

const LOCAL_SPEC_KEY = 'reticle:phoenix:latest-spec';
const EVIDENCE_CLASSIFICATIONS: EvidenceClassification[] = [
  'LIKE',
  'DISLIKE',
  'REFERENCE',
  'MUST_MATCH_CHARACTER',
  'INSPIRATION_ONLY',
  'DO_NOT_COPY',
];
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

interface SavedSpecState {
  spec: ProjectSpec | null;
  error: string | null;
}

function loadSavedSpec(): SavedSpecState {
  try {
    const raw = localStorage.getItem(LOCAL_SPEC_KEY);
    if (!raw) return { spec: null, error: null };
    return parseProjectSpec(raw);
  } catch {
    return { spec: null, error: 'Saved draft could not be read from local storage.' };
  }
}

function downloadFile(name: string, contents: string): void {
  const blob = new Blob([contents], {
    type: name.endsWith('.json') ? 'application/json' : 'text/markdown',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function Define() {
  const [profile, setProfile] = useState<ProjectType | null>(null);
  const [spec, setSpec] = useState<ProjectSpec | null>(null);
  const [compiled, setCompiled] = useState<CompiledProject | null>(null);
  const [savedState, setSavedState] = useState<SavedSpecState>(() => loadSavedSpec());
  const savedSpec = savedState.spec;
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [criterionDrafts, setCriterionDrafts] = useState<Record<string, string>>({});
  const [evidenceAreaDrafts, setEvidenceAreaDrafts] = useState<Record<string, EvidenceArea>>({});
  const [constraintKind, setConstraintKind] = useState<ConstraintKind>('OFFLINE');
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>('MUST');
  const [constraintValue, setConstraintValue] = useState('');
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentQuestion = useMemo(() => {
    if (!spec) return null;
    return getNextQuestion(profileQuestions, spec.profile.answers, spec.project.type);
  }, [spec]);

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
    const validation = validateAnswer(currentQuestion, value);
    if (!validation.valid) {
      setError(validation.message ?? 'That answer is not valid.');
      return;
    }
    const updated = applyQuestionAnswer(spec, currentQuestion, value, profileQuestions);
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
    setError(null);
  }

  function resumeSavedProject(): void {
    if (!savedSpec) return;
    setProfile(savedSpec.project.type);
    setSpec(savedSpec);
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

  function confirmRequirement(requirementId: string): void {
    if (!compiled) return;
    const requirement = compiled.spec.requirements.find((item) => item.id === requirementId);
    if (!requirement) return;
    const text =
      criterionDrafts[requirementId]?.trim() ||
      `The implementation demonstrates: ${requirement.text}`;
    const requirements = compiled.spec.requirements.map((item) =>
      item.id === requirementId ? confirmRequirementRecord(item, text) : item
    );
    updateCompiled({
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

  function selectTechnologyAlternative(name: string): void {
    if (!compiled) return;
    const decisionArea = compiled.spec.technologyDecisions[0]?.area;
    const technologyDecisions = compiled.spec.technologyDecisions.map((decision) =>
      decision.area === decisionArea ? acceptTechnologyAlternative(decision, name) : decision
    );
    updateCompiled({ ...compiled.spec, technologyDecisions });
  }

  async function addEvidence(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !compiled) return;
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
      });
    } finally {
      setEvidenceBusy(false);
    }
  }

  function classifyEvidenceItem(evidenceId: string, classification: EvidenceClassification): void {
    if (!compiled) return;
    const area = evidenceAreaDrafts[evidenceId] ?? 'OTHER';
    const evidence = compiled.spec.evidence.find((item) => item.id === evidenceId);
    if (!evidence) return;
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
    setDraft('');
    setSelected([]);
    setCriterionDrafts({});
    setEvidenceAreaDrafts({});
    setConstraintValue('');
    setError(null);
  }

  if (!profile || !spec) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="max-w-3xl w-full space-y-10">
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground tracking-widest">
              RETICLE PHOENIX / LOCAL-FIRST DEFINITION
            </p>
            <h1 className="text-4xl md:text-5xl font-bold hal-text tracking-widest">
              DEFINE BEFORE YOU BUILD.
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl">
              Turn an incomplete idea into a structured ProjectSpec. No account, model provider, or
              network connection is required.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <button
              onClick={() => startProject('WEBSITE')}
              className="border border-border p-6 text-left hover:border-foreground transition-colors space-y-3"
            >
              <span className="text-xs tracking-widest text-muted-foreground">PROFILE 01</span>
              <span className="block text-2xl hal-text">WEBSITE / WEB APP</span>
              <span className="block text-sm text-muted-foreground">
                Routes, users, data, responsive behaviour, accessibility, SEO, and hosting.
              </span>
            </button>
            <button
              onClick={() => startProject('GAME')}
              className="border border-border p-6 text-left hover:border-foreground transition-colors space-y-3"
            >
              <span className="text-xs tracking-widest text-muted-foreground">PROFILE 02</span>
              <span className="block text-2xl hal-text">GAME</span>
              <span className="block text-sm text-muted-foreground">
                Genre, dimensions, camera, controls, player verbs, progression, and engine fit.
              </span>
            </button>
          </div>
          {savedSpec && (
            <div className="border border-border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground tracking-widest">LOCAL DRAFT FOUND</p>
                <p className="text-sm mt-2">
                  {savedSpec.project.name} · {savedSpec.project.type}
                </p>
              </div>
              <button onClick={resumeSavedProject} className="hal-button text-xs">
                [ RESUME LAST SPEC ]
              </button>
            </div>
          )}
          {savedState.error && (
            <p className="border border-yellow-500/50 p-4 text-sm text-yellow-200">
              LOCAL DRAFT IGNORED: {savedState.error} Start a new project to create a compatible
              draft.
            </p>
          )}
          <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-6">
            <span>CANONICAL OUTPUT: PROJECTSPEC</span>
            <Link to="/" className="hover:text-foreground">
              [ BACK ]
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!compiled && currentQuestion) {
    const isMultiple =
      currentQuestion.answerType === 'multiple' || currentQuestion.answerType === 'ordered';
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="max-w-2xl w-full space-y-8">
          <div className="flex items-center justify-between text-xs text-muted-foreground tracking-widest">
            <span>{spec.project.type} PROFILE / NO LLM</span>
            <span>
              {answeredQuestionCount + 1} OF {relevantQuestionCount}
            </span>
          </div>
          <div className="h-0.5 bg-border">
            <div
              className="h-full bg-foreground transition-all"
              style={{ width: `${((answeredQuestionCount + 1) / relevantQuestionCount) * 100}%` }}
            />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl font-bold hal-text tracking-widest leading-relaxed">
              {currentQuestion.prompt}
            </h1>
            {currentQuestion.helpText && (
              <p className="text-sm text-muted-foreground">{currentQuestion.helpText}</p>
            )}
          </div>

          {currentQuestion.options &&
            !isMultiple &&
            currentQuestion.answerType !== 'text' &&
            currentQuestion.answerType !== 'number' && (
              <div className="grid md:grid-cols-2 gap-3">
                {currentQuestion.options.map((option) => (
                  <button
                    key={option.value}
                    onClick={() =>
                      commitAnswer(
                        currentQuestion.answerType === 'boolean'
                          ? option.value === 'true'
                          : option.value
                      )
                    }
                    className="hal-button text-left"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

          {isMultiple && currentQuestion.options && (
            <div className="space-y-3">
              <div className="grid md:grid-cols-2 gap-3">
                {currentQuestion.options.map((option) => {
                  const active = selected.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      onClick={() =>
                        setSelected((values) =>
                          active
                            ? values.filter((value) => value !== option.value)
                            : [...values, option.value]
                        )
                      }
                      className={`hal-button text-left ${active ? 'bg-foreground text-background' : ''}`}
                    >
                      {active ? '[ SELECTED ] ' : ''}
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => commitAnswer(selected)} className="hal-button w-full">
                [ CONTINUE ]
              </button>
            </div>
          )}

          {(currentQuestion.answerType === 'text' || currentQuestion.answerType === 'number') && (
            <div className="space-y-3">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    commitAnswer(draft);
                  }
                }}
                autoFocus
                rows={currentQuestion.id === 'common.requirements' ? 5 : 3}
                className="w-full bg-transparent border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-foreground"
                placeholder="Type your answer..."
              />
              <button
                onClick={() =>
                  commitAnswer(currentQuestion.answerType === 'number' ? Number(draft) : draft)
                }
                className="hal-button w-full"
              >
                [ CONTINUE ]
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
      </div>
    );
  }

  if (!compiled) return null;
  const report = lintProjectSpec(compiled.spec);
  const technology = compiled.spec.technologyDecisions[0];

  return (
    <div className="px-4 py-10">
      <div className="max-w-5xl mx-auto space-y-8">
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
            <p className="text-xs text-muted-foreground tracking-widest">CANONICAL ID</p>
            <p className="text-sm hal-text mt-3">{compiled.spec.project.id}</p>
          </div>
        </div>

        {error && (
          <p className="text-xs text-destructive border border-destructive/30 p-3">{error}</p>
        )}

        {technology && (
          <section className="border border-border p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground tracking-widest">
                  DETERMINISTIC TECHNOLOGY RECOMMENDATION
                </p>
                <h2 className="text-2xl hal-text mt-2">
                  {technology.selected ?? 'NO ELIGIBLE TECHNOLOGY'}
                </h2>
              </div>
              <span className="text-xs border border-border px-2 py-1">
                {technology.score ?? '—'} / 100
              </span>
            </div>
            <ul className="text-sm text-muted-foreground space-y-1">
              {technology.reasons.map((reason) => (
                <li key={reason}>+ {reason}</li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Alternatives:{' '}
              {technology.alternatives
                .map((alternative) => `${alternative.name} (${alternative.score})`)
                .join(', ') || 'none'}
            </p>
            {technology.status !== 'USER_CONFIRMED' && technology.selected && (
              <div className="flex flex-wrap gap-3">
                <button onClick={acceptTechnology} className="hal-button">
                  [ ACCEPT {technology.selected.toUpperCase()} ]
                </button>
                <button onClick={rejectTechnology} className="hal-button text-muted-foreground">
                  [ REJECT ]
                </button>
              </div>
            )}
            {technology.status === 'REJECTED' && technology.alternatives.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground tracking-widest">
                  SELECT AN ALTERNATIVE
                </p>
                <div className="flex flex-wrap gap-3">
                  {technology.alternatives.map((alternative) => (
                    <button
                      key={alternative.name}
                      onClick={() => selectTechnologyAlternative(alternative.name)}
                      className="hal-button text-xs"
                    >
                      [ ACCEPT {alternative.name.toUpperCase()} · {alternative.score} ]
                    </button>
                  ))}
                </div>
              </div>
            )}
            {technology.status === 'USER_CONFIRMED' && (
              <p className="text-xs text-green-400 tracking-widest">USER CONFIRMED</p>
            )}
          </section>
        )}

        <section className="border border-border p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground tracking-widest">EVIDENCE BOARD</p>
              <h2 className="text-2xl hal-text mt-2">REFERENCE CLASSIFICATION</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Add a local image or document. Reticle records its hash and waits for your explicit
                classification.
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
                  className="border-t border-border pt-4 grid md:grid-cols-[1fr_auto_auto] gap-3 items-center"
                >
                  <div>
                    <p className="text-sm">{evidence.source}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {evidence.type} · {evidence.hash.slice(0, 16)}…
                    </p>
                  </div>
                  <select
                    value={
                      evidenceAreaDrafts[evidence.id] ??
                      evidence.classifications.at(-1)?.areas[0] ??
                      'OTHER'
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
                        {classification}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border border-border p-6 space-y-5">
          <div>
            <p className="text-xs text-muted-foreground tracking-widest">CONSTRAINT QUEUE</p>
            <h2 className="text-2xl hal-text mt-2">MAKE CONTRADICTIONS VISIBLE</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Constraints are explicit user statements. Add opposing constraints to see a blocking
              conflict, then remove or revise one.
            </p>
          </div>
          <div className="grid md:grid-cols-[auto_auto_1fr_auto] gap-2">
            <select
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
              value={constraintMode}
              onChange={(event) => setConstraintMode(event.target.value as ConstraintMode)}
              className="bg-background border border-border px-3 py-2 text-xs"
            >
              <option value="MUST">MUST</option>
              <option value="MUST_NOT">MUST NOT</option>
            </select>
            <input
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
                <p key={conflict.id} className="text-sm text-red-200">
                  {conflict.message}
                </p>
              ))}
            </div>
          )}
        </section>

        <section className="border border-border p-6 space-y-5">
          <div>
            <p className="text-xs text-muted-foreground tracking-widest">HUMAN DECISION QUEUE</p>
            <h2 className="text-2xl hal-text mt-2">CONFIRM MUST REQUIREMENTS</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Each acceptance criterion below is a draft until you confirm it. Reticle does not
              silently promote captured statements into requirements.
            </p>
          </div>
          <div className="space-y-4">
            {compiled.spec.requirements.map((requirement) => {
              const confirmed = requirement.lifecycle === 'CONFIRMED';
              return (
                <div key={requirement.id} className="border-t border-border pt-4 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <p className="text-sm">
                      <span className="text-muted-foreground">[{requirement.priority}]</span>{' '}
                      {requirement.text}
                    </p>
                    {confirmed && <span className="text-xs text-green-400">CONFIRMED</span>}
                  </div>
                  {!confirmed && (
                    <div className="flex flex-col md:flex-row gap-2">
                      <input
                        value={
                          criterionDrafts[requirement.id] ??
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
                        onClick={() => confirmRequirement(requirement.id)}
                        className="hal-button text-xs"
                      >
                        [ CONFIRM ]
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="border border-border p-6 space-y-4">
          <p className="text-xs text-muted-foreground tracking-widest">READINESS LINTER</p>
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
                <p className="mt-1">{check.label}</p>
                <p className="text-xs text-muted-foreground mt-1">{check.message}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap gap-3 border-t border-border pt-6">
          {Object.entries(compiled.files).map(([name, contents]) => (
            <button
              key={name}
              onClick={() => downloadFile(name, contents)}
              className="hal-button text-xs"
            >
              [ EXPORT {name.toUpperCase()} ]
            </button>
          ))}
          <button onClick={reset} className="hal-button text-xs">
            [ NEW PROJECT ]
          </button>
          <span className="text-xs text-muted-foreground self-center">
            Saved locally · {profile} profile
          </span>
        </div>
      </div>
    </div>
  );
}
