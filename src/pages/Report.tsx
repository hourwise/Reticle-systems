import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Info,
  Shield,
  ShieldAlert,
  Globe,
  TrendingUp,
  Rocket,
  Copy,
  ArrowLeft,
  Search,
  RefreshCw,
  CheckCircle,
  ChevronDown,
  LayoutDashboard,
  FileText,
  Wrench,
  BarChart3,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useProjects } from '@/hooks/useProjects';
import { useAudit, type DbFinding } from '@/hooks/useAudit';
import type { StoredProject } from '@/lib/storage';
import type { Finding } from '@/types/report';
import { generateFindings, computeScores } from '@/lib/scoring';
import { generateRepairPrompt } from '@/lib/repairPrompts';
import { getReportAccess, redactFindingsForFree, canViewRepairPrompts } from '@/lib/reportAccess';
import ScoreDial from '@/components/ui/ScoreDial';
import FindingCard from '@/components/ui/FindingCard';
import RepairPromptCard from '@/components/ui/RepairPromptCard';
import VerificationStatusBadge from '@/components/ui/VerificationStatusBadge';
import ProgressScanner from '@/components/ui/ProgressScanner';

// ─── Report tab type ─────────────────────────────────────────────

type ReportTab = 'overview' | 'security' | 'secrets' | 'launch' | 'seo' | 'growth' | 'repairs';

// ─── Tab definitions ─────────────────────────────────────────────

interface TabDef {
  id: ReportTab;
  label: string;
  icon: LucideIcon;
}

const TABS: TabDef[] = [
  { id: 'overview', label: 'OVERVIEW', icon: BarChart3 },
  { id: 'security', label: 'SECURITY', icon: Shield },
  { id: 'secrets', label: 'SECRETS', icon: ShieldAlert },
  { id: 'launch', label: 'LAUNCH', icon: Rocket },
  { id: 'seo', label: 'SEO', icon: Globe },
  { id: 'growth', label: 'GROWTH', icon: TrendingUp },
  { id: 'repairs', label: 'REPAIR PROMPTS', icon: Wrench },
];

// ─── Component ────────────────────────────────────────────────────

