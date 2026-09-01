import { ClipboardPaste, Link as LinkIcon, Palette, UploadCloud } from 'lucide-react';
import { useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import { DESCRIPTIVE_COLOUR_VOCABULARY } from '@evidence';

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
  const colourPicker = useRef<HTMLInputElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [selectedColours, setSelectedColours] = useState<string[]>([]);
  const [customDescription, setCustomDescription] = useState('');
  const [exactColours, setExactColours] = useState('');
  const [pickedColour, setPickedColour] = useState('');
  const [colourMode, setColourMode] = useState<'named' | 'describe' | 'exact'>('named');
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

  function submitNamedColours(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (selectedColours.length === 0) return;
    void onColours(selectedColours.join(', '));
    setSelectedColours([]);
  }

  function submitDescription(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!customDescription.trim()) return;
    void onColours(customDescription.trim());
    setCustomDescription('');
  }

  function submitExactColours(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!exactColours.trim()) return;
    void onColours(exactColours.trim());
    setExactColours('');
  }

  function addPickedColour(): void {
    if (!pickedColour) return;
    void onColours(pickedColour);
    setPickedColour('');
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
          <h3 className="text-lg font-semibold text-primary">
            Add anything that helps show what you mean
          </h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            References are optional. Add screenshots, websites or colours when they help explain the
            direction.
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
          <span className="text-sm font-semibold">Paste a screenshot</span>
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
            accept="image/*,.pdf,.txt,.md,.markdown,.html,.htm"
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
            Add a website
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

      <div className="mt-4 border-t border-border pt-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Palette size={17} aria-hidden="true" />
          <h4>What colours do you have in mind?</h4>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose one or more named colours. Reticle keeps a small stable convenience palette so your
          choices can be reproduced.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {DESCRIPTIVE_COLOUR_VOCABULARY.map((colour) => {
            const selected = selectedColours.includes(colour.label);
            return (
              <button
                key={colour.label}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() =>
                  setSelectedColours((values) =>
                    selected
                      ? values.filter((value) => value !== colour.label)
                      : [...values, colour.label]
                  )
                }
                className={`flex items-center gap-2 border px-2 py-2 text-left text-xs transition-colors hover:border-primary disabled:opacity-50 ${selected ? 'border-primary bg-muted' : 'border-border'}`}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-border"
                  style={{ backgroundColor: colour.canonical }}
                  aria-hidden="true"
                />
                {colour.label}
              </button>
            );
          })}
        </div>
        <form onSubmit={submitNamedColours} className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="reticle-primary-action text-xs"
            disabled={disabled || selectedColours.length === 0}
          >
            Add colours
          </button>
          <span className="text-xs text-muted-foreground">
            {selectedColours.length > 0
              ? `${selectedColours.length} selected`
              : 'Select as many as you like'}
          </span>
        </form>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className="hal-button text-xs"
            disabled={disabled}
            onClick={() => colourPicker.current?.click()}
          >
            Pick a colour
          </button>
          <button
            type="button"
            className="hal-button text-xs"
            disabled={disabled}
            onClick={() => setColourMode('describe')}
          >
            Describe another colour
          </button>
          <button
            type="button"
            className="hal-button text-xs"
            disabled={disabled}
            onClick={() => setColourMode('exact')}
          >
            Enter an exact colour
          </button>
          <input
            ref={colourPicker}
            type="color"
            value={pickedColour || '#17324D'}
            onChange={(event) => setPickedColour(event.target.value.toUpperCase())}
            className="sr-only"
            aria-label="Pick a colour"
            disabled={disabled}
          />
        </div>

        {pickedColour && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-l-2 border-primary pl-3">
            <span className="text-sm">Custom colour</span>
            <span
              className="h-6 w-6 rounded-full border border-border"
              style={{ backgroundColor: pickedColour }}
              aria-label={`Selected colour ${pickedColour}`}
            />
            <span className="text-xs text-muted-foreground">{pickedColour}</span>
            <button type="button" className="hal-button text-xs" onClick={addPickedColour}>
              Add this colour
            </button>
          </div>
        )}

        {colourMode === 'describe' && (
          <form onSubmit={submitDescription} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="reference-colour-description" className="sr-only">
              Describe another colour
            </label>
            <input
              id="reference-colour-description"
              value={customDescription}
              onChange={(event) => setCustomDescription(event.target.value)}
              placeholder="For example: pale green"
              className="min-w-0 flex-1 border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:border-primary"
              disabled={disabled}
            />
            <button type="submit" className="hal-button text-xs" disabled={disabled}>
              Add description
            </button>
          </form>
        )}

        {colourMode === 'exact' && (
          <form onSubmit={submitExactColours} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="reference-exact-colours" className="sr-only">
              Enter an exact colour
            </label>
            <input
              id="reference-exact-colours"
              value={exactColours}
              onChange={(event) => setExactColours(event.target.value)}
              placeholder="#17324D, rgb(40, 50, 60), hsl(210, 20%, 30%)"
              className="min-w-0 flex-1 border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:border-primary"
              disabled={disabled}
            />
            <button type="submit" className="hal-button text-xs" disabled={disabled}>
              Add exact colour
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
