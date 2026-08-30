import { ClipboardPaste, Link as LinkIcon, Palette, UploadCloud } from 'lucide-react';
import { useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';

interface ReferenceTrayProps {
  disabled?: boolean;
  onFile: (file: File) => void | Promise<void>;
  onUrl: (url: string) => void | Promise<void>;
  onColours: (value: string) => void | Promise<void>;
}

export default function ReferenceTray({
  disabled = false,
  onFile,
  onUrl,
  onColours,
}: ReferenceTrayProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [colours, setColours] = useState('');
  const [pasteHint, setPasteHint] = useState(false);

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) void onFile(file);
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>): void {
    const file =
      Array.from(event.clipboardData.files).find((candidate) =>
        candidate.type.startsWith('image/')
      ) ??
      Array.from(event.clipboardData.items ?? [])
        .find((item) => item.kind === 'file' && item.type.startsWith('image/'))
        ?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void onFile(file);
  }

  function submitUrl(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!url.trim()) return;
    void onUrl(url.trim());
    setUrl('');
  }

  function submitColours(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!colours.trim()) return;
    void onColours(colours.trim());
    setColours('');
  }

  return (
    <section
      ref={tray}
      aria-label="Reference tray"
      tabIndex={0}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
      onPaste={handlePaste}
      className="border border-border bg-muted/20 p-5 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex items-start gap-3">
        <ClipboardPaste size={18} className="mt-0.5 text-primary" aria-hidden="true" />
        <div>
          <h3 className="text-lg font-semibold text-primary">Reference tray</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Add references when they help explain the direction. Reticle records what you supplied;
            it does not infer requirements from an image.
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            tray.current?.focus();
            setPasteHint(true);
          }}
          className="reticle-card flex min-h-24 flex-col items-start justify-between p-4 text-left disabled:opacity-50"
        >
          <ClipboardPaste size={18} aria-hidden="true" />
          <span className="text-sm font-semibold">Paste screenshot</span>
          <span className="text-xs text-muted-foreground">
            {pasteHint ? 'Focus here, then press Ctrl+V.' : 'Use the clipboard in this tray.'}
          </span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => fileInput.current?.click()}
          className="reticle-card flex min-h-24 flex-col items-start justify-between p-4 text-left disabled:opacity-50"
        >
          <UploadCloud size={18} aria-hidden="true" />
          <span className="text-sm font-semibold">Choose a file</span>
          <span className="text-xs text-muted-foreground">Or drag an image into this tray.</span>
          <input
            ref={fileInput}
            type="file"
            accept="image/*,.pdf,.txt"
            className="hidden"
            disabled={disabled}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void onFile(file);
            }}
            aria-label="Choose a reference file"
          />
        </button>
        <form
          onSubmit={submitUrl}
          className="reticle-card flex min-h-24 flex-col items-start justify-between gap-2 p-4"
        >
          <LinkIcon size={18} aria-hidden="true" />
          <label htmlFor="reference-url" className="text-sm font-semibold">
            Add website URL
          </label>
          <div className="flex w-full gap-2">
            <input
              id="reference-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://..."
              className="min-w-0 flex-1 border border-border bg-transparent px-2 py-1 text-xs focus:outline-none focus:border-primary"
              disabled={disabled}
            />
            <button type="submit" className="hal-button px-2 text-xs" disabled={disabled}>
              Add
            </button>
          </div>
          <span className="text-xs text-muted-foreground">Recorded as a URL; never fetched.</span>
        </form>
      </div>
      <form onSubmit={submitColours} className="mt-4 border-t border-border pt-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Palette size={17} aria-hidden="true" />
          <label htmlFor="reference-colours">Add colours</label>
        </div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="reference-colours"
            value={colours}
            onChange={(event) => setColours(event.target.value)}
            placeholder="#1A2B3C, rgb(40, 50, 60), hsl(210, 20%, 30%)"
            className="min-w-0 flex-1 border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:border-primary"
            disabled={disabled}
          />
          <button type="submit" className="hal-button text-xs" disabled={disabled}>
            Add colour reference
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Values are normalized to uppercase six-digit HEX and remain explicit user evidence.
        </p>
      </form>
    </section>
  );
}
