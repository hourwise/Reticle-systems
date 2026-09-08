import { useMemo, useState, type FormEvent } from 'react';
import type {
  ConstraintKind,
  ConstraintMode,
  EvidenceArea,
  EvidenceCitation,
  EvidenceItem,
  ProjectType,
  RequirementCategory,
  RequirementPriority,
} from '@project-spec';
import {
  createImageColourCitation,
  createTextEvidenceCitation,
  createWholeEvidenceCitation,
  type EvidencePromotionInput,
  type ExtractedColourSignificance,
} from '@evidence';
import { referenceAreaOptions } from '@/lib/referencePresentation';
import type { EvidenceSourceStatus } from '@/lib/evidenceSourceStore';

interface EvidencePromotionControlsProps {
  evidence: EvidenceItem;
  profile: ProjectType;
  normalizedText?: string;
  sourceStatus?: EvidenceSourceStatus;
  onPromote: (input: EvidencePromotionInput) => boolean | void;
}

const TARGETS = [
  ['PROJECT_NOTE', 'Keep it as a note'],
  ['REQUIREMENT_CANDIDATE', 'Make this something the project needs to do'],
  ['VISUAL_DIRECTION_CANDIDATE', 'Use this as a design reference'],
  ['CONSTRAINT_CANDIDATE', 'Treat this as a project rule'],
  ['EXTRACTED_COLOUR', 'Use an observed colour'],
] as const;

const CATEGORY_OPTIONS: Array<[RequirementCategory, string]> = [
  ['FUNCTIONAL', 'Feature / behaviour'],
  ['CONTENT', 'Content'],
  ['VISUAL', 'Design reference'],
  ['ACCESSIBILITY', 'Accessibility'],
  ['PERFORMANCE', 'Performance'],
  ['SECURITY', 'Security'],
  ['PRIVACY', 'Privacy'],
  ['PLATFORM', 'Platform'],
  ['OPERATIONAL', 'Operations'],
  ['BUSINESS', 'Something else'],
];

const PRIORITY_OPTIONS: Array<[RequirementPriority, string]> = [
  ['MUST', 'Essential'],
  ['SHOULD', 'Important'],
  ['COULD', 'Nice to have'],
  ['WONT', 'Out of scope'],
];

const CONSTRAINT_OPTIONS: Array<[ConstraintKind, string]> = [
  ['OFFLINE', 'Works without an internet connection'],
  ['REMOTE_API', 'Uses an online service'],
  ['ACCOUNTS', 'Uses user accounts'],
  ['PRIVATE_CLOUD_DATA', 'Keeps private data online'],
  ['PLATFORM', 'Works on a particular platform'],
  ['TECHNOLOGY', 'Uses a particular technology'],
  ['CUSTOM', 'A custom project rule'],
];

const SIGNIFICANCE_OPTIONS: Array<[ExtractedColourSignificance, string]> = [
  ['PART_OF_IDENTITY', 'Part of the identity'],
  ['STRONG_PREFERENCE', 'Strong preference'],
  ['INSPIRATION_ONLY', 'Inspiration only'],
  ['AVOID', 'Avoid'],
];

type PromotionTarget = (typeof TARGETS)[number][0];
type WordingMode = 'EXACT' | 'EDITED';

export interface EvidencePromotionEligibilityInput {
  evidence: EvidenceItem;
  target: PromotionTarget | null;
  citation: EvidenceCitation | null;
  category: RequirementCategory | null;
  priority: RequirementPriority | null;
  wording: WordingMode | null;
  editedText: string;
  noteText: string;
  visualArea: EvidenceArea | null;
  visualText: string;
  constraintKind: ConstraintKind | null;
  constraintMode: ConstraintMode | null;
  constraintValue: string;
  significance: ExtractedColourSignificance | null;
}

/**
 * Presentation-level gate for authority-bearing promotion choices.
 * Core promotion functions remain responsible for validating the same values.
 */
