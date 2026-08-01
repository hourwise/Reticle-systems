import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertTriangle, Info, Shield, Globe, TrendingUp, Rocket, Copy,
  ArrowLeft, Search, RefreshCw, CheckCircle, ChevronDown,
  LayoutDashboard, FileText, Wrench, BarChart3
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useProjects } from '@/hooks/useProjects'
import { useAudit, type DbFinding } from '@/hooks/useAudit'
import type { StoredProject } from '@/lib/storage'
import type { Finding } from '@/types/report'
import ScoreDial from '@/components/ui/ScoreDial'
import FindingCard from '@/components/ui/FindingCard'
import RepairPromptCard from '@/components/ui/RepairPromptCard'
import VerificationStatusBadge from '@/components/ui/VerificationStatusBadge'
import ProgressScanner from '@/components/ui/ProgressScanner'

// ─── Report tab type ─────────────────────────────────────────────

type ReportTab = 'overview' | 'security' | 'launch' | 'seo' | 'growth' | 'repairs'

function generateFindings(project: StoredProject): Finding[] {
  const findings: Finding[] = []

  // ── Security ──
  if (project.hasAuth === 'no' && project.storesUserData === 'yes') {
    findings.push({
      category: 'security',
      severity: 'critical',
      title: 'User data stored without authentication',
      detail: 'Your project stores user data but has no authentication. Anyone can potentially access or modify stored data. This is a serious privacy and security risk.',
      fix: 'Add Firebase Auth or Supabase Auth. Require login before any data read/write. Never expose database access to unauthenticated users.',
    })
  }

  if (project.hasAuth === 'unsure') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: 'Authentication status unknown',
      detail: 'You indicated you are unsure whether your project uses authentication. This must be verified — unauthenticated access to user data is a critical vulnerability.',
      fix: 'Check your project for sign-up/login pages. Look for Firebase Auth, Supabase Auth, NextAuth, or Clerk in your code. If auth is missing, add it before storing any user data.',
    })
  }

  if (project.acceptsPayments && project.acceptsPayments !== 'none' && project.acceptsPayments !== 'unsure') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: `Payment processing via ${project.acceptsPayments} requires server verification`,
      detail: `Your project accepts payments through ${project.acceptsPayments}. Frontend-only payment confirmation is easily bypassed. You must verify every transaction server-side via webhooks.`,
      fix: `Set up ${project.acceptsPayments} webhooks in a backend function. Never trust client-side payment success. Always verify the webhook signature before granting access or credits.`,
    })
  }

  if (project.backendUsed === 'Firebase') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: 'Firebase Security Rules must be locked down',
      detail: 'Firestore databases with weak security rules allow anyone to read or write your data. Many AI builders leave rules in test mode, which is dangerous.',
      fix: 'Deploy Firebase Security Rules that enforce user ownership. Every document must have a userId field checked against request.auth.uid. Never use allow read, write: if true in production.',
    })
  }

  if (project.backendUsed === 'Supabase') {
    findings.push({
      category: 'security',
      severity: 'high',
      title: 'Supabase Row Level Security must be enabled',
      detail: 'Supabase tables without Row Level Security (RLS) expose all data to any authenticated user. Many builders forget to enable RLS and write ownership policies.',
      fix: 'Enable RLS on every table that stores user data. Add policies that restrict access to rows where user_id = auth.uid(). Never use the service-role key in frontend code.',
    })
  }

  if (project.backendUsed === 'unsure' || project.backendUsed === 'none') {
    findings.push({
      category: 'security',
      severity: 'medium',
      title: 'Backend infrastructure unknown',
      detail: 'You are unsure about your backend setup. Without understanding your data layer, you cannot assess where vulnerabilities might exist.',
      fix: 'Identify your backend: check for Firebase config, Supabase client, or custom API calls in your code. Document where data is stored and how it is accessed.',
    })
  }

  // ── Launch ──
  if (project.status === 'launched' && !project.websiteUrl) {
    findings.push({
      category: 'launch',
      severity: 'high',
      title: 'Launched project has no verified URL',
      detail: 'Your project is already launched but no website URL was provided. We cannot verify the live deployment or check for common launch issues.',
      fix: 'Provide your live URL so O.D.I.N. can scan for HTTPS, metadata, and SEO issues.',
    })
  }

  if (project.status === 'launched' || project.status === 'pre_launch') {
    findings.push({
      category: 'launch',
      severity: 'medium',
      title: 'Pre-launch checklist recommended',
      detail: 'Before launch, verify: HTTPS is enforced, environment variables are set, API keys are not in client code, error pages are customised, and analytics are tracking.',
      fix: 'Run through the launch checklist. Enable HTTPS (automatic on Vercel/Netlify). Verify your .gitignore excludes .env files. Add Google Analytics or Plausible.',
    })
  }

  if (project.status === 'idea') {
    findings.push({
      category: 'launch',
      severity: 'info',
      title: 'Project is still in the idea phase',
      detail: 'Your project has not been built yet. This is the ideal time to plan security, architecture, and growth from the start rather than retrofitting later.',
      fix: 'Use a builder (Lovable, Bolt, etc.) to create an MVP. Plan auth, database, and hosting before you start. Return for a full scan once you have a live URL.',
    })
  }

  // ── SEO ──
  if (!project.websiteUrl) {
    findings.push({
      category: 'seo',
      severity: 'info',
      title: 'No live URL to scan for SEO',
      detail: 'SEO checks require a live website. Without a URL, O.D.I.N. cannot check your meta tags, headings, robots.txt, sitemap, or Open Graph tags.',
      fix: 'Deploy your project and provide the URL. Even a Vercel or Netlify preview URL works for initial checks.',
    })
  } else {
    findings.push({
      category: 'seo',
      severity: 'medium',
      title: 'Live SEO audit pending',
      detail: `Your website (${project.websiteUrl}) is ready for a live SEO scan. O.D.I.N. will check title tags, meta descriptions, heading structure, Open Graph tags, and more.`,
      fix: 'Run a full URL audit to get detailed SEO recommendations. Ensure your page has a descriptive title, meta description, and OG tags.',
    })
  }

  // ── Growth ──
  if (!project.targetAudience) {
    findings.push({
      category: 'growth',
      severity: 'medium',
      title: 'Target audience not defined',
      detail: 'Without a clear target audience, your marketing and growth efforts will lack direction. Knowing who you are building for shapes every decision from features to messaging.',
      fix: 'Define 1-3 target user personas. Where do they hang out? What problem do they have? Write a one-sentence value proposition aimed at them.',
    })
  } else {
    findings.push({
      category: 'growth',
      severity: 'info',
      title: `Target audience: ${project.targetAudience}`,
      detail: 'You have defined your target audience. Next steps: validate demand, create a landing page aimed at this audience, and plan your launch channels.',
      fix: 'Create a simple landing page with a clear CTA. Post about your project in communities where your target audience spends time. Collect emails before launch.',
    })
  }

  if (project.builderUsed === 'Lovable' || project.builderUsed === 'Bolt') {
    findings.push({
      category: 'launch',
      severity: 'info',
      title: `${project.builderUsed}-built projects benefit from code export`,
      detail: `${project.builderUsed} is great for rapid prototyping, but the generated code may contain common patterns that need review: hardcoded URLs, missing env vars, or loose security rules.`,
      fix: 'Export your code from the builder and run a full repo scan. Move to GitHub for version control. This unlocks automatic scans and professional tooling.',
    })
  }

  return findings
}

