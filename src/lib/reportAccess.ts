import { FEATURES } from '@/lib/constants';
import type { Finding } from '@/types/report';

/**
 * Report access control (free vs paid tier).
 *
 * The free report answers "is there a problem?" — it shows scores,
 * issue counts, categories, and high-level risk wording. The paid
 * report reveals exact findings, evidence, and repair prompts.
 *
 * See docs/Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md §8.4/§8.5
 * and ROADMAP Phase 1/2.
 *
 * ⚠️ ENFORCEMENT NOTE: this module performs CLIENT-SIDE presentation
 * gating only. The full findings are still fetched from Supabase and
 * remain readable via the API. This is NOT a security boundary. Before
 * enabling paid enforcement in production, redaction must move
 * server-side (report generation / per-tier projection in backend
 * functions), consistent with AGENT_RULES #9 and ROADMAP Phase 1.
 */

export type ReportAccessLevel = 'free' | 'paid';

export interface ReportAccess {
  level: ReportAccessLevel;
  /** True when report details and repair prompts must be restricted */
  restricted: boolean;
}

/**
 * Whether the current user holds a paid entitlement.
 *
 * Phase 2 placeholder: wire this to the credits/payment system
 * (credits + credit_ledger tables already exist in the schema). Until
 * Stripe checkout and webhook fulfilment are live, no user has a paid
 * entitlement.
 */
export function hasPaidEntitlement(): boolean {
  return false;
}

/**
 * Returns the current report access level.
 *
 * While payments are disabled the product behaves as fully unlocked
 * (useful for demos and development). Once `VITE_ENABLE_PAYMENTS=true`,
 * users without a paid entitlement are on the restricted free tier.
 */
export function getReportAccess(): ReportAccess {
  if (!FEATURES.PAYMENTS) {
    return { level: 'paid', restricted: false };
  }
  if (hasPaidEntitlement()) {
    return { level: 'paid', restricted: false };
  }
  return { level: 'free', restricted: true };
}

/** Maximum findings shown per category on the free tier. */
export const FREE_LIMIT_PER_CATEGORY = 3;

export const FREE_FINDING_DETAIL =
  'Detailed evidence, explanations, and step-by-step fixes for this finding are available in the full report.';

export const FREE_FINDING_FIX =
  'Unlock the full report to see repair instructions and ready-to-paste prompts for your AI builder.';

/**
 * Redacts findings for the free tier: keeps severity, title, and
 * category (high-level risk wording) but removes the detailed
 * explanation and fix, and caps the count per category.
 */
export function redactFindingsForFree(findings: Finding[]): Finding[] {
  const seen: Record<string, number> = {};
  return findings
    .filter((f) => {
      const count = seen[f.category] ?? 0;
      if (count >= FREE_LIMIT_PER_CATEGORY) return false;
      seen[f.category] = count + 1;
      return true;
    })
    .map((f) => ({ ...f, detail: FREE_FINDING_DETAIL, fix: FREE_FINDING_FIX }));
}

/** Whether repair prompts may be shown to the user. */
export function canViewRepairPrompts(access: ReportAccess): boolean {
  return !access.restricted;
}
