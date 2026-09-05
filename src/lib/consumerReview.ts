import type { ProjectType, Requirement } from '@project-spec';

export interface ConsumerRequirementSection {
  title: string;
  requirements: Requirement[];
}

/** Group the canonical requirement ledger into a small consumer reading path. */
export function groupConsumerRequirements(
  requirements: Requirement[],
  profile?: ProjectType
): ConsumerRequirementSection[] {
  if (profile) {
    const groups = new Map<string, Requirement[]>();
    for (const requirement of requirements) {
      const sourceIds = requirement.sourceIds;
      let title = 'What people can do';
      if (profile === 'WEBSITE') {
        title = sourceIds.some((id) =>
          ['website.content-types', 'website.content-ownership'].includes(id)
        )
          ? 'Pages and content'
          : sourceIds.some((id) =>
                ['website.auth', 'website.data', 'website.stored-data-proposal'].includes(id)
              )
            ? 'Accounts and data'
            : sourceIds.some((id) => ['website.forms', 'website.external-service'].includes(id))
              ? 'Forms and connections'
              : sourceIds.some((id) =>
                    [
                      'website.devices',
                      'website.responsive',
                      'website.accessibility',
                      'website.seo',
                    ].includes(id)
                  )
                ? 'Devices'
                : 'What visitors can do';
      } else if (profile === 'GAME') {
        title = sourceIds.includes('game.controls')
          ? 'Controls'
          : sourceIds.includes('game.progression')
            ? 'Challenge and progression'
            : sourceIds.includes('game.multiplayer')
              ? 'Saving and multiplayer'
              : sourceIds.includes('game.platforms')
                ? 'Platforms'
                : sourceIds.some((id) =>
                      ['game.genre', 'game.dimensions', 'game.camera'].includes(id)
                    )
                  ? 'The player'
                  : 'What the player does';
      } else {
        title = sourceIds.some((id) => ['mobile.devices', 'mobile.platforms'].includes(id))
          ? 'Devices and platforms'
          : sourceIds.some((id) => ['mobile.accounts', 'mobile.data'].includes(id))
            ? 'Accounts and data'
            : sourceIds.some((id) => ['mobile.offline', 'mobile.device-features'].includes(id))
              ? 'Offline and device features'
              : sourceIds.includes('mobile.notifications')
                ? 'Notifications'
                : sourceIds.includes('mobile.distribution')
                  ? 'Devices and platforms'
                  : 'What people can do';
      }
      groups.set(title, [...(groups.get(title) ?? []), requirement]);
    }
    return [...groups.entries()].map(([title, groupedRequirements]) => ({
      title,
      requirements: groupedRequirements,
    }));
  }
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