function computeScores(project: StoredProject, findings: Finding[]) {
  let security = 70
  let launch = project.websiteUrl ? 65 : 35
  let seo = project.websiteUrl ? 40 : 10
  let growth = project.targetAudience ? 50 : 20

  for (const f of findings) {
    const penalties: Record<string, number> = { critical: 25, high: 15, medium: 8, low: 3, info: 0 }
    const penalty = penalties[f.severity] || 0
    if (f.category === 'security') security -= penalty
    if (f.category === 'launch') launch -= penalty
    if (f.category === 'seo') seo -= penalty
    if (f.category === 'growth') growth -= penalty
  }

  return {
    security: Math.max(0, Math.min(100, security)),
    launchReadiness: Math.max(0, Math.min(100, launch)),
    seo: Math.max(0, Math.min(100, seo)),
    growth: Math.max(0, Math.min(100, growth)),
  }
}

function scoreColor(s: number) {
  if (s >= 70) return 'text-green-400'
  if (s >= 40) return 'text-yellow-400'
  return 'text-red-400'
}

function severityBadge(s: string) {
  const map: Record<string, string> = {
    critical: 'border-red-500/50 text-red-400',
    high: 'border-orange-500/50 text-orange-400',
    medium: 'border-yellow-500/50 text-yellow-400',
    low: 'border-blue-500/50 text-blue-400',
    info: 'border-muted-foreground/30 text-muted-foreground',
  }
  return map[s] || map.info
}

