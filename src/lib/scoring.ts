import type { Finding, ReportScores } from '@/types/report';
import type { StoredProject } from '@/lib/storage';

/**
 * Intake-based heuristic findings.
 *
 * These are generated from the guided-intake answers as a pre-audit.
 * They are NOT scan evidence — live URL scans produce their own
 * findings via the `scan-url` edge function. See docs/CURRENT_BUILD_STATUS.md.
 */
export function generateFindings(project: StoredProject): Finding[] {
  const findings: Finding[] = [];

  // ── Security ──
  if (project.hasAuth === 'no' && project.storesUserData === 'yes') {
    findings.push({
      category: 'security',
      severity: 'critical',
      title: 'User data stored without authentication',
      detail:
        'Your project stores user data but has no authentication. Anyone can potentially access or modify stored data. This is a serious privacy and security risk.',
      fix: 'Add Firebase Auth or Supabase Auth. Require login before any data read/write. Never expose database access to unauthenticated users.',
    });
  }

  if (project.hasAuth === 'unsure') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: 'Authentication status unknown',
      detail:
        'You indicated you are unsure whether your project uses authentication. This must be verified — unauthenticated access to user data is a critical vulnerability.',
      fix: 'Check your project for sign-up/login pages. Look for Firebase Auth, Supabase Auth, NextAuth, or Clerk in your code. If auth is missing, add it before storing any user data.',
    });
  }

  if (
    project.acceptsPayments &&
    project.acceptsPayments !== 'none' &&
    project.acceptsPayments !== 'unsure'
  ) {
    findings.push({
      category: 'security',
      severity: 'high',
      title: `Payment processing via ${project.acceptsPayments} requires server verification`,
      detail: `Your project accepts payments through ${project.acceptsPayments}. Frontend-only payment confirmation is easily bypassed. You must verify every transaction server-side via webhooks.`,
      fix: `Set up ${project.acceptsPayments} webhooks in a backend function. Never trust client-side payment success. Always verify the webhook signature before granting access or credits.`,
    });
  }

  if (project.backendUsed === 'Firebase') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: 'Firebase Security Rules must be locked down',
      detail:
        'Firestore databases with weak security rules allow anyone to read or write your data. Many AI builders leave rules in test mode, which is dangerous.',
      fix: 'Deploy Firebase Security Rules that enforce user ownership. Every document must have a userId field checked against request.auth.uid. Never use allow read, write: if true in production.',
    });
  }

  if (project.backendUsed === 'Supabase') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: 'Supabase Row Level Security must be enabled',
      detail:
        'Supabase tables without Row Level Security (RLS) expose all data to any authenticated user. Many builders forget to enable RLS and write ownership policies.',
      fix: 'Enable RLS on every table that stores user data. Add policies that restrict access to rows where user_id = auth.uid(). Never use the service-role key in frontend code.',
    });
  }

  if (project.backendUsed === 'unsure' || project.backendUsed === 'none') {
    findings.push({
      category: 'security',
      severity: 'medium',
      title: 'Backend infrastructure unknown',
      detail:
        'You are unsure about your backend setup. Without understanding your data layer, you cannot assess where vulnerabilities might exist.',
      fix: 'Identify your backend: check for Firebase config, Supabase client, or custom API calls in your code. Document where data is stored and how it is accessed.',
    });
  }

  // ── Launch ──
  if (project.status === 'launched' && !project.websiteUrl) {
    findings.push({
      category: 'launch',
      severity: 'high',
      title: 'Launched project has no verified URL',
      detail:
        'Your project is already launched but no website URL was provided. We cannot verify the live deployment or check for common launch issues.',
      fix: 'Provide your live URL so O.D.I.N. can scan for HTTPS, metadata, and SEO issues.',
    });
  }

  if (project.status === 'launched' || project.status === 'pre_launch') {
    findings.push({
      category: 'launch',
      severity: 'medium',
      title: 'Pre-launch checklist recommended',
      detail:
        'Before launch, verify: HTTPS is enforced, environment variables are set, API keys are not in client code, error pages are customised, and analytics are tracking.',
      fix: 'Run through the launch checklist. Enable HTTPS (automatic on Vercel/Netlify). Verify your .gitignore excludes .env files. Add Google Analytics or Plausible.',
    });
  }

  if (project.status === 'idea') {
    findings.push({
      category: 'launch',
      severity: 'info',
      title: 'Project is still in the idea phase',
      detail:
        'Your project has not been built yet. This is the ideal time to plan security, architecture, and growth from the start rather than retrofitting later.',
      fix: 'Use a builder (Lovable, Bolt, etc.) to create an MVP. Plan auth, database, and hosting before you start. Return for a full scan once you have a live URL.',
    });
  }

  // ── SEO ──
  if (!project.websiteUrl) {
    findings.push({
      category: 'seo',
      severity: 'info',
      title: 'No live URL to scan for SEO',
      detail:
        'SEO checks require a live website. Without a URL, O.D.I.N. cannot check your meta tags, headings, robots.txt, sitemap, or Open Graph tags.',
      fix: 'Deploy your project and provide the URL. Even a Vercel or Netlify preview URL works for initial checks.',
    });
  } else {
    findings.push({
      category: 'seo',
      severity: 'medium',
      title: 'Live SEO audit pending',
      detail: `Your website (${project.websiteUrl}) is ready for a live SEO scan. O.D.I.N. will check title tags, meta descriptions, heading structure, Open Graph tags, and more.`,
      fix: 'Run a full URL audit to get detailed SEO recommendations. Ensure your page has a descriptive title, meta description, and OG tags.',
    });
  }

  // ── Growth ──
  if (!project.targetAudience) {
    findings.push({
      category: 'growth',
      severity: 'medium',
      title: 'Target audience not defined',
      detail:
        'Without a clear target audience, your marketing and growth efforts will lack direction. Knowing who you are building for shapes every decision from features to messaging.',
      fix: 'Define 1-3 target user personas. Where do they hang out? What problem do they have? Write a one-sentence value proposition aimed at them.',
    });
  } else {
    findings.push({
      category: 'growth',
      severity: 'info',
      title: `Target audience: ${project.targetAudience}`,
      detail:
        'You have defined your target audience. Next steps: validate demand, create a landing page aimed at this audience, and plan your launch channels.',
      fix: 'Create a simple landing page with a clear CTA. Post about your project in communities where your target audience spends time. Collect emails before launch.',
    });
  }

  if (project.builderUsed === 'Lovable' || project.builderUsed === 'Bolt') {
    findings.push({
      category: 'launch',
      severity: 'info',
      title: `${project.builderUsed}-built projects benefit from code export`,
      detail: `${project.builderUsed} is great for rapid prototyping, but the generated code may contain common patterns that need review: hardcoded URLs, missing env vars, or loose security rules.`,
      fix: 'Export your code from the builder and run a full repo scan. Move to GitHub for version control. This unlocks automatic scans and professional tooling.',
    });
  }

  return findings;
}

