import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search, Trash2, ExternalLink, Clock, Activity, Shield, Globe, Rocket, TrendingUp } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useProjects } from '@/hooks/useProjects'
import type { StoredProject } from '@/lib/storage'
import ProfessionalisationLevelCard from '@/components/ui/ProfessionalisationLevelCard'

// ─── Helpers ─────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function getStatusColor(status: string | null): string {
  switch (status) {
    case 'launched':
      return '#22c55e'
    case 'pre_launch':
      return '#eab308'
    case 'idea':
      return '#3b82f6'
    default:
      return '#6b7280'
  }
}

function getProjectStats(projects: StoredProject[]) {
  const total = projects.length
  const launched = projects.filter((p) => p.status === 'launched').length
  const preLaunch = projects.filter((p) => p.status === 'pre_launch').length
  const ideas = projects.filter((p) => p.status === 'idea').length
  const withUrl = projects.filter((p) => p.websiteUrl).length

  return { total, launched, preLaunch, ideas, withUrl }
}

function getProfessionalisationLevels(projects: StoredProject[]): Array<{
  level: number
  label: string
  description: string
  unlocked: boolean
  current: boolean
}> {
  const hasProjects = projects.length > 0
  const hasLaunched = projects.some((p) => p.status === 'launched')
  const hasUrl = projects.some((p) => p.websiteUrl)
  const hasAuth = projects.some((p) => p.hasAuth === 'yes')

  return [
    {
      level: 1,
      label: 'PROJECT CREATED',
      description: 'Your project is registered and ready for assessment.',
      unlocked: hasProjects,
      current: hasProjects && !hasUrl,
    },
    {
      level: 2,
      label: 'SECURE & VERIFIED',
      description: 'Critical security issues are resolved. Authentication and data handling pass review.',
      unlocked: hasProjects && hasAuth,
      current: hasProjects && hasAuth && !hasLaunched,
    },
    {
      level: 3,
      label: 'LAUNCH READY',
      description: 'Your project passes all launch readiness checks with active monitoring.',
      unlocked: hasLaunched,
      current: hasLaunched && !hasAuth,
    },
    {
      level: 4,
      label: 'PROFESSIONAL GRADE',
      description: 'Continuous monitoring, automated rescans, and growth optimisation active.',
      unlocked: hasLaunched && hasAuth,
      current: false,
    },
    {
      level: 5,
      label: 'ENTERPRISE READY',
      description: 'Full compliance, penetration testing, and dedicated security posture.',
      unlocked: false,
      current: false,
    },
  ]
}

// ─── Project Card ────────────────────────────────────────────────

