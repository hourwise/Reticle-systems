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
      let title = 'WHAT PEOPLE CAN DO';
      if (profile === 'WEBSITE') {
        title = sourceIds.some((id) =>
          ['website.content-types', 'website.content-ownership'].includes(id)
        )
          ? 'PAGES AND CONTENT'
          : sourceIds.some((id) =>
                ['website.auth', 'website.data', 'website.stored-data-proposal'].includes(id)
              )
            ? 'ACCOUNTS AND DATA'
            : sourceIds.some((id) => ['website.forms', 'website.external-service'].includes(id))
              ? 'FORMS AND CONNECTIONS'
              : sourceIds.some((id) =>
                    [
                      'website.devices',
                      'website.responsive',
                      'website.accessibility',
                      'website.seo',
                    ].includes(id)
                  )
                ? 'DEVICES'
                : 'WHAT PEOPLE CAN DO';
      } else if (profile === 'GAME') {
        title = sourceIds.includes('game.controls')
          ? 'CONTROLS'
          : sourceIds.includes('game.progression')
            ? 'WORLD AND PROGRESSION'
            : sourceIds.includes('game.multiplayer')
              ? 'SAVE AND MULTIPLAYER'
              : sourceIds.includes('game.platforms')
                ? 'PLATFORMS'
                : sourceIds.some((id) =>
                      ['game.genre', 'game.dimensions', 'game.camera'].includes(id)
                    )
                  ? 'PLAYER EXPERIENCE'
                  : 'CORE PLAY';
      } else {
        title = sourceIds.some((id) => ['mobile.devices', 'mobile.platforms'].includes(id))
          ? 'DEVICES AND PLATFORMS'
          : sourceIds.some((id) => ['mobile.accounts', 'mobile.data'].includes(id))
            ? 'ACCOUNTS AND DATA'
            : sourceIds.some((id) => ['mobile.offline', 'mobile.device-features'].includes(id))
              ? 'OFFLINE AND DEVICE FEATURES'
              : sourceIds.includes('mobile.notifications')
                ? 'NOTIFICATIONS'
                : sourceIds.includes('mobile.distribution')
                  ? 'DISTRIBUTION'
                  : 'WHAT THE APP DOES';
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
