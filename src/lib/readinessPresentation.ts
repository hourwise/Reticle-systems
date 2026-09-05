import type { ReadinessCheck } from '@readiness';

const HUMAN_TITLES: Record<string, string> = {
  'project-name': 'Name the project',
  'project-summary': 'Describe the project',
  'profile-fields': 'Finish the remaining project choices',
  audience: 'Choose the audience',
  platforms: 'Choose where it should work',
  'must-requirements-confirmed': 'Confirm the essential requirements',
  'must-acceptance-criteria': 'Add a way to check each important requirement',
  'technology-decisions': 'Choose a technical setup',
  conflicts: 'Choose between the conflicting project rules',
  unresolved: 'Make the remaining project choices',
  'evidence-classification': 'Say what each reference means',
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
        ? 'One important requirement still needs a way to check it.'
        : `${count} important requirements still need a way to check them.`;
    case 'technology-decisions':
      return count === 1
        ? "Choose whether to use Reticle's suggested technical setup."
        : `${count} suggested technical choices still need your decision.`;
    case 'unresolved':
      return count === 1
        ? 'There is one project choice left to make.'
        : `There are ${count} project choices left to make.`;
    case 'profile-fields':
      return count === 1
        ? 'One project question still needs an answer.'
        : `${count} project questions still need answers.`;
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
    case 'evidence-classification':
      return count === 1
        ? 'One reference still needs your input.'
        : `${count} references still need your input.`;
    case 'assets':
      return count === 1
        ? 'One file or asset still needs your input.'
        : `${count} files or assets still need your input.`;
    default:
      return 'Review this project choice before continuing.';
  }
}