function ProjectCard({
  project,
  onDelete,
  index,
}: {
  project: StoredProject
  onDelete: (id: string) => void
  index: number
}) {
  const [confirming, setConfirming] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.06 }}
      className="report-card space-y-4 group"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-lg hal-text tracking-wider text-foreground truncate">
              {project.name}
            </h2>
            {project.websiteUrl && (
              <a
                href={project.websiteUrl.startsWith('http') ? project.websiteUrl : `https://${project.websiteUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                title={project.websiteUrl}
              >
                <ExternalLink size={12} />
              </a>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <span
              className="text-[10px] tracking-widest px-2 py-0.5 font-medium"
              style={{
                color: getStatusColor(project.status),
                backgroundColor: `${getStatusColor(project.status)}18`,
              }}
            >
              {project.status?.replace('_', ' ').toUpperCase() || 'UNKNOWN'}
            </span>
            <span className="text-[10px] text-muted-foreground tracking-wider flex items-center gap-1">
              <Clock size={10} />
              {formatDate(project.updatedAt)}
            </span>
          </div>
        </div>
        <span className="text-[10px] text-muted-foreground border border-border px-2 py-1 flex-shrink-0">
          {project.auditType?.toUpperCase() || 'FULL'} SCAN
        </span>
      </div>

      {/* Metadata grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <Activity size={10} className="text-muted-foreground" />
          <div>
            <span className="text-muted-foreground">BUILDER: </span>
            <span className="text-foreground">{project.builderUsed || '\u2014'}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Shield size={10} className="text-muted-foreground" />
          <div>
            <span className="text-muted-foreground">AUTH: </span>
            <span className="text-foreground">{project.hasAuth || '\u2014'}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <TrendingUp size={10} className="text-muted-foreground" />
          <div>
            <span className="text-muted-foreground">PAYMENTS: </span>
            <span className="text-foreground">{project.acceptsPayments || '\u2014'}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Activity size={10} className="text-muted-foreground" />
          <div>
            <span className="text-muted-foreground">BACKEND: </span>
            <span className="text-foreground">{project.backendUsed || '\u2014'}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3 pt-2 items-center border-t border-border">
        <Link
          to={`/report/${encodeURIComponent(project.id)}`}
          className="hal-button text-sm flex items-center gap-1.5"
        >
          [ VIEW REPORT ]
        </Link>
        <Link to="/intake" className="hal-button text-sm flex items-center gap-1.5">
          <Search size={12} /> [ NEW SCAN ]
        </Link>

        {confirming ? (
          <span className="text-xs text-muted-foreground flex items-center gap-2 ml-auto">
            CONFIRM:
            <button
              onClick={() => onDelete(project.id)}
              className="text-red-400 hover:text-red-300 transition-colors tracking-wider"
            >
              [ DELETE ]
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="text-muted-foreground hover:text-foreground transition-colors tracking-wider"
            >
              [ CANCEL ]
            </button>
          </span>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            className="text-xs text-muted-foreground/40 hover:text-red-400 transition-colors tracking-wider ml-auto flex items-center gap-1"
          >
            <Trash2 size={10} /> [ DELETE ]
          </button>
        )}
      </div>
    </motion.div>
  )
}

// ─── Stats Bar ───────────────────────────────────────────────────

function StatsBar({ projects }: { projects: StoredProject[] }) {
  const stats = getProjectStats(projects)

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[
        { label: 'TOTAL PROJECTS', value: stats.total, icon: Activity },
        { label: 'LAUNCHED', value: stats.launched, icon: Rocket },
        { label: 'PRE-LAUNCH', value: stats.preLaunch, icon: Globe },
        { label: 'WITH LIVE URL', value: stats.withUrl, icon: ExternalLink },
      ].map((stat, i) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08 }}
          className="border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2 mb-1">
            <stat.icon size={12} className="text-muted-foreground" />
            <span className="text-[10px] text-muted-foreground tracking-widest uppercase">
              {stat.label}
            </span>
          </div>
          <p className="text-2xl hal-text text-foreground">{stat.value}</p>
        </motion.div>
      ))}
    </div>
  )
}

// ─── Dashboard Page ──────────────────────────────────────────────

export default function Dashboard() {
  const { user } = useAuthStore()
  const { projects, loading, error, deleteProject, refresh } = useProjects()
  const levels = getProfessionalisationLevels(projects)

  return (
    <div className="px-4 py-10">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold hal-text tracking-widest">DASHBOARD</h1>
            <p className="text-xs text-muted-foreground tracking-wider mt-1">
              {user?.email}
            </p>
          </div>
          <Link to="/intake" className="hal-button text-sm flex items-center gap-2">
            <Search size={14} /> [ NEW SCAN ]
          </Link>
        </div>

        {/* ── Loading ── */}
        {loading && (
          <div className="space-y-4">
            <p className="hal-text tracking-widest text-muted-foreground animate-pulse">
              LOADING DASHBOARD...
            </p>
          </div>
        )}

        {/* ── Error ── */}
        {!loading && error && (
          <div className="report-card border-destructive/50">
            <p className="text-sm text-destructive">{error}</p>
            <button onClick={refresh} className="hal-button text-sm mt-3">
              [ RETRY ]
            </button>
          </div>
        )}

        {/* ── Content ── */}
        {!loading && !error && (
          <>
            {/* Stats bar */}
            {projects.length > 0 && <StatsBar projects={projects} />}

            {/* Professionalisation + empty state side by side */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Projects list */}
              <div className="lg:col-span-2 space-y-6">
                <h2 className="text-sm text-muted-foreground tracking-widest uppercase">
                  RECENT PROJECTS
                </h2>

                {projects.length > 0 ? (
                  <div className="space-y-4">
                    {projects.map((p, i) => (
                      <ProjectCard
                        key={p.id}
                        project={p}
                        onDelete={deleteProject}
                        index={i}
                      />
                    ))}
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="report-card text-center py-12 space-y-6"
                  >
                    <div className="w-16 h-16 mx-auto border-2 border-muted-foreground/30 rounded-full flex items-center justify-center">
                      <Search size={24} className="text-muted-foreground/40" />
                    </div>
                    <div>
                      <p className="text-lg hal-text tracking-wider text-foreground">
                        NO PROJECTS YET.
                      </p>
                      <p className="text-sm text-muted-foreground mt-2 max-w-sm mx-auto">
                        O.D.I.N. is ready to assess your project. Start a guided intake to get your
                        first launch readiness and security report.
                      </p>
                    </div>
                    <Link to="/intake" className="hal-button inline-flex items-center gap-2">
                      [ START YOUR FIRST SCAN ]
                    </Link>

                    <div className="pt-6 border-t border-border text-left max-w-md mx-auto space-y-3">
                      <p className="text-xs text-muted-foreground tracking-widest uppercase">
                        WHAT YOU'LL GET:
                      </p>
                      <ul className="space-y-2 text-xs text-muted-foreground">
                        <li className="flex items-start gap-2">
                          <Shield size={12} className="mt-0.5 flex-shrink-0" />
                          Security vulnerability detection for your AI-built app
                        </li>
                        <li className="flex items-start gap-2">
                          <Rocket size={12} className="mt-0.5 flex-shrink-0" />
                          Launch readiness assessment with a detailed checklist
                        </li>
                        <li className="flex items-start gap-2">
                          <Globe size={12} className="mt-0.5 flex-shrink-0" />
                          SEO visibility analysis and improvement suggestions
                        </li>
                        <li className="flex items-start gap-2">
                          <TrendingUp size={12} className="mt-0.5 flex-shrink-0" />
                          Growth readiness score with a target audience review
                        </li>
                      </ul>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Sidebar: Professionalisation */}
              <div className="space-y-6">
                <ProfessionalisationLevelCard levels={levels} />

                {/* Quick tips */}
                <div className="border border-border bg-card p-5">
                  <h3 className="text-xs text-muted-foreground tracking-widest uppercase mb-3">
                    QUICK TIPS
                  </h3>
                  <ul className="space-y-2 text-xs text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-foreground mt-0.5">▪</span>
                      Run a full report to get the most comprehensive analysis.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-foreground mt-0.5">▪</span>
                      Provide a live URL for automated SEO and accessibility scans.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-foreground mt-0.5">▪</span>
                      Re-scan your project after fixing issues to verify improvements.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-foreground mt-0.5">▪</span>
                      All reports are stored securely and never shared.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

