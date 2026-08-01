import { motion } from 'framer-motion';
import { Check, Lock } from 'lucide-react';

interface Level {
  level: number;
  label: string;
  description: string;
  unlocked: boolean;
  current: boolean;
}

interface ProfessionalisationLevelCardProps {
  levels: Level[];
  className?: string;
}

export default function ProfessionalisationLevelCard({
  levels,
  className = '',
}: ProfessionalisationLevelCardProps) {
  return (
    <div className={`border border-border bg-card p-5 ${className}`}>
      <h3 className="text-xs text-muted-foreground tracking-widest uppercase mb-4">
        PROFESSIONALISATION PATH
      </h3>

      <div className="space-y-0">
        {levels.map((level, i) => (
          <motion.div
            key={level.level}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`flex items-start gap-3 py-3 px-3 border-l-2 ${
              level.current
                ? 'border-foreground bg-foreground/5'
                : level.unlocked
                  ? 'border-green-500'
                  : 'border-muted'
            }`}
          >
            {/* Icon */}
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
                level.unlocked || level.current
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {level.current ? (
                <span className="text-xs font-bold">{level.level}</span>
              ) : level.unlocked ? (
                <Check size={12} />
              ) : (
                <Lock size={10} />
              )}
            </div>

            {/* Content */}
            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${
                  level.current
                    ? 'text-foreground'
                    : level.unlocked
                      ? 'text-green-400'
                      : 'text-muted-foreground'
                }`}
              >
                {level.label}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                {level.description}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
