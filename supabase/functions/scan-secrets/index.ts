import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchPage, isPublicUrl, normalizeUrl } from "../_shared/audit.ts";
import { looksLikeEnvFile, scanHtmlForSecrets } from "../_shared/secrets.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  let body: { url?: string; projectId?: string; auditJobId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { url, projectId, auditJobId } = body;
  if (!url || !projectId || !auditJobId) {
    return json({ error: "url, projectId, and auditJobId are required" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !supabaseServiceKey) {
    return json({ error: "Server configuration error" }, 500);
  }
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // ── Authentication ─────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }

  // ── Ownership verification (service-role client bypasses RLS) ──
  const { data: auditJob, error: jobErr } = await supabase
    .from("audit_jobs")
    .select("id, project_id, user_id, status")
    .eq("id", auditJobId)
    .maybeSingle();

  if (jobErr || !auditJob) return json({ error: "Audit job not found" }, 404);
  if (auditJob.user_id !== user.id) {
    return json({ error: "Not authorized to access this audit job" }, 403);
  }

  const { data: project, error: projErr } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projErr || !project) return json({ error: "Project not found" }, 404);
  if (project.user_id !== user.id) {
    return json({ error: "Not authorized to access this project" }, 403);
  }
  if (auditJob.project_id !== projectId) {
    return json({ error: "Audit job does not belong to this project" }, 400);
  }

  const now = new Date().toISOString();
  await supabase
    .from("audit_jobs")
    .update({ status: "running", started_at: now })
    .eq("id", auditJobId);

  try {
    const normalised = normalizeUrl(url);
    if (!isPublicUrl(normalised)) {
      throw new Error("URL must be a public http(s) address");
    }

    // ── Scan the page content for secrets ────────────────────────
    const { html } = await fetchPage(normalised);
    const findings = scanHtmlForSecrets(html, normalised);

    // ── Check for an exposed .env file at the origin ─────────────
    try {
      const origin = new URL(normalised).origin;
      const envUrl = `${origin}/.env`;
      const envRes = await fetch(envUrl, {
        headers: {
          "User-Agent": "O.D.I.N.-Audit/1.0 (Reticle Systems; +https://reticle.systems)",
        },
        redirect: "follow",
      });
      if (envRes.status === 200) {
        const envContent = await envRes.text();
        if (looksLikeEnvFile(envContent)) {
          findings.push({
            category: "secrets",
            severity: "critical",
            title: "Exposed .env file detected",
            explanation:
              "The site serves a .env file at its root. This file almost always contains secrets such as database URLs, API keys, and tokens, and must never be publicly accessible.",
            fix_summary:
              "Block access to .env (and all dotfiles) in hosting configuration. Ensure .gitignore excludes .env and that the file is removed from the deployment.",
            source_tool: "secret-scanner",
          });
        }
      }
    } catch {
      // The .env check is best-effort; a failure must not fail the scan.
    }

    // ── Persist findings ─────────────────────────────────────────
    if (findings.length > 0) {
      const rows = findings.map((f) => ({
        audit_job_id: auditJobId,
        project_id: projectId,
        user_id: user.id,
        category: f.category,
        severity: f.severity,
        title: f.title,
        explanation: f.explanation,
        redacted_snippet: f.redacted_snippet || null,
        fix_summary: f.fix_summary,
        source_tool: f.source_tool,
        created_at: now,
        updated_at: now,
      }));

      const { error: insertErr } = await supabase.from("audit_findings").insert(rows);
      if (insertErr) throw insertErr;
    }

    await supabase
      .from("audit_jobs")
      .update({ status: "completed", completed_at: now })
      .eq("id", auditJobId);

    return json({ success: true, findingCount: findings.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    try {
      await supabase
        .from("audit_jobs")
        .update({ status: "failed", error_message: message, completed_at: new Date().toISOString() })
        .eq("id", auditJobId);
    } catch {
      // ignore cleanup errors
    }
    return json({ error: message }, 500);
  }
});
