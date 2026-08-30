export function downloadPhoenixFile(name: string, contents: string): void {
  const blob = new Blob([contents], {
    type: name.endsWith('.json') ? 'application/json' : 'text/markdown',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
