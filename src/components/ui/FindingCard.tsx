import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Info, Shield, Globe, TrendingUp, Rocket } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Finding } from '@/types/report';

// ─── Severity config ─────────────────────────────────────────────

const SEVERITY_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; label: string }
> = {
  critical: {
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.08)',
    border: 'border-red-500/30',
    label: 'CRITICAL',
  },
  high: {
    color: '#f97316',
    bg: 'rgba(249,115,22,0.08)',
    border: 'border-orange-500/30',
    label: 'HIGH',
  },
  medium: {
    color: '#eab308',
    bg: 'rgba(234,179,8,0.08)',
    border: 'border-yellow-500/30',
    label: 'MEDIUM',
  },
  low: {
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.08)',
    border: 'border-blue-500/30',
    label: 'LOW',
  },
  info: {
    color: '#6b7280',
    bg: 'rgba(107,114,128,0.08)',
    border: 'border-gray-500/30',
    label: 'INFO',
  },
};

// ─── Category icon ───────────────────────────────────────────────

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  security: Shield,
  launch: Rocket,
  seo: Globe,
  growth: TrendingUp,
};

function CategoryIcon({ category }: { category: string }) {
  const Icon = CATEGORY_ICONS[category] || Info;
  return <Icon size={14} />;
}

// ─── Component ───────────────────────────────────────────────────

interface FindingCardProps {
  finding: Finding;
  index: number;
}

export default function FindingCard({ finding, index }: FindingCardProps) {
  const [expanded, setExpanded] = useState(false);
  const config = SEVERITY_CONFIG[finding.severity] || SEVERITY_CONFIG.info;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.05 }}
      className={`border ${config.border} bg-card`}
      style={{ borderLeftWidth: 3, borderLeftColor: config.color }}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start gap-3 p-4 text-left hover:bg-muted/20 transition-colors"
        aria-expanded={expanded}
      >
        <span className="mt-0.5 flex-shrink-0">
          <CategoryIcon category={finding.category} />
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[10px] tracking-widest px-2 py-0.5 font-medium"
              style={{ color: config.color, backgroundColor: config.bg }}
            >
              {config.label}
            </span>
            <span className="text-[10px] text-muted-foreground tracking-wider uppercase">
              {finding.category}
            </span>
          </div>
          <h3 className="text-sm font-medium text-foreground mt-1.5 leading-snug">
            {finding.title}
          </h3>
        </div>

        <motion.span
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="flex-shrink-0 text-muted-foreground mt-1"
        >
          <ChevronDown size={16} />
        </motion.span>
      </button>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-0 space-y-3 border-t border-border mx-4">
              {/* Detail */}
              <div>
                <p className="text-[10px] text-muted-foreground tracking-widest uppercase mb-1">
                  DETAIL
                </p>
                <p className="text-sm text-foreground/80 leading-relaxed">{finding.detail}</p>
              </div>

              {/* Fix */}
              <div>
                <p className="text-[10px] text-muted-foreground tracking-widest uppercase mb-1">
                  HOW TO FIX
                </p>
                <p className="text-sm text-foreground/80 leading-relaxed">{finding.fix}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
