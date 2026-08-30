import {
  createAcceptanceCriterion,
  createRequirement,
  type Requirement,
} from '../../project-spec/src/index';

export interface BatchConfirmationResult<T> {
  items: T[];
  confirmedIds: string[];
  skippedIds: string[];
}

function isRequirementBatchEligible(requirement: Requirement): boolean {
  return (
    requirement.lifecycle === 'CAPTURED' &&
    requirement.status === 'CAPTURED' &&
    requirement.authority !== 'UNRESOLVED' &&
    requirement.authority !== 'REJECTED' &&
    !requirement.conflictKey?.startsWith('UNRESOLVED')
  );
}

/**
 * Confirm only the visible, eligible requirement IDs supplied by the review
 * surface. The returned IDs are an explicit audit-friendly transition for
 * every item that was actually confirmed.
 */
export function confirmRequirementBatch(
  requirements: Requirement[],
  visibleRequirementIds: string[],
  blockedRequirementIds: string[] = []
): BatchConfirmationResult<Requirement> {
  const visible = new Set(visibleRequirementIds);
  const blocked = new Set(blockedRequirementIds);
  const confirmedIds: string[] = [];
  const skippedIds: string[] = [];
  const items = requirements.map((requirement) => {
    if (
      !visible.has(requirement.id) ||
      blocked.has(requirement.id) ||
      !isRequirementBatchEligible(requirement)
    ) {
      if (visible.has(requirement.id)) skippedIds.push(requirement.id);
      return requirement;
    }
    confirmedIds.push(requirement.id);
    return confirmRequirementStatement(requirement);
  });
  return { items, confirmedIds: confirmedIds.sort(), skippedIds: skippedIds.sort() };
}

function isCriterionBatchEligible(requirement: Requirement): boolean {
  const criterion = requirement.acceptanceCriteria.at(-1);
  return Boolean(
    requirement.lifecycle === 'CONFIRMED' &&
    criterion &&
    criterion.status === 'UNRESOLVED' &&
    criterion.authority === 'DERIVED' &&
    criterion.notes === 'RULE_SUGGESTED' &&
    criterion.sourceIds.length > 0
  );
}

/** Confirm only deterministic, provenance-linked suggested criteria. */
export function confirmAcceptanceCriterionBatch(
  requirements: Requirement[],
  visibleRequirementIds: string[],
  blockedRequirementIds: string[] = []
): BatchConfirmationResult<Requirement> {
  const visible = new Set(visibleRequirementIds);
  const blocked = new Set(blockedRequirementIds);
  const confirmedIds: string[] = [];
  const skippedIds: string[] = [];
  const items = requirements.map((requirement) => {
    if (
      !visible.has(requirement.id) ||
      blocked.has(requirement.id) ||
      !isCriterionBatchEligible(requirement)
    ) {
      if (visible.has(requirement.id)) skippedIds.push(requirement.id);
      return requirement;
    }
    const criterion = requirement.acceptanceCriteria.at(-1)!;
    confirmedIds.push(requirement.id);
    return confirmAcceptanceCriterion(requirement, criterion.text);
  });
  return { items, confirmedIds: confirmedIds.sort(), skippedIds: skippedIds.sort() };
}

/** Apply a human confirmation without changing the requirement text. */
export function confirmRequirement(requirement: Requirement, criterionText: string): Requirement {
  return confirmAcceptanceCriterion(confirmRequirementStatement(requirement), criterionText);
}

/** Confirm the requirement statement while leaving its acceptance criteria untouched. */
export function confirmRequirementStatement(requirement: Requirement): Requirement {
  return {
    ...requirement,
    status: 'CONFIRMED',
    authority: 'USER_CONFIRMED',
    lifecycle: 'CONFIRMED',
  };
}

/** Confirm exactly one user-supplied acceptance criterion for a requirement. */
export function confirmAcceptanceCriterion(
  requirement: Requirement,
  criterionText: string
): Requirement {
  const criterion = {
    ...createAcceptanceCriterion(requirement.id, criterionText, 'CONFIRMED'),
    authority: 'USER_CONFIRMED' as const,
    sourceIds: [requirement.id],
  };
  return {
    ...requirement,
    status: 'CONFIRMED',
    authority: 'USER_CONFIRMED',
    lifecycle: 'CONFIRMED',
    acceptanceCriteria: [criterion],
  };
}

export function rejectRequirement(requirement: Requirement): Requirement {
  return {
    ...requirement,
    status: 'REJECTED',
    authority: 'REJECTED',
    lifecycle: 'REJECTED',
  };
}

/**
 * Revise semantic content without creating a new requirement entity. The
 * entity ID remains the trace anchor while the content digest and revision
 * make the wording change explicit.
 */
export function reviseRequirement(
  requirement: Requirement,
  patch: Partial<
    Pick<Requirement, 'text' | 'category' | 'priority' | 'acceptanceCriteria' | 'tags'>
  >
): Requirement {
  const statementChanged =
    patch.text !== undefined || patch.category !== undefined || patch.priority !== undefined;
  const revised = createRequirement({
    text: patch.text ?? requirement.text,
    category: patch.category ?? requirement.category,
    priority: patch.priority ?? requirement.priority,
    lifecycle: 'CAPTURED',
    authority: 'USER_STATED',
    acceptanceCriteria:
      patch.acceptanceCriteria?.map((criterion) => criterion.text) ??
      (statementChanged ? [] : requirement.acceptanceCriteria.map((criterion) => criterion.text)),
    tags: patch.tags ?? requirement.tags,
    sourceIds: requirement.sourceIds,
    entityId: requirement.entityId,
    revision: requirement.revision + 1,
    previousContentDigest: requirement.contentDigest,
  });
  return {
    ...revised,
    id: requirement.id,
    sourceIds: [...new Set([...requirement.sourceIds, ...revised.sourceIds])].sort(),
  };
}