export function isEvidencePromotionEligible(input: EvidencePromotionEligibilityInput): boolean {
  const { target, citation } = input;
  if (!target || !citation) return false;

  switch (target) {
    case 'PROJECT_NOTE':
      return Boolean(
        input.noteText.trim() || (citation.kind === 'TEXT_RANGE' && citation.surfaceText.trim())
      );
    case 'REQUIREMENT_CANDIDATE':
      if (citation.kind !== 'TEXT_RANGE' || !input.category || !input.priority || !input.wording) {
        return false;
      }
      return input.wording === 'EXACT'
        ? Boolean(citation.surfaceText.trim())
        : Boolean(input.editedText.trim());
    case 'VISUAL_DIRECTION_CANDIDATE':
      return Boolean(
        input.visualArea &&
        input.visualText.trim() &&
        input.evidence.classifications.some(
          (classification) =>
            classification.authority === 'USER_CONFIRMED' &&
            classification.areas.includes(input.visualArea as EvidenceArea)
        )
      );
    case 'CONSTRAINT_CANDIDATE':
      return Boolean(input.constraintKind && input.constraintMode && input.constraintValue.trim());
    case 'EXTRACTED_COLOUR':
      return Boolean(
        citation.kind === 'IMAGE_FACT' &&
        input.evidence.imageFacts?.status === 'EXTRACTED' &&
        input.evidence.imageFacts.palette.includes(citation.value) &&
        input.significance
      );
  }
}

export function evidencePromotionValidationMessage(
  input: EvidencePromotionEligibilityInput
): string | null {
  const { target, citation } = input;
  if (!target) return 'Choose what this reference should become part of.';
  if (!citation) return 'Choose a passage, image, or other source above first.';

  switch (target) {
    case 'PROJECT_NOTE':
      return input.noteText.trim() ||
        (citation.kind === 'TEXT_RANGE' && citation.surfaceText.trim())
        ? null
        : 'Select text with usable wording or add a note before adding it.';
    case 'REQUIREMENT_CANDIDATE':
      if (citation.kind !== 'TEXT_RANGE') return 'Choose a text passage for a project need.';
      if (!input.category) return 'Choose what kind of project need this is.';
      if (!input.priority) return 'Choose how important this project need is.';
      if (!input.wording) return 'Choose exact wording or edit the wording explicitly.';
      if (input.wording === 'EDITED' && !input.editedText.trim()) {
        return 'Add the project wording; it is required when edit mode is selected.';
      }
      if (input.wording === 'EDITED') return null;
      return citation.surfaceText.trim()
        ? null
        : 'The selected passage has no usable wording. Choose another passage or edit it.';
    case 'VISUAL_DIRECTION_CANDIDATE':
      if (!input.visualArea) return 'Choose which part of the reference matters.';
      if (
        !input.evidence.classifications.some(
          (classification) =>
            classification.authority === 'USER_CONFIRMED' &&
            classification.areas.includes(input.visualArea as EvidenceArea)
        )
      ) {
        return 'Confirm the matching reference classification before adding it.';
      }
      return input.visualText.trim()
        ? null
        : 'Add a short note describing what the project should carry forward.';
    case 'CONSTRAINT_CANDIDATE':
      if (!input.constraintKind) return 'Choose the kind of project rule.';
      if (!input.constraintMode) return 'Choose whether the rule is required or must be avoided.';
      return input.constraintValue.trim() ? null : 'Describe the project rule before adding it.';
    case 'EXTRACTED_COLOUR':
      return input.significance ? null : 'Choose what this observed colour means to the project.';
  }
}

function lineTextAt(normalizedText: string, line: number): { text: string; startOffset: number } {
  const lines = normalizedText.split('\n');
  const startOffset = lines
    .slice(0, line - 1)
    .reduce((total, value) => total + value.length + 1, 0);
  return { text: lines[line - 1] ?? '', startOffset };
}

