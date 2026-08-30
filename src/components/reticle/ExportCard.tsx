import { ArrowUpRight, Download } from 'lucide-react';

interface ExportCardProps {
  name: string;
  contents: string;
  description: string;
  onDownload: (name: string, contents: string) => void;
}

export default function ExportCard({ name, contents, description, onDownload }: ExportCardProps) {
  return (
    <button
      type="button"
      className="reticle-card group flex min-h-36 flex-col justify-between p-5 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
      onClick={() => onDownload(name, contents)}
    >
      <div className="flex items-center justify-between text-primary">
        <Download size={19} aria-hidden="true" />
        <ArrowUpRight
          size={17}
          className="opacity-0 transition-opacity group-hover:opacity-100"
          aria-hidden="true"
        />
      </div>
      <div>
        <h3 className="text-lg font-semibold text-primary">{name}</h3>
        <p className="reticle-mono mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
    </button>
  );
}