/**
 * Client-side heuristic scoring.
 *
 * Starts from a neutral baseline and applies severity penalties per
 * category. Clamped to 0–100. This is advisory only — server-side
 * scoring (from real scan evidence) replaces it after a live scan.
 */
export function computeScores(project: StoredProject, findings: Finding[]): ReportScores {
  let security = 70;
  let launch = project.websiteUrl ? 65 : 35;
  let seo = project.websiteUrl ? 40 : 10;
  let growth = project.targetAudience ? 50 : 20;

  for (const f of findings) {
    const penalties: Record<string, number> = {
      critical: 25,
      high: 15,
      medium: 8,
      low: 3,
      info: 0,
    };
    const penalty = penalties[f.severity] || 0;
    if (f.category === 'security') security -= penalty;
    if (f.category === 'launch') launch -= penalty;
    if (f.category === 'seo') seo -= penalty;
    if (f.category === 'growth') growth -= penalty;
  }

  return {
    security: Math.max(0, Math.min(100, security)),
    launchReadiness: Math.max(0, Math.min(100, launch)),
    seo: Math.max(0, Math.min(100, seo)),
    growth: Math.max(0, Math.min(100, growth)),
  };
}

export function scoreColor(s: number): string {
  if (s >= 70) return 'text-green-400';
  if (s >= 40) return 'text-yellow-400';
  return 'text-red-400';
}

export function severityBadge(s: string): string {
  const map: Record<string, string> = {
    critical: 'border-red-500/50 text-red-400',
    high: 'border-orange-500/50 text-orange-400',
    medium: 'border-yellow-500/50 text-yellow-400',
    low: 'border-blue-500/50 text-blue-400',
    info: 'border-muted-foreground/30 text-muted-foreground',
  };
  return map[s] || map.info;
}
