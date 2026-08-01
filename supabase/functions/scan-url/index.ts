import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as cheerio from "https://esm.sh/cheerio@1.0.0";
import {
  auditHtml,
  checkRobotsTxt,
  checkSitemap,
  computeScores,
  extractMetadata,
  fetchPage,
  generateSummary,
  isPublicUrl,
  normalizeUrl,
} from "../_shared/audit.ts";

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

async function getAdminClient(): Promise<ReturnType<typeof createClient>> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Server configuration error");
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

serve(async (req: Request) => {
  // CORS preflight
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

  const supabase = await getAdminClient();

  // ── Authentication ─────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }

  // ── Ownership verification ─────────────────────────────────────
  // The service-role client bypasses RLS, so ownership must be checked
  // explicitly here. Without this, any authenticated user could write
  // findings or flip status on another user's audit job.
  const { data: auditJob, error: jobErr } = await supabase
    .from("audit_jobs")
    .select("id, project_id, user_id, status")
    .eq("id", auditJobId)
    .maybeSingle();

  if (jobErr || !auditJob) {
    return json({ error: "Audit job not found" }, 404);
  }
  if (auditJob.user_id !== user.id) {
    return json({ error: "Not authorized to access this audit job" }, 403);
  }

  const { data: project, error: projErr } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projErr || !project) {
    return json({ error: "Project not found" }, 404);
  }
  if (project.user_id !== user.id) {
    return json({ error: "Not authorized to access this project" }, 403);
  }
  if (auditJob.project_id !== projectId) {
    return json({ error: "Audit job does not belong to this project" }, 400);
  }

  // ── Mark job running ───────────────────────────────────────────
  const now = new Date().toISOString();
  await supabase
    .from("audit_jobs")
    .update({ status: "running", started_at: now })
    .eq("id", auditJobId);

  try {
    // ── Validate and normalise the target URL (SSRF guard) ───────
    const normalised = normalizeUrl(url);
    if (!isPublicUrl(normalised)) {
      throw new Error("URL must be a public http(s) address");
    }

    // ── Fetch and audit ──────────────────────────────────────────
    const { html, statusCode, finalUrl } = await fetchPage(normalised);
    const $ = cheerio.load(html);

    // Use the final URL after redirects so the HTTPS check reflects
    // what the browser actually receives (e.g. http→https redirects).
    const findings = auditHtml($, finalUrl || normalised, statusCode || 0);

    const hasRobotsTxt = await checkRobotsTxt(normalised);
    const hasSitemap = await checkSitemap(normalised);

    if (!hasRobotsTxt) {
      findings.push({
        category: "seo", severity: "medium",
        title: "Missing robots.txt",
        explanation: "No robots.txt file found. This file tells search engines which pages to crawl and which to ignore.",
        fix_summary: "Create a robots.txt file at the root of your site. At minimum, include `User-agent: *` and `Allow: /`.",
        source_tool: "custom",
      });
    }

    if (!hasSitemap) {
      findings.push({
        category: "seo", severity: "low",
        title: "Missing sitemap.xml",
        explanation: "No sitemap.xml found. A sitemap helps search engines discover and index all your pages.",
        fix_summary: "Generate a sitemap.xml and place it at the root of your site. Submit it to Google Search Console.",
        source_tool: "custom",
      });
    }

    const metadata = extractMetadata($, hasRobotsTxt, hasSitemap);

    // ── Persist findings (single batched insert) ─────────────────
    if (findings.length > 0) {
      const rows = findings.map((f) => ({
        audit_job_id: auditJobId,
        project_id: projectId,
        user_id: user.id,
        category: f.category,
        severity: f.severity,
        title: f.title,
        explanation: f.explanation,
        fix_summary: f.fix_summary,
        source_tool: f.source_tool,
        created_at: now,
        updated_at: now,
      }));

      const { error: insertErr } = await supabase.from("audit_findings").insert(rows);
      if (insertErr) throw insertErr;
    }

    // ── Persist report ───────────────────────────────────────────
    const scores = computeScores(findings);
    const { error: reportErr } = await supabase.from("reports").insert({
      audit_job_id: auditJobId,
      project_id: projectId,
      user_id: user.id,
      report_json: { metadata },
      plain_english_summary: generateSummary(findings),
      security_score: scores.security,
      seo_score: scores.seo,
      launch_readiness_score: scores.launchReadiness,
      growth_score: scores.growth,
      created_at: now,
    });
    if (reportErr) throw reportErr;

    // ── Mark job completed ───────────────────────────────────────
    await supabase
      .from("audit_jobs")
      .update({ status: "completed", completed_at: now })
      .eq("id", auditJobId);

    return json({ success: true, findingCount: findings.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    // Mark the job as failed with the redacted error message.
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
