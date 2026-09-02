import type { ReadinessCheck } from '@readiness';

const HUMAN_TITLES: Record<string, string> = {
  'project-name': 'Name the project',
  'project-summary': 'Describe the project',
  'profile-fields': 'Finish the few remaining project choices',
  audience: 'Choose the audience',
  platforms: 'Choose where it should work',
  'must-requirements-confirmed': 'Confirm the essential requirements',
  'must-acceptance-criteria': 'Confirm how the essential requirements will be checked',
  'technology-decisions': 'Resolve the technology recommendation',
  conflicts: 'Resolve the choices that conflict',
  unresolved: 'Resolve the open choices',
  'evidence-classification': 'Decide how Reticle should use the references',
  assets: 'Review the asset needs',
};

export function humanReadinessTitle(issue: ReadinessCheck): string {
  return HUMAN_TITLES[issue.id] ?? 'Review this project choice';
}

export function humanReadinessMessage(issue: ReadinessCheck): string {
  const count = issue.relatedIds.length;
  switch (issue.id) {
    case 'must-requirements-confirmed':
      return count === 1
        ? 'One essential requirement still needs your confirmation.'
        : `${count} essential requirements still need your confirmation.`;
    case 'must-acceptance-criteria':
      return count === 1
        ? 'One essential requirement still needs a confirmed way to check it.'
        : `${count} essential requirements still need confirmed ways to check them.`;
    case 'technology-decisions':
      return count === 1
        ? 'One technology choice still needs a decision.'
        : `${count} technology choices still need a decision.`;
    case 'unresolved':
      return count === 1
        ? 'One project decision is still open.'
        : `${count} project decisions are still open.`;
    case 'profile-fields':
      return count === 1
        ? 'One profile question still needs an answer.'
        : `${count} profile questions still need answers.`;
    case 'conflicts':
      return count === 1
        ? 'One choice conflicts with a project rule.'
        : `${count} choices conflict with project rules.`;
    case 'project-name':
      return 'Give the project a name so the workspace can identify it.';
    case 'project-summary':
      return 'Describe the outcome in plain language.';
    case 'audience':
      return 'Say who the product is for.';
    case 'platforms':
      return 'Choose at least one place where the product must work.';
    default:
      return 'Review this project choice before continuing.';
  }
}
