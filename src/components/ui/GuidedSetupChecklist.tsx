import { Check, Circle } from 'lucide-react';

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  action?: string;
}

interface GuidedSetupChecklistProps {
  title: string;
  items: ChecklistItem[];
  onToggle?: (itemId: string) => void;
  className?: string;
}

export default function GuidedSetupChecklist({
  title,
  items,
  onToggle,
  className = '',
}: GuidedSetupChecklistProps) {
  const completed = items.filter((i) => i.completed).length;
  const total = items.length;

  return (
    <div className={`border border-border bg-card p-5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs text-muted-foreground tracking-widest uppercase">{title}</h3>
        <span className="text-[10px] text-muted-foreground tracking-wider">
          {completed}/{total}
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1 bg-muted mb-4 overflow-hidden">
        <div
          className="h-full bg-foreground transition-all duration-500"
          style={{ width: `${total > 0 ? (completed / total) * 100 : 0}%` }}
        />
      </div>

      {/* Items */}
      <div className="space-y-0.5">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => onToggle?.(item.id)}
            className="w-full flex items-start gap-3 py-2.5 px-2 text-left hover:bg-muted/20 transition-colors group"
            disabled={!onToggle}
          >
            <span className="mt-0.5 flex-shrink-0">
              {item.completed ? (
                <Check size={14} className="text-green-400" />
              ) : (
                <Circle
                  size={14}
                  className="text-muted-foreground group-hover:text-foreground transition-colors"
                />
              )}
            </span>
            <div className="min-w-0">
              <p
                className={`text-sm ${item.completed ? 'text-muted-foreground line-through' : 'text-foreground'}`}
              >
                {item.label}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
              {item.action && !item.completed && (
                <p className="text-[10px] text-foreground/60 mt-1 underline underline-offset-2">
                  {item.action}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
