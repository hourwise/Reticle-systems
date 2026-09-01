import { RETICLE_CONTAINER_MIME_TYPE } from '@reticle-container';
import { portableProjectFilename } from './phoenixPortableProject';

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

export function downloadPortableProject(containerBytes: ArrayBuffer, projectName: string): void {
  const blob = new Blob([containerBytes], { type: RETICLE_CONTAINER_MIME_TYPE });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = portableProjectFilename(projectName);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
