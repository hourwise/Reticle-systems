/**
 * Normalise a user-supplied URL.
 *
 * - Preserves an explicit http:// or https:// scheme (so HTTP-only sites
 *   can be detected by the scanner).
 * - Strips malformed scheme remnants (e.g. `https:/`, `https:\`) and
 *   leading slashes.
 * - Adds https:// when no usable scheme is present.
 *
 * Mirrors `supabase/functions/_shared/audit.ts` so the frontend and the
 * edge function agree on URL handling.
 */
export function normalizeUrl(input: string): string {
  const trimmed = input.trim().replace(/^\/+/, '');

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const stripped = trimmed.replace(/^https?[:\\]+[\/\\]*/i, '').replace(/^\/+/, '');
  return `https://${stripped}`;
}
