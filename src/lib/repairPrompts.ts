import type { Finding } from '@/types/report';

/**
 * Builds a copy-paste repair prompt for an AI coding builder
 * (Codex / Claude / Gemini / Cursor / Lovable / Bolt / Replit).
 *
 * Prompts are deterministic and instruct the builder to make the
 * minimal safe change for the given finding — never a rebuild.
 */
export function generateRepairPrompt(finding: Finding, projectName: string): string {
  return `You are working on my existing project "${projectName}". Do not rebuild the app from scratch.

TASK:
${finding.fix}

ISSUE DETECTED:
${finding.detail}

RULES:
- Do not place secret keys in frontend code.
- Move privileged API calls to a server-side function.
- Use environment variables for secrets.
- Do not disable authentication or weaken security rules.
- Do not change unrelated UI or functionality.
- Add a short explanation of what changed when done.`;
}
