-- ============================================================================
-- Reticle Systems - Extend audit types (003)
-- Date: 2026-08-01
--
-- Adds `secret_scan` as a valid audit_jobs.audit_type so the scan-secrets
-- edge function can create its own jobs.
-- ============================================================================

alter table public.audit_jobs
  drop constraint if exists audit_jobs_audit_type_check,
  add constraint audit_jobs_audit_type_check
    check (audit_type in ('url_scan', 'secret_scan', 'repo_scan', 'zip_upload'));
