// Shared finding type used across Report and UI components

export interface Finding {
  category: 'security' | 'launch' | 'seo' | 'growth' | 'secrets';
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  title: string;
  detail: string;
  fix: string;
}

export interface ReportScores {
  security: number;
  launchReadiness: number;
  seo: number;
  growth: number;
}

export type VerificationStatus =
  'not_started' | 'user_claimed_fixed' | 'verified' | 'still_failing' | 'not_applicable';

export interface FindingWithVerification extends Finding {
  id: string;
  verificationStatus: VerificationStatus;
}
