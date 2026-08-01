import { motion } from 'framer-motion';

interface ScoreDialProps {
  /** Score 0–100 */
  score: number;
  /** Label under the score */
  label: string;
  /** Size in px */
  size?: number;
  /** Stroke width of the ring */
  strokeWidth?: number;
  className?: string;
}

function scoreColor(score: number): string {
  if (score >= 80) return '#22c55e'; // green
  if (score >= 60) return '#eab308'; // yellow
  if (score >= 40) return '#f97316'; // orange
  return '#ef4444'; // red
}

function scoreLabel(score: number): string {
  if (score >= 80) return 'GOOD';
  if (score >= 60) return 'FAIR';
  if (score >= 40) return 'WEAK';
  return 'POOR';
}

export default function ScoreDial({
  score,
  label,
  size = 100,
  strokeWidth = 6,
  className = '',
}: ScoreDialProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(100, Math.max(0, score));
  const offset = circumference - (progress / 100) * circumference;
  const color = scoreColor(progress);

  return (
    <div className={`flex flex-col items-center gap-2 ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        {/* Background ring */}
        <svg width={size} height={size} className="transform -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="hsl(0 0% 14.9%)"
            strokeWidth={strokeWidth}
          />
          {/* Progress ring */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        </svg>

        {/* Center score */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold hal-text" style={{ color }}>
            {progress}
          </span>
          <span className="text-[10px] text-muted-foreground tracking-widest">
            {scoreLabel(progress)}
          </span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground tracking-wider text-center uppercase">
        {label}
      </span>
    </div>
  );
}