export default function EvidencePromotionControls({
  evidence,
  profile,
  normalizedText,
  sourceStatus,
  onPromote,
}: EvidencePromotionControlsProps) {
  const [target, setTarget] = useState<PromotionTarget | null>(null);
  const [citation, setCitation] = useState<EvidenceCitation | null>(null);
  const [selectedLabel, setSelectedLabel] = useState('');
  const [category, setCategory] = useState<RequirementCategory | null>(null);
  const [priority, setPriority] = useState<RequirementPriority | null>(null);
  const [wording, setWording] = useState<WordingMode | null>(null);
  const [editedText, setEditedText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [annotation, setAnnotation] = useState('');
  const [visualArea, setVisualArea] = useState<EvidenceArea | null>(null);
  const [visualText, setVisualText] = useState('');
  const [constraintKind, setConstraintKind] = useState<ConstraintKind | null>(null);
  const [constraintMode, setConstraintMode] = useState<ConstraintMode | null>(null);
  const [constraintValue, setConstraintValue] = useState('');
  const [significance, setSignificance] = useState<ExtractedColourSignificance | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const areaOptions = useMemo(
    () => referenceAreaOptions(profile, evidence.type),
    [evidence.type, profile]
  );
  const targetOptions = TARGETS.filter(
    ([value]) =>
      value !== 'EXTRACTED_COLOUR' ||
      (evidence.imageFacts?.status === 'EXTRACTED' && evidence.imageFacts.palette.length > 0)
  );
  const hasTextRecords = Boolean(
    evidence.textFacts?.headings.length || evidence.textFacts?.lists.length
  );
  const hasHtmlFacts = evidence.htmlFacts?.status === 'EXTRACTED';

  function resetTargetSelections(): void {
    setCategory(null);
    setPriority(null);
    setWording(null);
    setEditedText('');
    setNoteText('');
    setAnnotation('');
    setVisualArea(null);
    setVisualText('');
    setConstraintKind(null);
    setConstraintMode(null);
    setConstraintValue('');
    setSignificance(null);
  }

  function resetPromotionState(): void {
    setTarget(null);
    resetTargetSelections();
    setSubmitError(null);
  }

  function handleTargetChange(value: string): void {
    setTarget(value ? (value as PromotionTarget) : null);
    resetTargetSelections();
    setSubmitMessage(null);
    setSubmitError(null);
  }

  function setCitationAndReset(nextCitation: EvidenceCitation | null, label: string): void {
    setCitation(nextCitation);
    setSelectedLabel(label);
    resetPromotionState();
    setSubmitMessage(null);
  }

  function selectTextRecord(text: string, line: number, recordStartOffset: number): void {
    if (!normalizedText) return;
    const lineData = lineTextAt(normalizedText, line);
    const localStart = lineData.text.indexOf(text);
    if (localStart < 0) return;
    try {
      const nextCitation = createTextEvidenceCitation(
        evidence,
        {
          startOffset: lineData.startOffset + localStart,
          endOffset: lineData.startOffset + localStart + text.length,
          startLine: line,
          endLine: line,
          surfaceText: text,
        },
        normalizedText
      );
      setCitationAndReset(nextCitation, `Line ${line}: ${text}`);
    } catch {
      setCitationAndReset(
        null,
        `The extracted line at ${recordStartOffset} is no longer available.`
      );
    }
  }

  function selectWholeImage(): void {
    try {
      setCitationAndReset(createWholeEvidenceCitation(evidence), 'Whole image');
    } catch {
      setCitationAndReset(null, 'The whole image is no longer available.');
    }
  }

  function selectWholeHtml(): void {
    try {
      setCitationAndReset(createWholeEvidenceCitation(evidence), 'Whole HTML file');
    } catch {
      setCitationAndReset(null, 'The HTML evidence is no longer available.');
    }
  }

  function selectImageColour(value: string): void {
    try {
      setCitationAndReset(createImageColourCitation(evidence, value), `Observed colour ${value}`);
    } catch {
      setCitationAndReset(null, 'The observed colour is no longer available.');
    }
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const eligible = isEvidencePromotionEligible({
      evidence,
      target,
      citation,
      category,
      priority,
      wording,
      editedText,
      noteText,
      visualArea,
      visualText,
      constraintKind,
      constraintMode,
      constraintValue,
      significance,
    });
    if (!eligible || !citation || !target) {
      setSubmitError('Choose what you want to use from this reference first.');
      return;
    }

    let accepted: boolean | void;
    if (target === 'PROJECT_NOTE') {
      accepted = onPromote({
        target,
        evidenceId: evidence.id,
        citation,
        text: noteText.trim() || undefined,
        annotation: annotation.trim() || undefined,
      });
    } else if (target === 'REQUIREMENT_CANDIDATE') {
      if (!category || !priority || !wording) return;
      accepted = onPromote({
        target,
        evidenceId: evidence.id,
        citation,
        category,
        priority,
        wording,
        editedText: wording === 'EDITED' ? editedText : undefined,
      });
    } else if (target === 'VISUAL_DIRECTION_CANDIDATE') {
      if (!visualArea) return;
      accepted = onPromote({
        target,
        evidenceId: evidence.id,
        citation,
        area: visualArea,
        text: visualText,
      });
    } else if (target === 'CONSTRAINT_CANDIDATE') {
      if (!constraintKind || !constraintMode) return;
      accepted = onPromote({
        target,
        evidenceId: evidence.id,
        citation,
        kind: constraintKind,
        mode: constraintMode,
        value: constraintValue,
      });
    } else {
      if (!significance) return;
      accepted = onPromote({ target, evidenceId: evidence.id, citation, significance });
    }
    if (accepted === false) {
      setSubmitError(
        'Reticle could not add this to the project. Check the selected source and details.'
      );
      return;
    }
    resetPromotionState();
    setSubmitMessage(
      target === 'VISUAL_DIRECTION_CANDIDATE'
        ? 'Added as a design reference.'
        : target === 'PROJECT_NOTE'
          ? 'Added as a project note.'
          : target === 'REQUIREMENT_CANDIDATE'
            ? 'Added as a project need for review.'
            : target === 'CONSTRAINT_CANDIDATE'
              ? 'Added as a project rule.'
              : 'Added as an observed colour.'
    );
  }

  const eligibility = isEvidencePromotionEligible({
    evidence,
    target,
    citation,
    category,
    priority,
    wording,
    editedText,
    noteText,
    visualArea,
    visualText,
    constraintKind,
    constraintMode,
    constraintValue,
    significance,
  });

  return (
    <details className="border-t border-border pt-4">
      <summary className="cursor-pointer text-sm font-semibold text-primary">
        Use this in my project
      </summary>
      <div className="mt-4 space-y-4">
        <p className="text-xs leading-5 text-muted-foreground">
          Reticle will keep this as a reference until you choose how to use it. Nothing here
          confirms a project need automatically.
        </p>
        {hasTextRecords && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">Text found in this reference</p>
            {!normalizedText && (
              <p className="text-xs text-muted-foreground">
                {sourceStatus === 'MISSING' || sourceStatus === 'CORRUPT'
                  ? 'The original file is not available. Add it again to select a precise passage.'
                  : 'Add the original file again to select a precise passage.'}
              </p>
            )}
            {evidence.textFacts?.headings.map((heading) => (
              <button
                key={`heading-${heading.startOffset}`}
                type="button"
                disabled={!normalizedText}
                onClick={() => selectTextRecord(heading.text, heading.line, heading.startOffset)}
                className="block w-full border border-border px-3 py-2 text-left text-xs disabled:opacity-50"
              >
                Heading · {heading.text} · line {heading.line}
              </button>
            ))}
            {evidence.textFacts?.lists.map((list) => (
              <button
                key={`list-${list.startOffset}`}
                type="button"
                disabled={!normalizedText}
                onClick={() => selectTextRecord(list.text, list.line, list.startOffset)}
                className="block w-full border border-border px-3 py-2 text-left text-xs disabled:opacity-50"
              >
                List item · {list.text} · line {list.line}
              </button>
            ))}
          </div>
        )}
        {evidence.imageFacts?.status === 'EXTRACTED' && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">What this image shows</p>
            <button
              type="button"
              onClick={selectWholeImage}
              className="block w-full border border-border px-3 py-2 text-left text-xs"
            >
              Whole image
            </button>
            <div className="flex flex-wrap gap-2">
              {evidence.imageFacts.palette.map((colour) => (
                <button
                  key={colour}
                  type="button"
                  onClick={() => selectImageColour(colour)}
                  className="inline-flex items-center gap-2 border border-border px-2 py-2 text-xs"
                >
                  <span
                    className="h-4 w-4 rounded-full border border-border"
                    style={{ backgroundColor: colour }}
                    aria-hidden="true"
                  />
                  {colour}
                </button>
              ))}
            </div>
          </div>
        )}
        {hasHtmlFacts && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">What this page shows</p>
            <button
              type="button"
              onClick={selectWholeHtml}
              className="block w-full border border-border px-3 py-2 text-left text-xs"
            >
              Whole HTML file
            </button>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {selectedLabel || 'Choose something from the reference above.'}
        </p>
        <form onSubmit={submit} className="space-y-3 border-t border-border pt-4">
          <label className="block space-y-1 text-xs text-muted-foreground">
            <span>What should it become part of?</span>
            <select
              value={target ?? ''}
              onChange={(event) => handleTargetChange(event.target.value)}
              className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="">Choose what it should become…</option>
              {targetOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {target === 'REQUIREMENT_CANDIDATE' && (
            <>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>What kind of project need is this?</span>
                <select
                  value={category ?? ''}
                  onChange={(event) =>
                    setCategory(
                      event.target.value ? (event.target.value as RequirementCategory) : null
                    )
                  }
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Choose one…</option>
                  {CATEGORY_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>How important is it?</span>
                <select
                  value={priority ?? ''}
                  onChange={(event) =>
                    setPriority(
                      event.target.value ? (event.target.value as RequirementPriority) : null
                    )
                  }
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Choose one…</option>
                  {PRIORITY_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>How should it be worded?</span>
                <select
                  value={wording ?? ''}
                  onChange={(event) =>
                    setWording(event.target.value ? (event.target.value as WordingMode) : null)
                  }
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Choose one…</option>
                  <option value="EXACT">Use exact wording</option>
                  <option value="EDITED">Edit before adding</option>
                </select>
              </label>
              {wording === 'EDITED' && (
                <label className="block space-y-1 text-xs text-muted-foreground">
                  <span>Project wording (required)</span>
                  <textarea
                    value={editedText}
                    onChange={(event) => setEditedText(event.target.value)}
                    placeholder="Write what the project needs to do"
                    aria-required="true"
                    className="min-h-20 w-full border border-border bg-transparent px-3 py-2 text-sm"
                  />
                </label>
              )}
            </>
          )}
          {target === 'PROJECT_NOTE' && (
            <>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>Note (optional)</span>
                <textarea
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder="Keep the selected wording, or add a short note"
                  className="min-h-20 w-full border border-border bg-transparent px-3 py-2 text-sm"
                />
              </label>
              <input
                value={annotation}
                onChange={(event) => setAnnotation(event.target.value)}
                placeholder="Add context if it will help later"
                className="w-full border border-border bg-transparent px-3 py-2 text-sm"
              />
            </>
          )}
          {target === 'VISUAL_DIRECTION_CANDIDATE' && (
            <>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>Which part matters? (required)</span>
                <select
                  value={visualArea ?? ''}
                  aria-label="Which part matters?"
                  onChange={(event) =>
                    setVisualArea(event.target.value ? (event.target.value as EvidenceArea) : null)
                  }
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Choose one…</option>
                  {areaOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>Design note (required)</span>
                <textarea
                  value={visualText}
                  onChange={(event) => setVisualText(event.target.value)}
                  placeholder="What should the project carry forward?"
                  aria-required="true"
                  className="min-h-20 w-full border border-border bg-transparent px-3 py-2 text-sm"
                />
              </label>
            </>
          )}
          {target === 'CONSTRAINT_CANDIDATE' && (
            <>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>Rule type</span>
                <select
                  value={constraintKind ?? ''}
                  onChange={(event) =>
                    setConstraintKind(
                      event.target.value ? (event.target.value as ConstraintKind) : null
                    )
                  }
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Choose one…</option>
                  {CONSTRAINT_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs text-muted-foreground">
                <span>What must the project do?</span>
                <select
                  value={constraintMode ?? ''}
                  onChange={(event) =>
                    setConstraintMode(
                      event.target.value ? (event.target.value as ConstraintMode) : null
                    )
                  }
                  className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Choose one…</option>
                  <option value="MUST">Must have</option>
                  <option value="MUST_NOT">Must avoid</option>
                </select>
              </label>
              <input
                value={constraintValue}
                onChange={(event) => setConstraintValue(event.target.value)}
                placeholder="Describe the project rule"
                className="w-full border border-border bg-transparent px-3 py-2 text-sm"
              />
            </>
          )}
          {target === 'EXTRACTED_COLOUR' && (
            <label className="block space-y-1 text-xs text-muted-foreground">
              <span>What does this observed colour mean?</span>
              <select
                value={significance ?? ''}
                onChange={(event) =>
                  setSignificance(
                    event.target.value ? (event.target.value as ExtractedColourSignificance) : null
                  )
                }
                className="w-full border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">Choose one…</option>
                {SIGNIFICANCE_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="submit"
            disabled={!eligibility}
            aria-describedby="evidence-promotion-reason"
            className="reticle-primary-action text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add it to the project
          </button>
          {!eligibility && (
            <p id="evidence-promotion-reason" className="text-xs text-muted-foreground">
              {evidencePromotionValidationMessage({
                evidence,
                target,
                citation,
                category,
                priority,
                wording,
                editedText,
                noteText,
                visualArea,
                visualText,
                constraintKind,
                constraintMode,
                constraintValue,
                significance,
              })}
            </p>
          )}
          {submitMessage && (
            <p role="status" className="text-xs text-foreground">
              {submitMessage}
            </p>
          )}
          {submitError && (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          )}
        </form>
      </div>
    </details>
  );
}
