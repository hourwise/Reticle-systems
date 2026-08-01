import { useState } from 'react';
import { Copy, Check, Code2 } from 'lucide-react';

interface RepairPromptCardProps {
  /** The title of the finding this prompt addresses */
  title: string;
  /** The repair prompt text — can be pasted into Lovable, Bolt, Cursor, etc. */
  prompt: string;
  /** Which builder this prompt is for */
  builder?: string;
}

export default function RepairPromptCard({ title, prompt, builder }: RepairPromptCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select text in a textarea
      const ta = document.createElement('textarea');
      ta.value = prompt;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="border border-border bg-card">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <Code2 size={14} className="text-muted-foreground flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground tracking-wider uppercase truncate">
              REPAIR PROMPT
            </p>
            <p className="text-sm text-foreground truncate">{title}</p>
          </div>
        </div>
        {builder && (
          <span className="text-[10px] text-muted-foreground border border-border px-2 py-0.5 ml-2 flex-shrink-0">
            {builder}
          </span>
        )}
      </div>

      {/* Prompt body */}
      <div className="p-3">
        <pre className="text-xs text-foreground/70 whitespace-pre-wrap font-mono leading-relaxed bg-muted/30 p-3 max-h-48 overflow-y-auto">
          {prompt}
        </pre>
      </div>

      {/* Copy button */}
      <div className="px-3 pb-3">
        <button
          onClick={handleCopy}
          className="hal-button text-xs py-1.5 px-3 flex items-center gap-1.5"
        >
          {copied ? (
            <>
              <Check size={12} /> COPIED
            </>
          ) : (
            <>
              <Copy size={12} /> COPY PROMPT
            </>
          )}
        </button>
      </div>
    </div>
  );
}