// ─── Tab definitions ─────────────────────────────────────────────

interface TabDef {
  id: ReportTab
  label: string
  icon: LucideIcon
}

const TABS: TabDef[] = [
  { id: 'overview', label: 'OVERVIEW', icon: BarChart3 },
  { id: 'security', label: 'SECURITY', icon: Shield },
  { id: 'launch', label: 'LAUNCH', icon: Rocket },
  { id: 'seo', label: 'SEO', icon: Globe },
  { id: 'growth', label: 'GROWTH', icon: TrendingUp },
  { id: 'repairs', label: 'REPAIR PROMPTS', icon: Wrench },
]

// ─── Generate repair prompts from findings ────────────────────────

function generateRepairPrompt(finding: Finding, projectName: string): string {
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
- Add a short explanation of what changed when done.`
}

// ─── Component ────────────────────────────────────────────────────

export default function Report() {
  const { projectId } = useParams<{ projectId: string }>()
  const { projects, loading, error } = useProjects()
  const { runScan, fetchFindings, fetchReport, scanning, job, error: scanError } = useAudit()
  const [scannedFindings, setScannedFindings] = useState<DbFinding[]>([])
  const [scannedScores, setScannedScores] = useState<{ security: number; launchReadiness: number; seo: number; growth: number } | null>(null)
  const [scanSummary, setScanSummary] = useState<string | null>(null)
  const [hasScanned, setHasScanned] = useState(false)
  const [activeTab, setActiveTab] = useState<ReportTab>('overview')
  const [scanPhase, setScanPhase] = useState('')
  const [scanProgress, setScanProgress] = useState(0)

  const project = projects.find((p) => p.id === projectId) ?? null
  const intakeFindings = project ? generateFindings(project) : []
  const intakeScores = project ? computeScores(project, intakeFindings) : null

  // Use scanned data when available, otherwise fall back to intake
  const allFindings = scannedFindings.length > 0 ? scannedFindingsToFindings(scannedFindings) : intakeFindings
  const scores = scannedScores || intakeScores

  // Fetch existing scan results on mount
  useEffect(() => {
    if (!projectId) return
    fetchFindings(projectId)
      .then((findings) => {
        if (findings.length > 0) {
          setScannedFindings(findings)
          setHasScanned(true)
        }
      })
      .catch(() => { /* no existing findings */ })

    fetchReport(projectId)
      .then((report) => {
        if (report) {
          setScannedScores({
            security: report.security_score,
            launchReadiness: report.launch_readiness_score,
            seo: report.seo_score,
            growth: report.growth_score,
          })
          setScanSummary(report.plain_english_summary)
        }
      })
      .catch(() => { /* no existing report */ })
  }, [projectId, fetchFindings, fetchReport])

  const handleScan = useCallback(async () => {
    if (!project || !project.websiteUrl || !projectId) return

    // Simulated progress phases
    setScanningLocal(true)
    const phases = [
      'Initialising scan engine...',
      'Fetching page content...',
      'Checking HTTPS configuration...',
      'Analysing meta tags and SEO...',
      'Inspecting heading structure...',
      'Checking for exposed secrets...',
      'Evaluating performance metrics...',
      'Assessing accessibility...',
      'Generating findings...',
      'Compiling report...',
    ]
    for (let i = 0; i < phases.length; i++) {
      setScanPhase(phases[i])
      setScanProgress(Math.round(((i + 1) / phases.length) * 100))
      await new Promise((r) => setTimeout(r, 400))
    }

    await runScan(projectId, project.websiteUrl)

    // Refresh findings after scan
    const findings = await fetchFindings(projectId)
    if (findings.length > 0) {
      setScannedFindings(findings)
      setHasScanned(true)
    }

    const report = await fetchReport(projectId)
    if (report) {
      setScannedScores({
        security: report.security_score,
        launchReadiness: report.launch_readiness_score,
        seo: report.seo_score,
        growth: report.growth_score,
      })
      setScanSummary(report.plain_english_summary)
    }

    setScanningLocal(false)
    setScanProgress(100)
  }, [project, projectId, runScan, fetchFindings, fetchReport])

  // Wrapper to handle the scanning state mismatch
  const [scanningLocal, setScanningLocal] = useState(false)
  const handleScanClick = useCallback(async () => {
    setScanningLocal(true)
    await handleScan()
    setScanningLocal(false)
  }, [handleScan])

  // ── Derived data ──
  const critical = allFindings.filter((f) => f.severity === 'critical')
  const high = allFindings.filter((f) => f.severity === 'high')
  const medium = allFindings.filter((f) => f.severity === 'medium')
  const low = allFindings.filter((f) => f.severity === 'low')
  const info = allFindings.filter((f) => f.severity === 'info')

  const securityFindings = allFindings.filter((f) => f.category === 'security')
  const launchFindings = allFindings.filter((f) => f.category === 'launch')
  const seoFindings = allFindings.filter((f) => f.category === 'seo')
  const growthFindings = allFindings.filter((f) => f.category === 'growth')

  const allRepairPrompts = allFindings
    .filter((f) => f.severity === 'critical' || f.severity === 'high' || f.severity === 'medium')
    .map((f) => ({
      finding: f,
      prompt: generateRepairPrompt(f, project?.name || 'my project'),
    }))

  // ── Loading ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="hal-text tracking-widest text-muted-foreground animate-pulse">
          LOADING REPORT...
        </p>
      </div>
    )
  }

  // ── Error ──
  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 gap-4">
        <p className="text-destructive">{error}</p>
        <Link to="/dashboard" className="hal-button">[ BACK TO DASHBOARD ]</Link>
      </div>
    )
  }

  // ── Not found ──
  if (!project) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 gap-4">
        <h1 className="text-3xl font-bold hal-text tracking-widest">REPORT NOT FOUND.</h1>
        <p className="text-muted-foreground">The requested project could not be located.</p>
        <Link to="/dashboard" className="hal-button">[ BACK TO DASHBOARD ]</Link>
      </div>
    )
  }

  // ── Scanning overlay ──
  if (scanningLocal || scanning) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-lg w-full">
          <ProgressScanner
            phase={scanPhase || 'Running scan...'}
            progress={scanProgress}
            complete={!scanning && !scanningLocal && scanProgress >= 100}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* ── Header ── */}
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-4 tracking-wider"
          >
            <ArrowLeft size={14} />
            BACK TO DASHBOARD
          </Link>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold hal-text tracking-widest">
                {project.name}
              </h1>
              <p className="text-xs text-muted-foreground mt-1 tracking-wider">
                ASSESSMENT REPORT &middot;{' '}
                {hasScanned ? 'LIVE SCAN' : 'INTAKE-BASED'} &middot;{' '}
                {new Date(project.updatedAt).toLocaleDateString('en-GB')}
              </p>
            </div>

            {/* Scan + back buttons */}
            <div className="flex items-center gap-2">
              {project.websiteUrl && (
                <button
                  onClick={handleScanClick}
                  className="hal-button text-sm flex items-center gap-1.5"
                >
                  {hasScanned ? (
                    <>
                      <RefreshCw size={12} /> [ RE-SCAN ]
                    </>
                  ) : (
                    <>
                      <Search size={12} /> [ RUN LIVE SCAN ]
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Job status */}
          {job?.status === 'failed' && (
            <p className="text-xs text-red-400 mt-2">
              Last scan failed: {job.error_message || 'Unknown error'}
            </p>
          )}
          {scanError && (
            <p className="text-xs text-red-400 mt-2">{scanError}</p>
          )}
        </div>

        {/* ── Score Dials ── */}
        {scores && (
          <motion.div
            className="border border-border bg-card p-6"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-xs text-muted-foreground tracking-widest uppercase mb-6 text-center">
              SCORE OVERVIEW
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 justify-items-center">
              <ScoreDial score={scores.security} label="Security" />
              <ScoreDial score={scores.launchReadiness} label="Launch" />
              <ScoreDial score={scores.seo} label="SEO" />
              <ScoreDial score={scores.growth} label="Growth" />
            </div>
            <p className="text-xs text-muted-foreground mt-6 text-center">
              {hasScanned
                ? 'Based on live URL scan. Re-scan after making fixes.'
                : 'Based on intake answers. Scores improve after a live URL scan.'}
            </p>
          </motion.div>
        )}

        {/* ── Issue summary bar ── */}
        <div className="flex flex-wrap gap-3 items-center">
          {critical.length > 0 && (
            <span className="text-xs tracking-wider px-2.5 py-1 border border-red-500/30 text-red-400 bg-red-500/5">
              {critical.length} CRITICAL
            </span>
          )}
          {high.length > 0 && (
            <span className="text-xs tracking-wider px-2.5 py-1 border border-orange-500/30 text-orange-400 bg-orange-500/5">
              {high.length} HIGH
            </span>
          )}
          {medium.length > 0 && (
            <span className="text-xs tracking-wider px-2.5 py-1 border border-yellow-500/30 text-yellow-400 bg-yellow-500/5">
              {medium.length} MEDIUM
            </span>
          )}
          {allFindings.length === 0 && (
            <span className="text-xs tracking-wider text-green-400 flex items-center gap-1.5">
              <CheckCircle size={12} /> NO ISSUES DETECTED
            </span>
          )}
        </div>

        {/* ── Tabs ── */}
        <div className="border-b border-border">
          <nav className="flex gap-0 -mb-px overflow-x-auto" role="tablist">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              const count =
                tab.id === 'overview'
                  ? allFindings.length
                  : tab.id === 'repairs'
                    ? allRepairPrompts.length
                    : allFindings.filter((f) => f.category === tab.id).length

              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-4 py-3 text-xs tracking-wider transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-foreground border-b-2 border-foreground'
                      : 'text-muted-foreground hover:text-foreground border-b-2 border-transparent'
                  }`}
                >
                  <Icon size={12} />
                  {tab.label}
                  {count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 ${
                        isActive ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* ── Tab content ── */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            {/* ── Overview Tab ── */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Executive summary */}
                <div className="border border-border bg-card p-5">
                  <h2 className="text-xs text-muted-foreground tracking-widest uppercase mb-3 flex items-center gap-2">
                    <FileText size={12} /> EXECUTIVE SUMMARY
                  </h2>
                  {scanSummary ? (
                    <p className="text-sm text-muted-foreground leading-relaxed">{scanSummary}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {critical.length > 0
                        ? `O.D.I.N. has identified ${critical.length} critical blocker${critical.length > 1 ? 's' : ''} that should be resolved before launch. `
                        : 'No critical blockers were detected. '}
                      {high.length > 0
                        ? `${high.length} high-severity finding${high.length > 1 ? 's' : ''} require${high.length === 1 ? 's' : ''} attention. `
                        : ''}
                      {project.websiteUrl
                        ? 'Review the detailed findings below and re-scan after applying fixes.'
                        : 'Provide a live URL for a full automated scan covering HTTPS, meta tags, and SEO.'}
                    </p>
                  )}
                </div>

                {/* Critical & High findings */}
                {critical.length > 0 && (
                  <div>
                    <h2 className="text-xs text-red-400 tracking-widest uppercase mb-3 flex items-center gap-2">
                      <AlertTriangle size={12} /> CRITICAL ({critical.length})
                    </h2>
                    <div className="space-y-2">
                      {critical.map((f, i) => (
                        <FindingCard key={f.title} finding={f} index={i} />
                      ))}
                    </div>
                  </div>
                )}

                {high.length > 0 && (
                  <div>
                    <h2 className="text-xs text-orange-400 tracking-widest uppercase mb-3 flex items-center gap-2">
                      <AlertTriangle size={12} /> REQUIRES ATTENTION ({high.length})
                    </h2>
                    <div className="space-y-2">
                      {high.map((f, i) => (
                        <FindingCard key={f.title} finding={f} index={i} />
                      ))}
                    </div>
                  </div>
                )}

                {/* All findings summary */}
                {allFindings.length > 0 && (
                  <div>
                    <h2 className="text-xs text-muted-foreground tracking-widest uppercase mb-3 flex items-center gap-2">
                      <Info size={12} /> ALL FINDINGS ({allFindings.length})
                    </h2>
                    <div className="space-y-2">
                      {allFindings.map((f, i) => (
                        <FindingCard key={f.title} finding={f} index={i} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Category Tabs (Security, Launch, SEO, Growth) ── */}
            {(['security', 'launch', 'seo', 'growth'] as const).map((cat) => {
              if (activeTab !== cat) return null

              const catFindings = allFindings.filter((f) => f.category === cat)
              const catLabels: Record<string, string> = {
                security: 'SECURITY FINDINGS',
                launch: 'LAUNCH READINESS',
                seo: 'SEO & VISIBILITY',
                growth: 'GROWTH & STRATEGY',
              }

              return (
                <div key={cat} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm text-foreground tracking-wider">
                      {catLabels[cat]}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {catFindings.length} finding{catFindings.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {catFindings.length > 0 ? (
                    <div className="space-y-2">
                      {catFindings.map((f, i) => (
                        <FindingCard key={f.title} finding={f} index={i} />
                      ))}
                    </div>
                  ) : (
                    <div className="border border-border bg-card p-8 text-center">
                      <CheckCircle size={24} className="mx-auto text-green-400 mb-2" />
                      <p className="text-sm text-muted-foreground">
                        No {cat} issues detected.
                      </p>
                    </div>
                  )}
                </div>
              )
            })}

            {/* ── Repairs Tab ── */}
            {activeTab === 'repairs' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm text-foreground tracking-wider">
                    REPAIR PROMPTS
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    {allRepairPrompts.length} prompt{allRepairPrompts.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {allRepairPrompts.length > 0 ? (
                  <>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Copy these prompts and paste them into your AI builder (Lovable, Bolt, Cursor,
                      Claude, etc.) to apply the recommended fixes. Each prompt includes the
                      specific issue and fix instructions.
                    </p>
                    <div className="space-y-4">
                      {allRepairPrompts.map(({ finding, prompt }, i) => (
                        <RepairPromptCard
                          key={finding.title}
                          title={finding.title}
                          prompt={prompt}
                          builder={project.builderUsed || undefined}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="border border-border bg-card p-8 text-center">
                    <CheckCircle size={24} className="mx-auto text-green-400 mb-2" />
                    <p className="text-sm text-muted-foreground">
                      No repair prompts needed. Your project looks good!
                    </p>
                  </div>
                )}

                {/* Unlock full repair prompts upsell */}
                {!hasScanned && allRepairPrompts.length > 0 && (
                  <div className="border border-border bg-card p-5 text-center space-y-3">
                    <h3 className="text-sm hal-text tracking-wider text-foreground">
                      UNLOCK DETAILED REPAIR PROMPTS
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto">
                      Run a live URL scan to get precise, line-level repair prompts with code
                      snippets and detailed fix verification steps.
                    </p>
                    {project.websiteUrl && (
                      <button onClick={handleScanClick} className="hal-button text-sm">
                        [ RUN LIVE SCAN NOW ]
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* ── Disclaimer ── */}
        <div className="text-xs text-muted-foreground border-t border-border pt-6 space-y-2">
          <p>
            <strong>O.D.I.N.</strong> (Optical Diagnostic &amp; Inspection Network) by Reticle
            Systems provides automated risk assessment and remediation guidance. It does not
            guarantee that your product is secure and is not a substitute for professional
            penetration testing, legal advice, or compliance review.
          </p>
          <p>
            {hasScanned
              ? 'Based on live URL scan. Findings are automated and may require manual verification.'
              : 'This pre-audit is based solely on your intake answers. A live scan of your website or repository will produce more accurate and detailed findings.'}
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── DbFinding → Finding mapper ────────────────────────────────────

function scannedFindingsToFindings(dbFindings: DbFinding[]): Finding[] {
  return dbFindings.map((f) => ({
    category: f.category as Finding['category'],
    severity: f.severity,
    title: f.title,
    detail: f.explanation || '',
    fix: f.fix_summary || '',
  }))
}

