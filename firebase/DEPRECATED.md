# Firebase — DEPRECATED / LEGACY

> **Status:** Deprecated (2026-08-01). Kept for reference only. Not used by the frontend or the deployed backend.

## Why it is deprecated

- The frontend uses **Supabase exclusively** (`src/` contains zero Firebase imports).
- **Supabase is the canonical backend**: PostgreSQL + RLS, Auth, Edge Functions, and Storage.
- This folder contains only a near-duplicate of the Supabase `scan-url` Edge Function.
- There are **no Firebase configuration files** (`firebase.json`, `firestore.rules`, `storage.rules`) and no deployed Firebase project in active use (the legacy `.firebaserc` points at project `vibesheild`).

## What is in this folder

| Path | Contents |
|---|---|
| `functions/src/index.ts` | Legacy URL-scanning Cloud Function (duplicate of `supabase/functions/scan-url`) |
| `functions/lib/` | Build output (generated — do not edit) |

## Decisions

1. **Do not build new features on Firebase.** New backend work goes to Supabase Edge Functions.
2. **Do not deploy the Firebase functions.** The Supabase `scan-url` and `scan-secrets` Edge Functions are canonical.
3. **Archive plan:** once the Supabase path is confirmed stable in production, this folder may be removed from the repository. See `docs/ARCHITECTURE.md` (Firebase/Supabase reconciliation) and `docs/ROADMAP.md` (Phase 0).

## Related

- `docs/ARCHITECTURE.md` — reconciliation and target architecture
- `supabase/functions/scan-url/index.ts` — canonical URL scanner
- `supabase/functions/scan-secrets/index.ts` — canonical secret scanner
