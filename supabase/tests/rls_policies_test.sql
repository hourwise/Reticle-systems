-- ============================================================================
-- Reticle Systems - RLS policy tests (pgTAP)
--
-- Run against a local Supabase instance with Docker:
--   supabase start
--   supabase db test
--
-- These tests assert the security invariants documented in
-- docs/TESTING_AND_VERIFICATION.md: ownership enforcement, server-only
-- tables, and unauthenticated denial.
-- ============================================================================

begin;

select plan(18);

-- ── Helpers ─────────────────────────────────────────────────────────────────

-- Set the JWT claim used by auth.uid() for the current transaction.
create or replace function tests.set_auth(uid uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid::text)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Reset to anonymous.
create or replace function tests.reset_auth()
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('role', 'anon', true);
end;
$$;

-- ── Fixtures ────────────────────────────────────────────────────────────────

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'alice@example.com'),
  ('00000000-0000-0000-0000-000000000002', 'bob@example.com');

insert into public.profiles (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'alice@example.com'),
  ('00000000-0000-0000-0000-000000000002', 'bob@example.com');

insert into public.projects (id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'Alice project'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000002', 'Bob project');

insert into public.credits (id, user_id, credit_type, quantity) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000001', 'free_scan', 1);

-- ── Unauthenticated access is denied ────────────────────────────────────────

select tests.reset_auth();

select is(
  (select count(*) from public.projects),
  0::bigint,
  'anon cannot read projects'
);

select is(
  (select count(*) from public.profiles),
  0::bigint,
  'anon cannot read profiles'
);

select is(
  (select count(*) from public.credits),
  0::bigint,
  'anon cannot read credits'
);

-- ── Ownership enforcement ───────────────────────────────────────────────────

select tests.set_auth('00000000-0000-0000-0000-000000000001');

select is(
  (select count(*) from public.projects),
  1::bigint,
  'authenticated user can only read their own projects'
);

select is(
  (select name from public.projects limit 1),
  'Alice project',
  'user reads only their own project row'
);

select is(
  (select count(*) from public.credits),
  1::bigint,
  'owner can read their own credits'
);

-- Alice cannot modify Bob's project.
select lives_ok(
  $$ update public.projects set name = 'hacked' where id = '00000000-0000-0000-0000-0000000000a2' $$,
  'update of another user project is allowed to run without error'
);

select is(
  (select name from public.projects where id = '00000000-0000-0000-0000-0000000000a2'),
  'Bob project',
  'update of another user project has no effect'
);

-- ── Server-only tables ──────────────────────────────────────────────────────

-- credit_ledger / payments / ai_usage_logs have no client grants at all.
select throws_ok(
  $$ insert into public.credit_ledger (user_id, delta, reason)
     values ('00000000-0000-0000-0000-000000000001', 5, 'test') $$,
  NULL,
  '42501',
  'authenticated cannot insert into credit_ledger'
);

select throws_ok(
  $$ insert into public.payments
     (user_id, stripe_checkout_session_id, stripe_event_id, amount_total, currency, status)
     values ('00000000-0000-0000-0000-000000000001', 'cs_test', 'evt_test', 100, 'gbp', 'paid') $$,
  NULL,
  '42501',
  'authenticated cannot insert into payments'
);

select throws_ok(
  $$ insert into public.ai_usage_logs (user_id, provider, model)
     values ('00000000-0000-0000-0000-000000000001', 'openai', 'gpt-4o') $$,
  NULL,
  '42501',
  'authenticated cannot insert into ai_usage_logs'
);

-- ── Ownership on child tables ───────────────────────────────────────────────

insert into public.audit_jobs (id, project_id, user_id, audit_type, status) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'url_scan', 'completed'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000002', 'url_scan', 'completed');

insert into public.audit_findings
  (id, audit_job_id, project_id, user_id, category, severity, title)
values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'seo', 'high', 'Alice finding'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000002', 'seo', 'high', 'Bob finding');

select is(
  (select count(*) from public.audit_findings),
  1::bigint,
  'user only sees their own findings'
);

select lives_ok(
  $$ update public.audit_findings
     set verification_status = 'user_claimed_fixed'
     where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'user can update their own finding verification status'
);

select is(
  (select verification_status from public.audit_findings where id = '00000000-0000-0000-0000-0000000000f1'),
  'user_claimed_fixed',
  'finding verification update persisted'
);

-- ── Storage policies ────────────────────────────────────────────────────────

select is(
  (select count(*) from storage.objects where bucket_id = 'uploads'),
  0::bigint,
  'authenticated user cannot list other uploads'
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner)
     values ('uploads', '00000000-0000-0000-0000-000000000001/shot.png', '00000000-0000-0000-0000-000000000001') $$,
  'user can insert into their own upload folder'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner)
     values ('uploads', '00000000-0000-0000-0000-000000000002/other.png', '00000000-0000-0000-0000-000000000001') $$,
  NULL,
  '42501',
  'user cannot insert into another user upload folder'
);

-- ── Cleanup ─────────────────────────────────────────────────────────────────

rollback;
