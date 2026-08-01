-- ============================================================================
-- Reticle Systems - Harden RLS and Storage (002)
-- Date: 2026-08-01
--
-- * Adds missing RLS policies (update/delete on user-owned tables).
-- * Explicitly revokes client grants on server-only tables (defense in depth).
-- * Adds updated_at triggers.
-- * Creates a private per-user 'uploads' storage bucket with RLS policies.
-- ============================================================================

-- ── updated_at helper ───────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger set_projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

create trigger set_audit_findings_updated_at before update on public.audit_findings
  for each row execute function public.set_updated_at();

create trigger set_credits_updated_at before update on public.credits
  for each row execute function public.set_updated_at();

create trigger set_scanner_rules_updated_at before update on public.scanner_rules
  for each row execute function public.set_updated_at();

-- ── Missing RLS policies ────────────────────────────────────────────────────

-- audit_findings: users may update their own findings (verification loop) and
-- delete their own findings (cleanup).
create policy "Users can update own findings"
  on public.audit_findings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own findings"
  on public.audit_findings for delete
  using (auth.uid() = user_id);

-- project_answers: users may update/delete their own answers.
create policy "Users can update own project answers"
  on public.project_answers for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own project answers"
  on public.project_answers for delete
  using (auth.uid() = user_id);

-- audit_jobs: users may update their own jobs. (Today job status is written by
-- the backend edge function with the service-role key; this policy keeps the
-- permission surface explicit and future-proof for client-driven re-scans.)
create policy "Users can update own audit jobs"
  on public.audit_jobs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- reports: users may update their own reports (e.g. verification states).
create policy "Users can update own reports"
  on public.reports for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── Server-only tables: explicit revoke (defense in depth) ─────────────────
-- These tables are managed exclusively by backend functions using the
-- service-role key. RLS already denies client access when no policy matches,
-- but explicit grants make the boundary auditable and resistant to policy
-- regressions.

revoke all on public.credits       from anon, authenticated;
revoke all on public.credit_ledger from anon, authenticated;
revoke all on public.payments      from anon, authenticated;
revoke all on public.ai_usage_logs from anon, authenticated;

-- Credits are readable by the owner so the UI can display the balance.
grant select on public.credits to authenticated;

-- ── Storage: private per-user uploads bucket ────────────────────────────────

insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', false)
on conflict (id) do nothing;

-- Allow authenticated users to see the uploads bucket metadata.
create policy "Authenticated users can read uploads bucket"
  on storage.buckets for select
  to authenticated
  using (id = 'uploads');

-- Object paths are namespaced as {user_id}/{...}. Every policy constrains the
-- first path segment to the authenticated user's id.
create policy "Users can read own uploads"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'uploads' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can insert own uploads"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'uploads' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can update own uploads"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'uploads' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'uploads' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own uploads"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'uploads' and auth.uid()::text = (storage.foldername(name))[1]);
