import type { Requirement } from '@project-spec';

export interface ConsumerRequirementSection {
  title: string;
  requirements: Requirement[];
}

/** Group the canonical requirement ledger into a small consumer reading path. */
export function groupConsumerRequirements(
  requirements: Requirement[]
): ConsumerRequirementSection[] {
  const order = ['WHAT PEOPLE CAN DO', 'CONTENT AND ACCOUNTS', 'WHERE IT WORKS', 'HOW IT WORKS'];
  const groups = new Map<string, Requirement[]>();
  for (const requirement of requirements) {
    const title =
      requirement.category === 'FUNCTIONAL'
        ? 'WHAT PEOPLE CAN DO'
        : requirement.category === 'CONTENT' || requirement.category === 'TECHNICAL'
          ? 'CONTENT AND ACCOUNTS'
          : requirement.category === 'PLATFORM' || requirement.category === 'BEHAVIOURAL'
            ? 'WHERE IT WORKS'
            : 'HOW IT WORKS';
    groups.set(title, [...(groups.get(title) ?? []), requirement]);
  }
  return order
    .filter((title) => groups.has(title))
    .map((title) => ({ title, requirements: groups.get(title)! }));
}

export function eligibleConsumerRequirements(
  requirements: Requirement[],
  blockedRequirementIds: string[] = []
): Requirement[] {
  const blocked = new Set(blockedRequirementIds);
  return requirements.filter(
    (requirement) =>
      !blocked.has(requirement.id) &&
      requirement.lifecycle === 'CAPTURED' &&
      requirement.status === 'CAPTURED' &&
      requirement.authority !== 'UNRESOLVED' &&
      requirement.authority !== 'REJECTED'
  );
}

export function consumerRequirementLabel(requirement: Requirement): string {
  return requirement.text
    .replace(/^The product remembers:/i, 'The product remembers:')
    .replace(/^The product stores this data:/i, 'The product remembers:');
}