export default function Report() {
  const { projectId } = useParams<{ projectId: string }>();
  const { projects, loading, error } = useProjects();
  const {
    runScan,
    runSecretScan,
    fetchFindings,
    fetchReport,
    scanning,
    job,
    error: scanError,
  } = useAudit();
  const [scannedFindings, setScannedFindings] = useState<DbFinding[]>([]);
  const [scannedScores, setScannedScores] = useState<{
    security: number;
    launchReadiness: number;
    seo: number;
    growth: number;
  } | null>(null);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [hasScanned, setHasScanned] = useState(false);
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [scanPhase, setScanPhase] = useState('');
  const [scanProgress, setScanProgress] = useState(0);

  const project = projects.find((p) => p.id === projectId) ?? null;
  const intakeFindings = project ? generateFindings(project) : [];
  const intakeScores = project ? computeScores(project, intakeFindings) : null;

  // Use scanned data when available, otherwise fall back to intake
  const allFindings =
    scannedFindings.length > 0 ? scannedFindingsToFindings(scannedFindings) : intakeFindings;
  const scores = scannedScores || intakeScores;

  // Free/paid report access. With payments disabled this is unrestricted;
  // when payments are enabled, free-tier users see redacted findings.
  const access = getReportAccess();
  const displayedFindings = access.restricted ? redactFindingsForFree(allFindings) : allFindings;

  // Fetch existing scan results on mount
  useEffect(() => {
    if (!projectId) return;
    fetchFindings(projectId)
      .then((findings) => {
        if (findings.length > 0) {
          setScannedFindings(findings);
          setHasScanned(true);
        }
      })
      .catch(() => {
        /* no existing findings */
      });

    fetchReport(projectId)
      .then((report) => {
        if (report) {
          setScannedScores({
            security: report.security_score,
            launchReadiness: report.launch_readiness_score,
            seo: report.seo_score,
            growth: report.growth_score,
          });
          setScanSummary(report.plain_english_summary);
        }
      })
      .catch(() => {
        /* no existing report */
      });
  }, [projectId, fetchFindings, fetchReport]);

  const handleScan = useCallback(async () => {
    if (!project || !project.websiteUrl || !projectId) return;

    // Staged progress animation while the scan runs. The phase labels only
    // describe checks the scan-url edge function actually performs (the
    // secret scan is a separate function).
    setScanningLocal(true);
    const phases = [
      'Initialising scan engine...',
      'Fetching page content...',
      'Checking HTTPS and page status...',
      'Analysing meta tags and SEO...',
      'Inspecting heading structure...',
      'Checking robots.txt and sitemap...',
      'Generating findings...',
      'Compiling report...',
    ];
    for (let i = 0; i < phases.length; i++) {
      setScanPhase(phases[i]);
      setScanProgress(Math.round(((i + 1) / phases.length) * 100));
      await new Promise((r) => setTimeout(r, 400));
    }

    await runScan(projectId, project.websiteUrl);

    // Refresh findings after scan
    const findings = await fetchFindings(projectId);
    if (findings.length > 0) {
      setScannedFindings(findings);
      setHasScanned(true);
    }

    const report = await fetchReport(projectId);
    if (report) {
      setScannedScores({
        security: report.security_score,
        launchReadiness: report.launch_readiness_score,
        seo: report.seo_score,
        growth: report.growth_score,
      });
      setScanSummary(report.plain_english_summary);
    }

    setScanningLocal(false);
    setScanProgress(100);
  }, [project, projectId, runScan, fetchFindings, fetchReport]);

  // Wrapper to handle the scanning state mismatch
  const [scanningLocal, setScanningLocal] = useState(false);
  const handleScanClick = useCallback(async () => {
    setScanningLocal(true);
    await handleScan();
    setScanningLocal(false);
  }, [handleScan]);

  const refreshFindingsAfterScan = useCallback(async () => {
    if (!projectId) return;
    const findings = await fetchFindings(projectId);
    if (findings.length > 0) {
      setScannedFindings(findings);
      setHasScanned(true);
    }
  }, [projectId, fetchFindings]);

  const handleSecretScan = useCallback(async () => {
    if (!project || !project.websiteUrl || !projectId) return;
    setScanningLocal(true);
    try {
      await runSecretScan(projectId, project.websiteUrl);
      await refreshFindingsAfterScan();
    } finally {
      setScanningLocal(false);
    }
  }, [project, projectId, runSecretScan, refreshFindingsAfterScan]);

  // ── Derived data ──
  const critical = allFindings.filter((f) => f.severity === 'critical');
  const high = allFindings.filter((f) => f.severity === 'high');
  const medium = allFindings.filter((f) => f.severity === 'medium');
  const low = allFindings.filter((f) => f.severity === 'low');
  const info = allFindings.filter((f) => f.severity === 'info');

  const securityFindings = allFindings.filter((f) => f.category === 'security');
  const launchFindings = allFindings.filter((f) => f.category === 'launch');
  const seoFindings = allFindings.filter((f) => f.category === 'seo');
  const growthFindings = allFindings.filter((f) => f.category === 'growth');

  const allRepairPrompts = allFindings
    .filter((f) => f.severity === 'critical' || f.severity === 'high' || f.severity === 'medium')
    .map((f) => ({
      finding: f,
      prompt: generateRepairPrompt(f, project?.name || 'my project'),
    }));

  // ── Loading ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="hal-text tracking-widest text-muted-foreground animate-pulse">
          LOADING REPORT...
        </p>
      </div>
    );
  }

  // ── Error ──
  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 gap-4">
        <p className="text-destructive">{error}</p>
        <Link to="/dashboard" className="hal-button">
          [ BACK TO DASHBOARD ]
        </Link>
      </div>
    );
  }

  // ── Not found ──
  if (!project) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 gap-4">
        <h1 className="text-3xl font-bold hal-text tracking-widest">REPORT NOT FOUND.</h1>
        <p className="text-muted-foreground">The requested project could not be located.</p>
        <Link to="/dashboard" className="hal-button">
          [ BACK TO DASHBOARD ]
        </Link>
      </div>
    );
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
    );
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
                ASSESSMENT REPORT &middot; {hasScanned ? 'LIVE SCAN' : 'INTAKE-BASED'} &middot;{' '}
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
              {project.websiteUrl && (
                <button
                  onClick={handleSecretScan}
                  className="hal-button text-sm flex items-center gap-1.5"
                >
                  <ShieldAlert size={12} /> [ RUN SECRET SCAN ]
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
          {scanError && <p className="text-xs text-red-400 mt-2">{scanError}</p>}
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
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const count =
                tab.id === 'overview'
                  ? allFindings.length
                  : tab.id === 'repairs'
                    ? allRepairPrompts.length
                    : displayedFindings.filter((f) => f.category === tab.id).length;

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
                        isActive
                          ? 'bg-foreground text-background'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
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
                {displayedFindings.length > 0 && (
                  <div>
                    <h2 className="text-xs text-muted-foreground tracking-widest uppercase mb-3 flex items-center gap-2">
                      <Info size={12} /> ALL FINDINGS ({allFindings.length})
                    </h2>
                    <div className="space-y-2">
                      {displayedFindings.map((f, i) => (
                        <FindingCard key={f.title} finding={f} index={i} />
                      ))}
                    </div>

                    {access.restricted && (
                      <div className="border border-border bg-card p-5 mt-4 text-center space-y-3">
                        <h3 className="text-sm hal-text tracking-wider text-foreground">
                          UNLOCK THE FULL REPORT
                        </h3>
                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                          The free report shows a high-level summary. The full report reveals every
                          finding with evidence, explanations, and ready-to-paste repair prompts.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── Category Tabs (Security, Secrets, Launch, SEO, Growth) ── */}
            {(['security', 'secrets', 'launch', 'seo', 'growth'] as const).map((cat) => {
              if (activeTab !== cat) return null;

              const catFindings = displayedFindings.filter((f) => f.category === cat);
              const catLabels: Record<string, string> = {
                security: 'SECURITY FINDINGS',
                secrets: 'EXPOSED SECRETS & KEYS',
                launch: 'LAUNCH READINESS',
                seo: 'SEO & VISIBILITY',
                growth: 'GROWTH & STRATEGY',
              };

              return (
                <div key={cat} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm text-foreground tracking-wider">{catLabels[cat]}</h2>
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
                      <p className="text-sm text-muted-foreground">No {cat} issues detected.</p>
                    </div>
                  )}
                </div>
              );
            })}

            {/* ── Repairs Tab ── */}
            {activeTab === 'repairs' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm text-foreground tracking-wider">REPAIR PROMPTS</h2>
                  <span className="text-xs text-muted-foreground">
                    {allRepairPrompts.length} prompt{allRepairPrompts.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {!canViewRepairPrompts(access) ? (
                  <div className="border border-border bg-card p-8 text-center space-y-4">
                    <ShieldAlert size={24} className="mx-auto text-muted-foreground" />
                    <h3 className="text-sm hal-text tracking-wider text-foreground">
                      REPAIR PROMPTS ARE IN THE FULL REPORT
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto">
                      The free report shows a high-level summary. The full report unlocks every
                      finding with evidence, explanations, and ready-to-paste repair prompts for
                      your AI builder.
                    </p>
                  </div>
                ) : allRepairPrompts.length > 0 ? (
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
  );
}

// ─── DbFinding → Finding mapper ────────────────────────────────────

function scannedFindingsToFindings(dbFindings: DbFinding[]): Finding[] {
  return dbFindings.map((f) => ({
    category: f.category as Finding['category'],
    severity: f.severity,
    title: f.title,
    detail: f.explanation || '',
    fix: f.fix_summary || '',
  }));
}
