import {
  createAcceptanceCriterion,
  createRequirement,
  type Requirement,
} from '../../project-spec/src/index';

/** Apply a human confirmation without changing the requirement text. */
export function confirmRequirement(requirement: Requirement, criterionText: string): Requirement {
  const criterion = createAcceptanceCriterion(requirement.id, criterionText, 'CONFIRMED');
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
  const revised = createRequirement({
    text: patch.text ?? requirement.text,
    category: patch.category ?? requirement.category,
    priority: patch.priority ?? requirement.priority,
    lifecycle: 'CAPTURED',
    authority: 'USER_STATED',
    acceptanceCriteria:
      patch.acceptanceCriteria?.map((criterion) => criterion.text) ??
      requirement.acceptanceCriteria.map((criterion) => criterion.text),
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
