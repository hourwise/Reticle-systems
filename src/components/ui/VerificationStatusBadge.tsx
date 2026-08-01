import { CheckCircle, Clock, RotateCw, XCircle, MinusCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type VerificationStatus =
  'not_started' | 'user_claimed_fixed' | 'verified' | 'still_failing' | 'not_applicable';

const STATUS_CONFIG: Record<
  VerificationStatus,
  { label: string; color: string; bg: string; Icon: LucideIcon }
> = {
  not_started: {
    label: 'UNCHECKED',
    color: '#6b7280',
    bg: 'rgba(107,114,128,0.1)',
    Icon: Clock,
  },
  user_claimed_fixed: {
    label: 'PENDING VERIFICATION',
    color: '#eab308',
    bg: 'rgba(234,179,8,0.1)',
    Icon: RotateCw,
  },
  verified: {
    label: 'VERIFIED',
    color: '#22c55e',
    bg: 'rgba(34,197,94,0.1)',
    Icon: CheckCircle,
  },
  still_failing: {
    label: 'STILL FAILING',
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.1)',
    Icon: XCircle,
  },
  not_applicable: {
    label: 'N/A',
    color: '#6b7280',
    bg: 'rgba(107,114,128,0.05)',
    Icon: MinusCircle,
  },
};

interface VerificationStatusBadgeProps {
  status: VerificationStatus;
  /** If interactive, clicking triggers onMarkFixed / onRescan etc. */
  onMarkFixed?: () => void;
  onRescan?: () => void;
  className?: string;
}

export default function VerificationStatusBadge({
  status,
  onMarkFixed,
  onRescan,
  className = '',
}: VerificationStatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.not_started;
  const Icon = config.Icon;

  return (
    <div className={`flex items-center gap-2 flex-wrap ${className}`}>
      <span
        className="inline-flex items-center gap-1 text-[10px] tracking-widest px-2 py-1 font-medium"
        style={{ color: config.color, backgroundColor: config.bg }}
      >
        <Icon size={10} />
        {config.label}
      </span>

      {status === 'not_started' && onMarkFixed && (
        <button
          onClick={onMarkFixed}
          className="text-[10px] tracking-wider text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
        >
          I'VE FIXED THIS
        </button>
      )}

      {status === 'user_claimed_fixed' && onRescan && (
        <button
          onClick={onRescan}
          className="text-[10px] tracking-wider text-foreground hover:text-muted-foreground transition-colors underline underline-offset-2"
        >
          VERIFY NOW
        </button>
      )}

      {status === 'still_failing' && onMarkFixed && (
        <button
          onClick={onMarkFixed}
          className="text-[10px] tracking-wider text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
        >
          I'VE FIXED THIS AGAIN
        </button>
      )}
    </div>
  );
}
