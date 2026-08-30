import { parseProjectSpec, type ProjectSpec } from '@project-spec';

export const LOCAL_SPEC_KEY = 'reticle:phoenix:latest-spec';

export interface PhoenixSavedState {
  spec: ProjectSpec | null;
  error: string | null;
}

export function loadPhoenixSpec(): PhoenixSavedState {
  try {
    const raw = localStorage.getItem(LOCAL_SPEC_KEY);
    if (!raw) return { spec: null, error: null };
    return parseProjectSpec(raw);
  } catch {
    return { spec: null, error: 'Saved draft could not be read from local storage.' };
  }
}
