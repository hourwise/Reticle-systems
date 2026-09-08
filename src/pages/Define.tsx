import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  getNextQuestion,
  getDeferredQuestions,
  getRelevantQuestions,
  questionApplies,
  rebuildProjectFromAnswers,
  switchProjectProfile,
  validateAnswer,
  decodeProposalConfirmation,
  deriveWebsitePageProposal,
  deriveWebsiteStoredDataProposal,
  encodeProposalConfirmation,
} from '@question-engine';
import { getProfileDefinition, PRIMARY_PROFILE_TYPES, profileQuestions } from '@profiles';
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
  type RequirementPriority,
} from '@project-spec';
import {
  classifyEvidence,
  createColourEvidence,
  createEvidence,
  attachImageExtraction,
  attachHtmlExtraction,
  extractImageFactsForEvidence,
  extractHtmlFactsForEvidence,
  hashBytes,
  htmlExtractionFailureMessage,
  imageExtractionFailureMessage,
  parseColourInput,
  parseColourValues,
  removeEvidenceFromSpec,
  attachTextExtraction,
  decodeNormalizedText,
  extractTextFactsForEvidence,
  promoteEvidence as promoteEvidenceRecord,
  textExtractionFailureMessage,
  upsertEvidence,
  type EvidencePromotionInput,
} from '@evidence';
import {
  confirmAcceptanceCriterion as confirmAcceptanceCriterionRecord,
  confirmAcceptanceCriterionBatch,
  confirmRequirementBatch,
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
import ConsumerFlowWorkspace, {
  type ConsumerStage,
} from '@components/reticle/ConsumerFlowWorkspace';
import PortableProjectControls from '@components/reticle/PortableProjectControls';
import { downloadPhoenixFile } from '@/lib/phoenixDownload';
import {
  EVIDENCE_SOURCE_MAX_BYTES,
  localEvidenceSourceStore,
  type EvidenceSourceStatus,
} from '@/lib/evidenceSourceStore';
import { restoreLocalEvidenceSources } from '@/lib/evidenceSourcePersistence';
import { LOCAL_SPEC_KEY, loadPhoenixSpec, type PhoenixSavedState } from '@/lib/phoenixStorage';
import { humanReadinessMessage, humanReadinessTitle } from '@/lib/readinessPresentation';
import { eligibleConsumerRequirements, groupConsumerRequirements } from '@/lib/consumerReview';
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
const CONSTRAINT_LABELS: Record<ConstraintKind, string> = {
  OFFLINE: 'Works without an internet connection',
  REMOTE_API: 'Uses an online service',
  ACCOUNTS: 'Uses user accounts',
  PRIVATE_CLOUD_DATA: 'Keeps private data online',
  PLATFORM: 'Works on a particular platform',
  TECHNOLOGY: 'Uses a particular technology',
  CUSTOM: 'A custom project rule',
};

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

function profileLabel(type: ProjectType): string {
  return getProfileDefinition(type).label;
}

function nextProfile(type: ProjectType): ProjectType {
  const index = PRIMARY_PROFILE_TYPES.indexOf(type);
  return PRIMARY_PROFILE_TYPES[(index + 1) % PRIMARY_PROFILE_TYPES.length];
}

const REQUIREMENT_PRIORITY_LABELS: Record<RequirementPriority, string> = {
  MUST: 'Essential',
  SHOULD: 'Important',
  COULD: 'Nice to have',
  WONT: 'Out of scope',
};

function lifecycleLabel(status: ProjectSpec['project']['lifecycle']): string {
  switch (status) {
    case 'READY_TO_BUILD':
      return 'Ready to build';
    case 'NEEDS_DECISIONS':
      return 'Needs a few decisions';
    case 'CONFLICTING':
      return 'Choices need resolving';
    case 'INCOMPLETE':
      return 'Still being defined';
    case 'DRAFT':
      return 'Draft';
  }
}

export default function Define() {
  const location = useLocation();
  const navigate = useNavigate();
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
  const [proposalEditing, setProposalEditing] = useState(false);
  const [proposalCustomDraft, setProposalCustomDraft] = useState('');
  const [criterionDrafts, setCriterionDrafts] = useState<Record<string, string>>({});
  const [requirementDrafts, setRequirementDrafts] = useState<Record<string, string>>({});
  const [editingRequirementId, setEditingRequirementId] = useState<string | null>(null);
  const [evidenceAreaDrafts, setEvidenceAreaDrafts] = useState<Record<string, EvidenceArea>>({});
  const [constraintKind, setConstraintKind] = useState<ConstraintKind>('OFFLINE');
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>('MUST');
  const [constraintValue, setConstraintValue] = useState('');
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [textSources, setTextSources] = useState<Record<string, string>>({});
  const [evidenceSourceStatuses, setEvidenceSourceStatuses] = useState<
    Record<string, EvidenceSourceStatus>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [consumerStage, setConsumerStage] = useState<ConsumerStage | null>(null);
  const [confirmedRequirementCount, setConfirmedRequirementCount] = useState(0);
  const [confirmedCriterionCount, setConfirmedCriterionCount] = useState(0);

  const restoreLocalSources = useCallback(async (nextSpec: ProjectSpec): Promise<void> => {
    const restored = await restoreLocalEvidenceSources(nextSpec);
    setTextSources(restored.textSources);
    setEvidenceSourceStatuses(restored.statuses);
  }, []);

  const openProjectInWorkspace = useCallback(
    (nextSpec: ProjectSpec): void => {
      const needsMoreDefinition = Boolean(
        getNextQuestion(profileQuestions, nextSpec.profile.answers, nextSpec.project.type)
      );
      setSavedState({ spec: nextSpec, error: null });
      setProfile(nextSpec.project.type);
      setSpec(nextSpec);
      setEditingQuestionId(null);
      setPendingProfile(null);
      setCompiled(needsMoreDefinition ? null : compileProject(nextSpec));
      setConsumerStage(needsMoreDefinition ? null : 'REFERENCES');
      setTextSources({});
      setEvidenceSourceStatuses({});
      void restoreLocalSources(nextSpec);
      setError(null);
    },
    [restoreLocalSources]
  );

  const currentQuestion = useMemo(() => {
    if (!spec) return null;
    if (editingQuestionId) {
      return profileQuestions.find((question) => question.id === editingQuestionId) ?? null;
    }
    return getNextQuestion(profileQuestions, spec.profile.answers, spec.project.type);
  }, [editingQuestionId, spec]);

  const shouldAutoOpenPortable =
    typeof location.state === 'object' &&
    location.state !== null &&
    (location.state as { portableProjectOpened?: boolean }).portableProjectOpened === true;

  useEffect(() => {
    if (!shouldAutoOpenPortable || !savedSpec || profile || spec) return;
    openProjectInWorkspace(savedSpec);
    navigate(location.pathname, { replace: true, state: null });
  }, [
    location.pathname,
    navigate,
    openProjectInWorkspace,
    profile,
    savedSpec,
    shouldAutoOpenPortable,
    spec,
  ]);

  const relevantQuestionCount = useMemo(() => {
    if (!spec) return 0;
    return profileQuestions.filter(
      (question) =>
        question.required &&
        (question.profile === 'COMMON' || question.profile === spec.project.type) &&
        questionApplies(question, spec.profile.answers, spec.project.type)
    ).length;
  }, [spec]);

  const answeredQuestionCount = useMemo(() => {
    if (!spec) return 0;
    const deferredQuestionCount = getDeferredQuestions(
      profileQuestions,
      spec.profile.answers,
      spec.project.type
    ).filter((question) => question.required).length;
    return (
      relevantQuestionCount -
      getRelevantQuestions(profileQuestions, spec.profile.answers, spec.project.type).length -
      deferredQuestionCount
    );
  }, [relevantQuestionCount, spec]);

  useEffect(() => {
    if (!currentQuestion || !spec) return;
    const value = spec.profile.answers[currentQuestion.id];
    setDraft(typeof value === 'string' ? value : '');
    setSelected(Array.isArray(value) ? value : typeof value === 'string' ? [value] : []);
    setCustomDraft(
      Array.isArray(value)
        ? (value.find((item) => item.startsWith('custom:'))?.replace(/^custom:/i, '') ?? '')
        : ''
    );
    if (currentQuestion.proposalKind) {
      const existing = spec.profile.answers[currentQuestion.id];
      const proposed =
        currentQuestion.proposalKind === 'WEBSITE_PAGES'
          ? deriveWebsitePageProposal(spec.profile.answers).map((item) => item.label)
          : deriveWebsiteStoredDataProposal(spec.profile.answers).map((item) => item.label);
      setSelected(
        decodeProposalConfirmation(existing).length > 0
          ? decodeProposalConfirmation(existing)
          : proposed
      );
      setProposalEditing(false);
      setProposalCustomDraft('');
    }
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
    setConsumerStage('REFERENCES');
    persist(nextCompiled);
  }

  function commitAnswer(value: unknown): void {
    if (!spec || !currentQuestion) return;
    let answerValue = value;
    if (Array.isArray(value) && value.includes('other')) {
      const custom = customDraft.trim();
      if (!custom) {
        setError('Describe the different action, then try again.');
        return;
      }
      answerValue = value.map((item) => (item === 'other' ? `custom:${custom}` : item));
    }
    if (currentQuestion.proposalKind && typeof value === 'string') {
      answerValue = encodeProposalConfirmation(
        [...decodeProposalConfirmation(value), proposalCustomDraft.trim()]
          .map((item) => item.trim())
          .filter(Boolean)
      );
    }
    const validation = validateAnswer(currentQuestion, answerValue);
    if (!validation.valid) {
      setError(validation.message ?? 'Reticle could not use that answer. Check it and try again.');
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
    setConsumerStage(null);
    setConfirmedRequirementCount(0);
    setConfirmedCriterionCount(0);
    setTextSources({});
    setEvidenceSourceStatuses({});
  }

  function resumeSavedProject(): void {
    if (!savedSpec) return;
    openProjectInWorkspace(savedSpec);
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

  function updateWorkingSpec(nextSpec: ProjectSpec): void {
    if (compiled) {
      updateCompiled(nextSpec);
      return;
    }
    setSpec(nextSpec);
    persistSpec(nextSpec);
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
    setConsumerStage(null);
    setEditingQuestionId(questionId);
    setError(null);
  }

  function editTechnicalChoice(): void {
    if (!spec && !compiled) return;
    const workingSpec = compiled?.spec ?? spec;
    const guidance = workingSpec?.profile.answers['common.guidance'];
    editQuestion(
      guidance === 'GUIDANCE_EXPERT'
        ? profile === 'WEBSITE'
          ? 'website.frontend'
          : profile === 'GAME'
            ? 'game.engine'
            : 'common.guidance'
        : 'common.guidance'
    );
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
    setConsumerStage(null);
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

  function confirmVisibleRequirements(): void {
    if (!compiled) return;
    const visible = eligibleConsumerRequirements(
      compiled.spec.requirements,
      blockedConsumerRequirementIds
    ).map((requirement) => requirement.id);
    const result = confirmRequirementBatch(
      compiled.spec.requirements,
      visible,
      blockedConsumerRequirementIds
    );
    if (result.confirmedIds.length === 0) return;
    setConfirmedRequirementCount(result.confirmedIds.length);
    updateCompiled({
      ...compiled.spec,
      requirements: result.items,
      acceptanceCriteria: result.items.flatMap((item) => item.acceptanceCriteria),
    });
    setConsumerStage('CHECKS');
  }

  function confirmAcceptanceCriterion(requirementId: string, textOverride?: string): void {
    if (!compiled) return;
    const requirement = compiled.spec.requirements.find((item) => item.id === requirementId);
    if (!requirement || requirement.lifecycle !== 'CONFIRMED') return;
    const text = textOverride?.trim() || criterionDrafts[requirementId]?.trim() || '';
    if (!text) {
      setError(
        'Write something you could observe in the finished project, then confirm the check.'
      );
      return;
    }
    const requirements = compiled.spec.requirements.map((item) =>
      item.id === requirementId ? confirmAcceptanceCriterionRecord(item, text) : item
    );
    const allMustCriteriaConfirmed = requirements
      .filter((item) => item.priority === 'MUST' && item.lifecycle !== 'REJECTED')
      .every((item) => item.acceptanceCriteria.at(-1)?.status === 'CONFIRMED');
    updateCompiled({
      ...compiled.spec,
      requirements,
      acceptanceCriteria: requirements.flatMap((item) => item.acceptanceCriteria),
    });
    if (allMustCriteriaConfirmed) setConsumerStage('TECHNOLOGY');
  }

  function confirmSuggestedCriteria(): void {
    if (!compiled) return;
    const visible = compiled.spec.requirements
      .filter(
        (requirement) =>
          requirement.lifecycle !== 'REJECTED' &&
          !blockedConsumerRequirementIds.includes(requirement.id)
      )
      .map((requirement) => requirement.id);
    const result = confirmAcceptanceCriterionBatch(
      compiled.spec.requirements,
      visible,
      blockedConsumerRequirementIds
    );
    if (result.confirmedIds.length === 0) return;
    setConfirmedCriterionCount(result.confirmedIds.length);
    updateCompiled({
      ...compiled.spec,
      requirements: result.items,
      acceptanceCriteria: result.items.flatMap((item) => item.acceptanceCriteria),
    });
    setConsumerStage('TECHNOLOGY');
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
    setConsumerStage('READINESS');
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
    setConsumerStage('READINESS');
  }

  async function addEvidenceFile(file: File): Promise<void> {
    const workingSpec = compiled?.spec ?? spec;
    if (!workingSpec) return;
    const extensionFallback = !file.type || file.type === 'application/octet-stream';
    const isMarkdownFile =
      file.type === 'text/markdown' || (extensionFallback && /\.(md|markdown)$/i.test(file.name));
    const isHtmlFile =
      file.type === 'text/html' || (extensionFallback && /\.html?$/i.test(file.name));
    const contentType = isMarkdownFile
      ? 'text/markdown'
      : isHtmlFile
        ? 'text/html'
        : file.type || 'application/octet-stream';
    const allowedType =
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.type === 'text/plain' ||
      isMarkdownFile ||
      isHtmlFile;
    if (!allowedType || file.size > EVIDENCE_SOURCE_MAX_BYTES) {
      setError('Choose an image, PDF, Markdown, HTML, or text file smaller than 10 MB.');
      return;
    }
    setError(null);
    setEvidenceBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      const type = file.type.startsWith('image/') ? 'IMAGE' : 'DOCUMENT';
      const evidence = createEvidence({
        source: file.name,
        type,
        hash: await hashBytes(bytes),
        metadata: {
          mimeType: contentType,
          size: bytes.byteLength,
        },
      });
      const sourceWrite = await localEvidenceSourceStore.putEvidenceSource(evidence.hash, bytes, {
        contentType,
        byteSize: bytes.byteLength,
      });
      const sourceResult =
        sourceWrite.status === 'AVAILABLE'
          ? await localEvidenceSourceStore.verifyEvidenceSource(evidence.hash)
          : sourceWrite;
      setEvidenceSourceStatuses((values) => ({
        ...values,
        [evidence.id]: sourceResult.status,
      }));
      const evidenceWithFacts =
        type === 'IMAGE'
          ? attachImageExtraction(evidence, await extractImageFactsForEvidence(evidence, bytes))
          : isHtmlFile
            ? attachHtmlExtraction(evidence, await extractHtmlFactsForEvidence(evidence, bytes))
            : type === 'DOCUMENT'
              ? attachTextExtraction(evidence, await extractTextFactsForEvidence(evidence, bytes))
              : evidence;
      if (type === 'DOCUMENT' && evidenceWithFacts.textFacts?.status === 'EXTRACTED') {
        try {
          setTextSources((values) => ({
            ...values,
            [evidenceWithFacts.id]: decodeNormalizedText(bytes),
          }));
        } catch {
          setTextSources((values) => {
            const next = { ...values };
            delete next[evidenceWithFacts.id];
            return next;
          });
        }
      }
      updateWorkingSpec({
        ...workingSpec,
        evidence: upsertEvidence(workingSpec.evidence, evidenceWithFacts),
        visual: {
          ...workingSpec.visual,
          referenceEvidenceIds: [
            ...new Set([...workingSpec.visual.referenceEvidenceIds, evidenceWithFacts.id]),
          ],
        },
      });
      const extractionError =
        imageExtractionFailureMessage(evidenceWithFacts.imageFacts) ??
        htmlExtractionFailureMessage(evidenceWithFacts.htmlFacts) ??
        textExtractionFailureMessage(evidenceWithFacts.textFacts);
      if (extractionError) {
        setError(extractionError);
      } else if (sourceResult.status !== 'AVAILABLE') {
        setError(
          sourceResult.error ??
            'The reference was added, but its original file is not available on this device. Add it again to use its contents.'
        );
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The reference could not be added. Check the file and try again.'
      );
    } finally {
      setEvidenceBusy(false);
    }
  }

  async function addEvidence(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) await addEvidenceFile(file);
  }

  async function reimportEvidenceSource(evidenceId: string, file: File): Promise<void> {
    if (!compiled) return;
    const evidence = compiled.spec.evidence.find((item) => item.id === evidenceId);
    if (!evidence || (!evidence.textFacts && !evidence.imageFacts && !evidence.htmlFacts)) return;
    if (file.size > EVIDENCE_SOURCE_MAX_BYTES) {
      setError('Choose the original file, smaller than 10 MB.');
      return;
    }
    setError(null);
    setEvidenceBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      const actualHash = await hashBytes(bytes);
      if (actualHash.toLowerCase() !== evidence.hash.toLowerCase()) {
        setError('This file does not match the original reference. Choose the original file.');
        return;
      }
      const stored = await localEvidenceSourceStore.putEvidenceSource(evidence.hash, bytes, {
        contentType:
          file.type ||
          (/\.(md|markdown)$/i.test(file.name) ? 'text/markdown' : undefined) ||
          (/\.html?$/i.test(file.name) ? 'text/html' : undefined) ||
          evidence.metadata.mimeType?.toString() ||
          'application/octet-stream',
        byteSize: bytes.byteLength,
      });
      const verified =
        stored.status === 'AVAILABLE'
          ? await localEvidenceSourceStore.verifyEvidenceSource(evidence.hash)
          : stored;
      setEvidenceSourceStatuses((values) => ({ ...values, [evidence.id]: verified.status }));
      if (verified.status !== 'AVAILABLE') {
        setError(
          verified.error ??
            'The original file could not be stored on this device. Check browser storage and try again.'
        );
        return;
      }
      await restoreLocalSources(compiled.spec);
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The original file could not be stored. Try again.'
      );
    } finally {
      setEvidenceBusy(false);
    }
  }

  async function addReferenceUrl(url: string): Promise<void> {
    const workingSpec = compiled?.spec ?? spec;
    if (!workingSpec) return;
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
      updateWorkingSpec({
        ...workingSpec,
        evidence: upsertEvidence(workingSpec.evidence, evidence),
        visual: {
          ...workingSpec.visual,
          referenceEvidenceIds: [
            ...new Set([...workingSpec.visual.referenceEvidenceIds, evidence.id]),
          ],
        },
      });
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The website address could not be added. Check it and try again.'
      );
    }
  }

  async function addColourReference(value: string): Promise<void> {
    const workingSpec = compiled?.spec ?? spec;
    if (!workingSpec) return;
    try {
      const parsed = parseColourInput(value);
      const evidence = createColourEvidence(parsed.values, {
        labels: parsed.labels,
        source: parsed.source,
        vocabularyVersion: parsed.vocabularyVersion,
      });
      updateWorkingSpec({
        ...workingSpec,
        evidence: upsertEvidence(workingSpec.evidence, evidence),
        visual: {
          ...workingSpec.visual,
          referenceEvidenceIds: [
            ...new Set([...workingSpec.visual.referenceEvidenceIds, evidence.id]),
          ],
        },
      });
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The colours could not be added. Check them and try again.'
      );
    }
  }

  function removeEvidence(evidenceId: string): void {
    if (!compiled) return;
    setTextSources((values) => {
      const next = { ...values };
      delete next[evidenceId];
      return next;
    });
    setEvidenceSourceStatuses((values) => {
      const next = { ...values };
      delete next[evidenceId];
      return next;
    });
    updateCompiled(removeEvidenceFromSpec(compiled.spec, evidenceId));
  }

  function promoteEvidence(input: EvidencePromotionInput): boolean {
    if (!compiled) return false;
    const result = promoteEvidenceRecord(compiled.spec, input);
    if (result.error) {
      setError(result.error);
      return false;
    }
    updateCompiled(result.spec);
    setError(result.created ? null : 'That part of the reference is already used by this project.');
    return result.created;
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = parseProjectSpec(await file.text());
      if (!parsed.spec) {
        setError(
          parsed.error ?? 'This project definition could not be opened. Choose a valid file.'
        );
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
      setTextSources({});
      setEvidenceSourceStatuses({});
      setConsumerStage(
        getNextQuestion(profileQuestions, parsed.spec.profile.answers, parsed.spec.project.type)
          ? null
          : 'REFERENCES'
      );
      void restoreLocalSources(parsed.spec);
      setError(null);
    } catch {
      setError('Reticle could not read that project definition. Choose another file.');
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
    setTextSources({});
    setEvidenceSourceStatuses({});
    setConstraintValue('');
    setError(null);
    setConsumerStage(null);
    setConfirmedRequirementCount(0);
    setConfirmedCriterionCount(0);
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
                Choose what you are making so Reticle can ask the right questions and build a clear
                project definition.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              <button
                type="button"
                onClick={() => startProject('WEBSITE')}
                className="reticle-card min-h-52 p-7 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span className="reticle-mono text-xs text-muted-foreground">PROFILE 01</span>
                <span className="mt-5 block text-2xl font-semibold text-primary">Website</span>
                <span className="mt-3 block text-sm leading-6 text-muted-foreground">
                  Pages, content, and things visitors should be able to do.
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
                  Playable controls, challenges, and how progress should work.
                </span>
                <span className="mt-6 block text-sm font-semibold text-primary">
                  Start defining →
                </span>
              </button>
              <button
                type="button"
                onClick={() => startProject('MOBILE_APP')}
                className="reticle-card min-h-52 p-7 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span className="reticle-mono text-xs text-muted-foreground">PROFILE 03</span>
                <span className="mt-5 block text-2xl font-semibold text-primary">Mobile app</span>
                <span className="mt-3 block text-sm leading-6 text-muted-foreground">
                  An app for phones or tablets, including offline and device features.
                </span>
                <span className="mt-6 block text-sm font-semibold text-primary">
                  Start defining →
                </span>
              </button>
            </div>
            <label className="hal-button reticle-primary-action inline-flex cursor-pointer text-xs">
              Open project definition file
              <input
                type="file"
                accept="application/json,.json"
                onChange={importProject}
                className="hidden"
                aria-label="Open project definition file"
              />
            </label>
            <PortableProjectControls
              showSave={false}
              onImported={openProjectInWorkspace}
              onAlreadyPresent={() => {
                if (savedSpec) openProjectInWorkspace(savedSpec);
              }}
            />
            {savedSpec && (
              <div className="border border-border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-muted-foreground tracking-widest">SAVED PROJECT</p>
                  <p className="text-sm mt-2">
                    {savedSpec.project.name} · {profileLabel(savedSpec.project.type)}
                  </p>
                </div>
                <button type="button" onClick={resumeSavedProject} className="hal-button text-xs">
                  Continue this project
                </button>
              </div>
            )}
            {savedState.error && (
              <p role="alert" className="border border-yellow-500/50 p-4 text-sm text-yellow-700">
                Reticle could not open the saved project. Start a new project or open a compatible
                project file.
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-destructive border border-destructive/30 p-3">
                {error}
              </p>
            )}
            <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-6">
              <span>Project definition</span>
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
    const selectedSingleOption = currentQuestion.options?.find((option) =>
      selected.includes(option.value)
    );
    const customSelected =
      selected.includes('other') || selectedSingleOption?.semanticMeaning === 'CUSTOM';
    const isReferenceStep = currentQuestion.id === 'common.references';
    const proposalItems = currentQuestion.proposalKind
      ? currentQuestion.proposalKind === 'WEBSITE_PAGES'
        ? deriveWebsitePageProposal(spec.profile.answers)
        : deriveWebsiteStoredDataProposal(spec.profile.answers)
      : [];
    const questionText =
      currentQuestion.id === 'common.primary-purpose'
        ? `What is this ${getProfileDefinition(spec.project.type).consumerNoun} mainly for?`
        : (currentQuestion.consumerQuestion ??
          currentQuestion.mainQuestion ??
          currentQuestion.prompt);
    return (
      <AppShell>
        <div className="reticle-container py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="min-w-0 space-y-8">
              <div className="flex items-center justify-between text-xs text-muted-foreground tracking-widest">
                <span>
                  {profileLabel(spec.project.type)} definition ·{' '}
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
                    text={questionText}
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
                    Switching to {profileLabel(pendingProfile)} removes answers that only apply to
                    {profileLabel(spec.project.type)}. Your shared answers will stay in place.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button onClick={applyProfileSwitch} className="hal-button text-xs">
                      Switch project type
                    </button>
                    <button
                      onClick={() => setPendingProfile(null)}
                      className="hal-button text-xs text-muted-foreground"
                    >
                      Keep current type
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 border-y border-border py-3">
                <button onClick={goBackToPreviousQuestion} className="hal-button text-xs">
                  Back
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
                    Finish editing
                  </button>
                )}
                <button
                  onClick={() => requestProfileSwitch(nextProfile(spec.project.type))}
                  className="hal-button text-xs text-muted-foreground"
                >
                  Switch to {profileLabel(nextProfile(spec.project.type))}
                </button>
              </div>

              {isReferenceStep && (
                <div className="space-y-4">
                  <ReferenceTray
                    disabled={evidenceBusy}
                    onFile={addEvidenceFile}
                    onUrl={addReferenceUrl}
                    onColours={addColourReference}
                  />
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => commitAnswer('NOT_YET')}
                      className="hal-button text-xs"
                    >
                      Not yet
                    </button>
                    <button
                      type="button"
                      onClick={() => commitAnswer('ADD_REFERENCES')}
                      disabled={spec.evidence.length === 0}
                      className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Continue with these references
                    </button>
                  </div>
                </div>
              )}

              {currentQuestion.proposalKind && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    {proposalItems.length === 0 ? (
                      <p className="border border-border p-4 text-sm text-muted-foreground">
                        Nothing extra is implied by these choices yet.
                      </p>
                    ) : (
                      proposalItems.map((item) => {
                        const active = selected.includes(item.label);
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              if (!proposalEditing) return;
                              setSelected((values) =>
                                active
                                  ? values.filter((value) => value !== item.label)
                                  : [...values, item.label]
                              );
                            }}
                            className={`reticle-card flex w-full items-start gap-3 p-4 text-left ${active ? 'border-primary bg-muted' : ''} ${proposalEditing ? 'cursor-pointer hover:border-primary' : 'cursor-default'}`}
                          >
                            <span className="mt-0.5 text-primary" aria-hidden="true">
                              {active ? '✓' : '○'}
                            </span>
                            <span>
                              <span className="block text-base font-semibold text-primary">
                                {item.label}
                              </span>
                              <span className="mt-1 block text-sm text-muted-foreground">
                                {item.reason}
                              </span>
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                  {(proposalEditing || proposalCustomDraft) && (
                    <div className="space-y-2 border-l-2 border-primary pl-4">
                      <label htmlFor={`${currentQuestion.id}-custom`} className="reticle-label">
                        Add another{' '}
                        {currentQuestion.proposalKind === 'WEBSITE_PAGES'
                          ? 'page'
                          : 'thing to remember'}
                      </label>
                      <input
                        id={`${currentQuestion.id}-custom`}
                        value={proposalCustomDraft}
                        onChange={(event) => setProposalCustomDraft(event.target.value)}
                        className="w-full border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:border-primary"
                        placeholder={
                          currentQuestion.proposalKind === 'WEBSITE_PAGES'
                            ? 'For example: About'
                            : 'For example: ratings'
                        }
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => commitAnswer(encodeProposalConfirmation(selected))}
                      className="reticle-primary-action text-xs"
                    >
                      {currentQuestion.proposalKind === 'WEBSITE_PAGES'
                        ? 'Looks right'
                        : 'Looks right'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setProposalEditing(true)}
                      className="hal-button text-xs"
                    >
                      Change this
                    </button>
                    <button
                      type="button"
                      onClick={() => setProposalEditing(true)}
                      className="hal-button text-xs"
                    >
                      Add another{' '}
                      {currentQuestion.proposalKind === 'WEBSITE_PAGES' ? 'page' : 'item'}
                    </button>
                  </div>
                </div>
              )}

              {isChoice && !isMultiple && !isReferenceStep && !currentQuestion.proposalKind && (
                <div className="grid gap-3 md:grid-cols-2">
                  {currentQuestion.options?.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        if (option.semanticMeaning === 'CUSTOM') {
                          setSelected([option.value]);
                          setCustomDraft('');
                          return;
                        }
                        commitAnswer(
                          currentQuestion.answerType === 'boolean'
                            ? option.value === 'true'
                            : option.value
                        );
                      }}
                      className={`reticle-card group p-5 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${selected.includes(option.value) ? 'border-primary bg-muted' : ''}`}
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="text-base font-semibold text-primary">
                          {option.humanLabel ?? option.label}
                        </span>
                        {option.semanticMeaning === 'UNRESOLVED' && (
                          <span className="reticle-mono text-[10px] text-yellow-700">
                            Decide later
                          </span>
                        )}
                        {option.semanticMeaning === 'DELEGATED' && (
                          <span className="reticle-mono text-[10px] text-muted-foreground">
                            Reticle can recommend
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
                  {customSelected && (
                    <div className="space-y-2 border-l-2 border-primary pl-4 md:col-span-2">
                      <label htmlFor={`${currentQuestion.id}-custom`} className="reticle-label">
                        Add a short description
                      </label>
                      <input
                        id={`${currentQuestion.id}-custom`}
                        value={customDraft}
                        onChange={(event) => setCustomDraft(event.target.value)}
                        className="w-full border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:border-primary"
                        placeholder="Write it in your own words"
                      />
                      <button
                        type="button"
                        onClick={() => commitAnswer(`custom:${customDraft}`)}
                        disabled={!customDraft.trim()}
                        className="hal-button text-xs disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Use this answer
                      </button>
                    </div>
                  )}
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
                                : [
                                    ...values.filter(
                                      (value) =>
                                        !currentQuestion.options?.some(
                                          (candidate) =>
                                            candidate.value === value &&
                                            candidate.semanticMeaning === 'UNRESOLVED'
                                        )
                                    ),
                                    option.value,
                                  ]
                            )
                          }
                          aria-pressed={active}
                          className={`reticle-card p-5 text-left transition-colors ${active ? 'border-primary bg-muted' : 'hover:border-primary'}`}
                        >
                          <span className="flex items-start justify-between gap-3">
                            <span className="text-base font-semibold text-primary">
                              {active ? 'Selected: ' : ''}
                              {option.humanLabel ?? option.label}
                            </span>
                            {option.semanticMeaning === 'CUSTOM' && (
                              <span className="reticle-mono text-[10px] text-muted-foreground">
                                Your own answer
                              </span>
                            )}
                            {option.semanticMeaning === 'UNRESOLVED' && (
                              <span className="reticle-mono text-[10px] text-yellow-700">
                                Decide later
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
                    Save these choices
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
                    placeholder="Write a clear answer"
                  />
                  <button
                    onClick={() =>
                      commitAnswer(currentQuestion.answerType === 'number' ? Number(draft) : draft)
                    }
                    className="hal-button w-full"
                  >
                    Save this answer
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
                Start over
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
  const blockedConsumerRequirementIds = [
    ...report.conflicts.flatMap((conflict) => conflict.relatedIds),
    ...compiled.spec.unresolved.flatMap((item) => item.relatedIds),
  ];
  if (consumerStage) {
    return (
      <AppShell>
        <ConsumerFlowWorkspace
          compiled={compiled}
          profile={profile}
          report={report}
          stage={consumerStage}
          error={error}
          evidenceBusy={evidenceBusy}
          evidenceAreaDrafts={evidenceAreaDrafts}
          setEvidenceAreaDrafts={setEvidenceAreaDrafts}
          constraintKind={constraintKind}
          constraintMode={constraintMode}
          constraintValue={constraintValue}
          setConstraintKind={setConstraintKind}
          setConstraintMode={setConstraintMode}
          setConstraintValue={setConstraintValue}
          confirmedRequirementCount={confirmedRequirementCount}
          confirmedCriterionCount={confirmedCriterionCount}
          onStageChange={setConsumerStage}
          onFile={addEvidenceFile}
          onUrl={addReferenceUrl}
          onColours={addColourReference}
          onClassifyEvidence={classifyEvidenceItem}
          onRemoveEvidence={removeEvidence}
          textSources={textSources}
          evidenceSourceStatuses={evidenceSourceStatuses}
          onReimportEvidence={reimportEvidenceSource}
          onPromoteEvidence={promoteEvidence}
          onConfirmRequirements={confirmVisibleRequirements}
          onConfirmRequirement={confirmRequirementStatement}
          onConfirmCriteria={confirmSuggestedCriteria}
          onConfirmCriterion={confirmAcceptanceCriterion}
          onEditQuestion={editQuestion}
          onAcceptTechnology={acceptTechnology}
          onRejectTechnology={rejectTechnology}
          onAlternative={selectTechnologyAlternative}
          onChangeTechnologyPreference={editTechnicalChoice}
          onAddConstraint={addConstraint}
          onRemoveConstraint={removeConstraint}
          onDownload={downloadPhoenixFile}
          onReset={reset}
        />
      </AppShell>
    );
  }
  const technology = compiled.spec.technologyDecisions[0];
  const visibleReviewRequirements = compiled.spec.requirements.filter(
    (requirement) =>
      requirement.lifecycle !== 'REJECTED' &&
      !blockedConsumerRequirementIds.includes(requirement.id)
  );
  const consumerSections = groupConsumerRequirements(
    visibleReviewRequirements,
    compiled.spec.project.type
  );
  const visibleConsumerRequirements = eligibleConsumerRequirements(
    compiled.spec.requirements,
    blockedConsumerRequirementIds
  );
  const suggestedConsumerCriteria = compiled.spec.requirements.filter(
    (requirement) =>
      visibleReviewRequirements.some((visible) => visible.id === requirement.id) &&
      requirement.lifecycle === 'CONFIRMED' &&
      requirement.acceptanceCriteria.at(-1)?.notes === 'RULE_SUGGESTED' &&
      requirement.acceptanceCriteria.at(-1)?.status === 'UNRESOLVED'
  );
  const customCriterionRequirements = visibleReviewRequirements.filter(
    (requirement) =>
      requirement.lifecycle !== 'REJECTED' &&
      requirement.acceptanceCriteria.at(-1)?.notes !== 'RULE_SUGGESTED' &&
      requirement.acceptanceCriteria.at(-1)?.status !== 'CONFIRMED'
  );

  return (
    <AppShell>
      <div className="reticle-container py-10">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div>
              <p className="text-xs text-muted-foreground tracking-widest">PROJECT DEFINITION</p>
              <h1 className="text-3xl md:text-4xl font-bold hal-text tracking-widest mt-2">
                {compiled.spec.project.name}
              </h1>
              <p className="text-sm text-muted-foreground mt-2">{compiled.spec.project.summary}</p>
            </div>
            <span
              className={`text-xs tracking-widest border px-3 py-2 ${report.status === 'READY_TO_BUILD' ? 'border-green-500 text-green-400' : 'border-yellow-500 text-yellow-400'}`}
            >
              {lifecycleLabel(report.status)}
            </span>
          </div>

          <div className="flex flex-wrap gap-3 border-y border-border py-3">
            <button onClick={() => editTechnicalChoice()} className="hal-button text-xs">
              [ CHANGE TECHNOLOGY PREFERENCE ]
            </button>
            <button
              onClick={() => requestProfileSwitch(nextProfile(profile))}
              className="hal-button text-xs text-muted-foreground"
            >
              [ SWITCH TO {profileLabel(nextProfile(profile)).toUpperCase()} ]
            </button>
          </div>

          {pendingProfile && (
            <div role="alert" className="border border-yellow-500/50 p-4 space-y-3 text-sm">
              <p>
                Switching to {profileLabel(pendingProfile)} prunes answers and derived requirements
                that belong only to {profileLabel(compiled.spec.project.type)}. References, project
                rules, and shared answers are preserved.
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
              <p className="text-xs text-muted-foreground tracking-widest">WHERE THINGS STAND</p>
              <p className="text-sm hal-text mt-3">{report.status.replace(/_/g, ' ')}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Current readiness</p>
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
                  </li>
                ))}
              </ul>
            </section>
          )}

          <details className="border border-border p-4 text-sm">
            <summary className="cursor-pointer font-semibold text-primary">
              Technical details
            </summary>
            <div className="mt-4 space-y-2 text-xs text-muted-foreground">
              <p>ProjectSpec ID: {compiled.spec.project.id}</p>
              <p>
                Requirement IDs:{' '}
                {compiled.spec.requirements.map((item) => item.id).join(', ') || 'none'}
              </p>
              <p>
                Open decision IDs:{' '}
                {compiled.spec.unresolved.map((item) => item.id).join(', ') || 'none'}
              </p>
              <p>Ruleset: {compiled.spec.rulesetVersions.technology}</p>
              <p>Technology catalogue: {technology?.catalogueVersion ?? 'not yet evaluated'}</p>
            </div>
          </details>

          {technology && (
            <TechnologyDecisionCard
              decision={technology}
              onAccept={acceptTechnology}
              onReject={rejectTechnology}
              onAlternative={selectTechnologyAlternative}
              onRegenerate={regenerateTechnology}
              onChangePreference={() => editTechnicalChoice()}
            />
          )}

          <ReferenceTray
            disabled={evidenceBusy}
            onFile={addEvidenceFile}
            onUrl={addReferenceUrl}
            onColours={addColourReference}
          />

          <section className="reticle-card space-y-6 p-6" aria-labelledby="consumer-review">
            <div>
              <p className="reticle-label">Project review</p>
              <h2 id="consumer-review" className="mt-2 text-2xl font-semibold text-primary">
                Here's what Reticle understood
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Check the meaning before anything becomes part of the confirmed build target.
              </p>
            </div>
            <div className="space-y-6">
              {consumerSections.map((section) => (
                <section key={section.title} aria-labelledby={`consumer-${section.title}`}>
                  <h3 id={`consumer-${section.title}`} className="reticle-label">
                    {section.title}
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {section.requirements.map((requirement) => (
                      <li key={requirement.id} className="flex gap-3 text-sm leading-6">
                        <span className="text-primary" aria-hidden="true">
                          ✓
                        </span>
                        <span>{requirement.text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
              <button
                type="button"
                onClick={confirmVisibleRequirements}
                disabled={visibleConsumerRequirements.length === 0}
                className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                Yes, that's right
              </button>
              <span className="text-xs text-muted-foreground">
                {visibleConsumerRequirements.length} item(s) ready for confirmation
              </span>
            </div>
            <details className="border-t border-border pt-4">
              <summary className="cursor-pointer text-sm font-semibold text-primary">
                Change something · Review individually
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">
                Individual wording edits and confirmations remain available below. Technical IDs are
                kept inside this advanced review path.
              </p>
            </details>
          </section>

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
              <p className="text-xs text-muted-foreground tracking-widest">PROJECT RULES</p>
              <h2 className="text-2xl hal-text mt-2">MAKE CONTRADICTIONS VISIBLE</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Project rules are explicit statements. Add opposing rules to see a blocking
                conflict, then remove or revise one.
              </p>
            </div>
            <div className="grid md:grid-cols-[auto_auto_1fr_auto] gap-2">
              <select
                aria-label="Project rule type"
                value={constraintKind}
                onChange={(event) => setConstraintKind(event.target.value as ConstraintKind)}
                className="bg-background border border-border px-3 py-2 text-xs"
              >
                {CONSTRAINT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {CONSTRAINT_LABELS[kind]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Project rule mode"
                value={constraintMode}
                onChange={(event) => setConstraintMode(event.target.value as ConstraintMode)}
                className="bg-background border border-border px-3 py-2 text-xs"
              >
                <option value="MUST">Must have</option>
                <option value="MUST_NOT">Must avoid</option>
              </select>
              <input
                aria-label="Project rule detail"
                value={constraintValue}
                onChange={(event) => setConstraintValue(event.target.value)}
                placeholder="Describe the project rule..."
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
                      NEEDED DECISION: remove or revise one of the listed causes, then recheck
                      readiness.
                    </p>
                    <details className="text-xs text-red-300">
                      <summary className="cursor-pointer">Technical details</summary>
                      <p className="mt-1">
                        Causes: {conflict.relatedIds.join(', ') || 'current project state'}
                      </p>
                    </details>
                  </div>
                ))}
              </div>
            )}
          </section>

          <details className="border border-border p-6">
            <summary className="cursor-pointer text-sm font-semibold text-primary">
              Review individually
            </summary>
            <section className="mt-5 border-t border-border pt-5 space-y-5">
              <div>
                <p className="text-xs text-muted-foreground tracking-widest">YOUR DECISIONS</p>
                <h2 className="text-2xl hal-text mt-2">Individual requirement review</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Confirm the requirement statement first, then confirm how it will be checked as a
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
                            <span className="text-muted-foreground">
                              [{REQUIREMENT_PRIORITY_LABELS[requirement.priority]}]
                            </span>{' '}
                            {requirement.text}
                          </p>
                          <details className="text-xs text-muted-foreground">
                            <summary className="cursor-pointer">Technical details</summary>
                            <p className="mt-1">
                              Requirement ID: {requirement.entityId} · Revision{' '}
                              {requirement.revision}
                            </p>
                          </details>
                        </div>
                        <span
                          className={
                            confirmed ? 'text-xs text-green-400' : 'text-xs text-yellow-400'
                          }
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
                            criterionConfirmed
                              ? 'text-xs text-green-400'
                              : 'text-xs text-yellow-400'
                          }
                        >
                          How we’ll check it:{' '}
                          {criterionConfirmed
                            ? 'Confirmed'
                            : criterion?.notes === 'RULE_SUGGESTED'
                              ? 'Suggested · needs your confirmation'
                              : 'Needs your confirmation'}
                        </p>
                        {criterion?.notes === 'RULE_SUGGESTED' && (
                          <p className="text-xs text-muted-foreground">
                            Suggested by Reticle’s rules · source {criterion.sourceIds.join(', ')}
                          </p>
                        )}
                        <div className="flex flex-col md:flex-row gap-2">
                          <label htmlFor={`criterion-${requirement.id}`} className="sr-only">
                            Check for {requirement.text}
                          </label>
                          <input
                            id={`criterion-${requirement.id}`}
                            value={criterionDrafts[requirement.id] ?? criterion?.text ?? ''}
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
                            {confirmed ? 'Accept check' : 'Confirm requirement first'}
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
          </details>

          <section className="reticle-card space-y-5 p-6" aria-labelledby="criterion-review">
            <div>
              <p className="reticle-label">Suggested checks</p>
              <h2 id="criterion-review" className="mt-2 text-2xl font-semibold text-primary">
                How we'll check it works
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Reticle can batch-confirm only checks it derived deterministically from a visible,
                confirmed requirement. Custom or ambiguous checks stay individual.
              </p>
            </div>
            <div className="space-y-3">
              {suggestedConsumerCriteria.length === 0 ? (
                <p className="border border-border p-4 text-sm text-muted-foreground">
                  No deterministic checks are ready to confirm yet.
                </p>
              ) : (
                suggestedConsumerCriteria.map((requirement) => (
                  <div key={requirement.id} className="border-t border-border pt-3">
                    <p className="text-sm font-semibold text-primary">{requirement.text}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {requirement.acceptanceCriteria.at(-1)?.text}
                    </p>
                  </div>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={confirmSuggestedCriteria}
              disabled={suggestedConsumerCriteria.length === 0}
              className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              Accept these checks
            </button>
            {customCriterionRequirements.length > 0 && (
              <div className="border-t border-border pt-5">
                <p className="text-sm font-semibold text-primary">
                  We need your help checking these
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  What would show that each one works? Use the individual review when a specific
                  check is needed.
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {customCriterionRequirements.map((requirement) => (
                    <li key={requirement.id}>{requirement.text}</li>
                  ))}
                </ul>
              </div>
            )}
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
                  <details className="mt-2 text-[10px] text-muted-foreground">
                    <summary className="cursor-pointer">Technical details</summary>
                    <p className="mt-1">
                      {check.id} · {check.label}
                    </p>
                  </details>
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
              Saved locally · {profileLabel(profile)} profile
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
