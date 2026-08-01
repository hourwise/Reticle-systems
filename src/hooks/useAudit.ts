import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import { normalizeUrl } from '@/lib/url';

export interface DbFinding {
  id: string;
  audit_job_id: string;
  project_id: string;
  category: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  title: string;
  explanation: string | null;
  fix_summary: string | null;
  source_tool: string;
  verification_status: string;
  created_at: string;
}

export interface DbReport {
  id: string;
  audit_job_id: string;
  project_id: string;
  security_score: number;
  launch_readiness_score: number;
  seo_score: number;
  growth_score: number;
  plain_english_summary: string | null;
  created_at: string;
}

interface AuditJob {
  id: string;
  status: string;
  error_message: string | null;
}

interface UseAuditReturn {
  /** Run a URL scan for the given project */
  runScan: (projectId: string, url: string) => Promise<void>;
  /** Run a deterministic secret scan for the given project */
  runSecretScan: (projectId: string, url: string) => Promise<void>;
  /** Fetch findings for a project */
  fetchFindings: (projectId: string) => Promise<DbFinding[]>;
  /** Fetch the latest report for a project */
  fetchReport: (projectId: string) => Promise<DbReport | null>;
  /** Whether a scan is currently running */
  scanning: boolean;
  /** The currently running (or last) audit job */
  job: AuditJob | null;
  /** Error message if any */
  error: string | null;
}

type ScanKind = 'url_scan' | 'secret_scan';
const FUNCTION_BY_KIND: Record<ScanKind, string> = {
  url_scan: 'scan-url',
  secret_scan: 'scan-secrets',
};

export function useAudit(): UseAuditReturn {
  const { user, session } = useAuthStore();
  const [scanning, setScanning] = useState(false);
  const [job, setJob] = useState<AuditJob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runScanJob = useCallback(
    async (projectId: string, url: string, kind: ScanKind) => {
      if (!user) return;

      setScanning(true);
      setError(null);
      setJob(null);

      try {
        // Normalise URL before sending (matches edge-function behaviour)
        const scanUrl = normalizeUrl(url);
        // 1. Create audit job in DB
        const { data: jobData, error: jobError } = await supabase
          .from('audit_jobs')
          .insert({
            project_id: projectId,
            user_id: user.id,
            audit_type: kind,
            status: 'queued',
          })
          .select('id, status')
          .single();

        if (jobError) throw jobError;
        setJob(jobData as AuditJob);

        // 2. Call the edge function
        const accessToken = session?.access_token;
        if (!accessToken) throw new Error('Not authenticated');

        const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${FUNCTION_BY_KIND[kind]}`;

        const res = await fetch(functionUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            url: scanUrl,
            projectId,
            auditJobId: jobData.id,
          }),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({ error: 'Scan failed' }));
          throw new Error(errBody.error || `Scan returned ${res.status}`);
        }

        // 3. Refresh job status
        const { data: updatedJob } = await supabase
          .from('audit_jobs')
          .select('id, status, error_message')
          .eq('id', jobData.id)
          .single();

        setJob(updatedJob as AuditJob);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Scan failed';
        setError(message);
      } finally {
        setScanning(false);
      }
    },
    [user, session]
  );

  const runScan = useCallback(
    (projectId: string, url: string) => runScanJob(projectId, url, 'url_scan'),
    [runScanJob]
  );

  const runSecretScan = useCallback(
    (projectId: string, url: string) => runScanJob(projectId, url, 'secret_scan'),
    [runScanJob]
  );

  const fetchFindings = useCallback(async (projectId: string): Promise<DbFinding[]> => {
    const { data, error: fError } = await supabase
      .from('audit_findings')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (fError) throw fError;
    return (data || []) as DbFinding[];
  }, []);

  const fetchReport = useCallback(async (projectId: string): Promise<DbReport | null> => {
    const { data, error: rError } = await supabase
      .from('reports')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (rError) {
      if (rError.code === 'PGRST116') return null;
      throw rError;
    }
    return data as DbReport | null;
  }, []);

  return { runScan, runSecretScan, fetchFindings, fetchReport, scanning, job, error };
}
