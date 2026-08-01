import { motion } from 'framer-motion';
import TypewriterText from './TypewriterText';

interface ProgressScannerProps {
  /** Current scan phase description */
  phase: string;
  /** Progress 0–100 */
  progress: number;
  /** Lines that have been completed */
  completedLines?: string[];
  /** Whether scanning is complete */
  complete?: boolean;
}

const SCAN_LINES = [
  'Initialising security scan...',
  'Checking for exposed keys and secrets...',
  'Analysing authentication configuration...',
  'Scanning data storage patterns...',
  'Checking payment integration...',
  'Evaluating deployment configuration...',
  'Inspecting SEO metadata...',
  'Assessing accessibility...',
  'Reviewing architecture patterns...',
  'Generating growth recommendations...',
];

export default function ProgressScanner({
  phase,
  progress,
  completedLines = [],
  complete = false,
}: ProgressScannerProps) {
  return (
    <div className="space-y-6">
      {/* Phase indicator */}
      <div className="text-center">
        <p className="text-xs text-muted-foreground tracking-widest uppercase mb-2">
          CURRENT PHASE
        </p>
        <TypewriterText
          text={phase}
          speed={30}
          showCursor={!complete}
          className="text-lg hal-text tracking-wider text-foreground"
        />
      </div>

      {/* Progress bar */}
      <div className="w-full h-1 bg-muted overflow-hidden">
        <motion.div
          className="h-full bg-foreground"
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>

      {/* Scan log */}
      <div className="space-y-1.5 font-mono text-xs">
        {SCAN_LINES.map((line, i) => {
          const isCompleted =
            completedLines.includes(line) || (complete && i <= SCAN_LINES.length - 1);
          const isActive = !isCompleted && i === completedLines.length;

          return (
            <motion.p
              key={line}
              initial={{ opacity: 0, x: -8 }}
              animate={{
                opacity: isCompleted || isActive ? 1 : 0.3,
                x: 0,
              }}
              transition={{ delay: i * 0.1 }}
              className={`flex items-center gap-2 ${
                isActive
                  ? 'text-foreground'
                  : isCompleted
                    ? 'text-green-400'
                    : 'text-muted-foreground'
              }`}
            >
              <span className="text-[10px] w-4 flex-shrink-0">
                {isCompleted ? '✓' : isActive ? '●' : '○'}
              </span>
              {isActive ? <TypewriterText text={line} speed={15} className="text-xs" /> : line}
            </motion.p>
          );
        })}
      </div>

      {/* Progress percentage */}
      <p className="text-center text-xs text-muted-foreground tracking-widest">
        {complete ? 'SCAN COMPLETE' : `${Math.round(progress)}% COMPLETE`}
      </p>
    </div>
  );
}
