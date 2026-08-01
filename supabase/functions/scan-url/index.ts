import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as cheerio from "https://esm.sh/cheerio@1.0.0";

// ─── Types ───────────────────────────────────────────────────────

interface AuditFinding {
  category: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  explanation: string;
  fix_summary: string;
  source_tool: string;
}

interface UrlAuditResult {
  url: string;
  scanned_at: string;
  status_code: number | null;
  https: boolean;
  findings: AuditFinding[];
  metadata: {
    title: string | null;
    title_length: number;
    meta_description: string | null;
    meta_description_length: number;
    og_title: string | null;
    og_description: string | null;
    og_image: string | null;
    twitter_card: string | null;
    canonical_url: string | null;
    headings: { h1: string[]; h2: string[] };
    has_robots_txt: boolean;
    has_sitemap: boolean;
    word_count: number;
  };
}

// ─── Helpers ─────────────────────────────────────────────────────

async function fetchPage(
  url: string,
): Promise<{ html: string; statusCode: number; finalUrl: string }> {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "O.D.I.N.-Audit/1.0 (Reticle Systems; +https://reticle.systems)",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
  });

  const html = await response.text();

  return {
    html,
    statusCode: response.status,
    finalUrl: response.url || url,
  };
}

async function checkRobotsTxt(baseUrl: string): Promise<boolean> {
  try {
    const robotsUrl = new URL("/robots.txt", baseUrl).href;
    const res = await fetch(robotsUrl);
    return res.status === 200;
  } catch {
    return false;
  }
}

async function checkSitemap(baseUrl: string): Promise<boolean> {
  try {
    const sitemapUrl = new URL("/sitemap.xml", baseUrl).href;
    const res = await fetch(sitemapUrl);
    return res.status === 200;
  } catch {
    return false;
  }
}

// ─── Audit Logic ─────────────────────────────────────────────────

function auditHtml(
  $: cheerio.CheerioAPI,
  url: string,
  statusCode: number,
): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const isHttps = url.startsWith("https://");

  const add = (
    category: string,
    severity: AuditFinding["severity"],
    title: string,
    explanation: string,
    fix: string,
    source = "lighthouse",
  ) => {
    findings.push({ category, severity, title, explanation, fix_summary: fix, source_tool: source });
  };

  // ── Security ──
  if (!isHttps) {
    add(
      "security", "critical",
      "Website not served over HTTPS",
      "Your site uses HTTP instead of HTTPS. All data sent between the browser and your server is transmitted in plain text and can be intercepted.",
      "Enable HTTPS. Most hosting providers (Vercel, Netlify, Supabase) enable it automatically. If self-hosted, use Let's Encrypt for a free SSL certificate.",
    );
  }

  if (statusCode >= 400) {
    add(
      "security", "high",
      `Page returned error status ${statusCode}`,
      `Your URL returned HTTP ${statusCode}. Users and search engines may not be able to access your page.`,
      "Check your hosting configuration. Ensure the page exists and the server is running. Verify DNS settings if you recently set up a custom domain.",
    );
  }

  if (statusCode >= 300 && statusCode < 400) {
    add(
      "seo", "low",
      `Page returned redirect status ${statusCode}`,
      `Your URL is redirecting (HTTP ${statusCode}). While redirects are common, ensure this is intentional and not a broken redirect chain.`,
      "Verify the redirect target is correct. Avoid redirect chains. Use 301 for permanent redirects and 302 for temporary ones.",
    );
  }

  // ── SEO: Title ──
  const title = $("title").first().text().trim();
  if (!title) {
    add(
      "seo", "high",
      "Missing page title",
      "Your page has no <title> tag. The title is critical for SEO and appears as the clickable headline in search results.",
      "Add a descriptive <title> tag in your <head>. Keep it under 60 characters. Include your primary keyword and brand name.",
      "custom",
    );
  } else if (title.length > 60) {
    add(
      "seo", "medium",
      `Page title too long (${title.length} characters)`,
      "Search engines typically display the first 50-60 characters of a title. Longer titles get truncated in results.",
      `Shorten your title. Move the brand name to the end. Keep it to 50-60 characters.`,
      "custom",
    );
  } else if (title.length < 15) {
    add(
      "seo", "low",
      `Page title too short (${title.length} characters)`,
      "Short titles miss the opportunity to include keywords that help search engines and users understand your page.",
      "Expand your title to 30-60 characters. Include your primary keyword and a brief description.",
      "custom",
    );
  }

  // ── SEO: Meta Description ──
  const metaDesc = $('meta[name="description"]').attr("content")?.trim() || null;
  if (!metaDesc) {
    add(
      "seo", "high",
      "Missing meta description",
      "No <meta name=\"description\"> tag found. The meta description appears under your title in search results and influences click-through rates.",
      "Add a meta description (120-155 characters) that summarises the page and includes a call to action.",
      "custom",
    );
  } else if (metaDesc.length > 160) {
    add(
      "seo", "medium",
      `Meta description too long (${metaDesc.length} characters)`,
      "Search engines truncate meta descriptions longer than ~155-160 characters.",
      "Trim your meta description to 120-155 characters. Put the most important information first.",
      "custom",
    );
  }

  // ── SEO: Open Graph ──
  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() || null;
  const ogDesc = $('meta[property="og:description"]').attr("content")?.trim() || null;
  const ogImage = $('meta[property="og:image"]').attr("content")?.trim() || null;

  if (!ogTitle && !ogDesc && !ogImage) {
    add(
      "seo", "medium",
      "Missing Open Graph tags",
      "No Open Graph (OG) tags found. Without OG tags, social media platforms cannot generate rich previews when your link is shared.",
      "Add og:title, og:description, og:image, and og:url meta tags. Use opengraph.xyz to preview how your link will appear.",
      "custom",
    );
  } else {
    if (!ogTitle) {
      add("seo", "low", "Missing og:title tag",
        "The og:title tag controls the title shown when your page is shared on social media.",
        'Add <meta property="og:title" content="Your Title"> to your <head>.', "custom");
    }
    if (!ogImage) {
      add("seo", "medium", "Missing og:image tag",
        "Without an og:image, social media shares will appear without a preview image. This significantly reduces engagement.",
        'Add a 1200x630px image: <meta property="og:image" content="https://yoursite.com/image.jpg">.', "custom");
    }
  }

  // ── SEO: Twitter Card ──
  const twitterCard = $('meta[name="twitter:card"]').attr("content")?.trim() || null;
  if (!twitterCard) {
    add(
      "seo", "low",
      "Missing Twitter Card tag",
      "Without a Twitter Card tag, links shared on Twitter/X will not display rich previews.",
      'Add <meta name="twitter:card" content="summary_large_image"> along with twitter:title, twitter:description, and twitter:image tags.',
      "custom",
    );
  }

  // ── SEO: Canonical URL ──
  const canonical = $('link[rel="canonical"]').attr("href")?.trim() || null;
  if (!canonical) {
    add(
      "seo", "low",
      "Missing canonical URL",
      "A canonical URL tells search engines which version of a page is the authoritative one. Without it, duplicate content issues may arise.",
      'Add <link rel="canonical" href="https://yoursite.com/page"> to your <head>.',
      "custom",
    );
  }

  // ── SEO: Headings ──
  const h1s = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean);
  const h2s = $("h2").map((_, el) => $(el).text().trim()).get().filter(Boolean);

  if (h1s.length === 0) {
    add(
      "seo", "high",
      "No H1 heading found",
      "Your page has no <h1> tag. The H1 is the main heading and one of the most important on-page SEO elements.",
      "Add a single <h1> that describes the page content. Include your primary keyword. Each page should have exactly one H1.",
      "custom",
    );
  } else if (h1s.length > 1) {
    add(
      "seo", "medium",
      `Multiple H1 headings found (${h1s.length})`,
      "Best practice is to have a single H1 per page. Multiple H1s can confuse search engines about the primary topic.",
      "Use one H1 for the main page title. Convert other H1s to H2s or other heading levels.",
      "custom",
    );
  }

  if (h2s.length === 0) {
    add(
      "seo", "low",
      "No H2 headings found",
      "H2 headings help structure your content and improve readability. Search engines use them to understand content hierarchy.",
      "Add H2 headings to break your content into clear sections. Use keywords naturally in your headings.",
      "custom",
    );
  }

  // ── Content ──
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText.split(" ").filter((w) => w.length > 0).length;

  if (wordCount < 100) {
    add(
      "seo", "medium",
      `Very low word count (${wordCount} words)`,
      'Pages with very little content are often considered "thin content" by search engines and may rank poorly.',
      "Add at least 300 words of relevant, high-quality content. Focus on answering user questions about your topic.",
      "custom",
    );
  }

  return findings;
}

// ─── Edge Function ───────────────────────────────────────────────

serve(async (req: Request) => {
  // CORS
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const { url, projectId, auditJobId } = await req.json();

    if (!url || !projectId || !auditJobId) {
      return new Response(
        JSON.stringify({ error: "url, projectId, and auditJobId are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Auth — get user from Supabase auth header
    const authHeader = req.headers.get("Authorization") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    }

    // Update audit job to running
    await supabase.from("audit_jobs").update({ status: "running", started_at: new Date().toISOString() }).eq("id", auditJobId);

    // Normalise URL — strip any malformed scheme, then re-add cleanly
    let normalised = url.trim()
      .replace(/^https?[:\\]+[\/\\]*/i, '')  // strip https:/, https:\, http://, etc.
      .replace(/^\/+/, '');                    // strip leading slashes
    if (!/^https?:\/\//i.test(normalised)) {
      normalised = 'https://' + normalised;
    }

    const isHttps = normalised.startsWith("https://");

    // Fetch page
    const { html, statusCode } = await fetchPage(normalised);
    const $ = cheerio.load(html);

    // Run checks
    const findings = auditHtml($, normalised, statusCode || 0);

    // Check robots.txt and sitemap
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

    // Extract metadata
    const title = $("title").first().text().trim() || null;
    const metaDescription = $('meta[name="description"]').attr("content")?.trim() || null;
    const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() || null;
    const ogDescription = $('meta[property="og:description"]').attr("content")?.trim() || null;
    const ogImage = $('meta[property="og:image"]').attr("content")?.trim() || null;
    const twitterCard = $('meta[name="twitter:card"]').attr("content")?.trim() || null;
    const canonicalUrl = $('link[rel="canonical"]').attr("href")?.trim() || null;
    const h1s = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean);
    const h2s = $("h2").map((_, el) => $(el).text().trim()).get().filter(Boolean);
    const bodyText = $("body").text().replace(/\s+/g, " ").trim();
    const wordCount = bodyText.split(" ").filter((w) => w.length > 0).length;

    // Store findings in database
    const now = new Date().toISOString();
    for (const f of findings) {
      await supabase.from("audit_findings").insert({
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
      });
    }

    // Store report
    const scores = computeScores(findings);
    await supabase.from("reports").insert({
      audit_job_id: auditJobId,
      project_id: projectId,
      user_id: user.id,
      report_json: {
        metadata: {
          title,
          title_length: title?.length || 0,
          meta_description: metaDescription,
          meta_description_length: metaDescription?.length || 0,
          og_title: ogTitle,
          og_description: ogDescription,
          og_image: ogImage,
          twitter_card: twitterCard,
          canonical_url: canonicalUrl,
          headings: { h1: h1s, h2: h2s },
          has_robots_txt: hasRobotsTxt,
          has_sitemap: hasSitemap,
          word_count: wordCount,
        },
      },
      plain_english_summary: generateSummary(findings),
      security_score: scores.security,
      seo_score: scores.seo,
      launch_readiness_score: scores.launchReadiness,
      growth_score: scores.growth,
      created_at: now,
    });

    // Update audit job to completed
    await supabase.from("audit_jobs").update({ status: "completed", completed_at: now }).eq("id", auditJobId);

    return new Response(
      JSON.stringify({ success: true, findingCount: findings.length }),
      { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    // Try to mark job as failed if we have context
    try {
      const body = await req.clone().json().catch(() => ({}));
      if (body.auditJobId) {
        const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
        const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
        if (supabaseUrl && supabaseServiceKey) {
          const supabase = createClient(supabaseUrl, supabaseServiceKey);
          await supabase.from("audit_jobs").update({ status: "failed", error_message: message, completed_at: new Date().toISOString() }).eq("id", body.auditJobId);
        }
      }
    } catch {
      // ignore cleanup errors
    }

    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } },
    );
  }
});

// ─── Score computation ───────────────────────────────────────────

function computeScores(findings: AuditFinding[]) {
  let security = 70;
  let launchReadiness = 65;
  let seo = 50;
  let growth = 50;

  const penalties: Record<string, number> = { critical: 25, high: 15, medium: 8, low: 3, info: 0 };

  for (const f of findings) {
    const penalty = penalties[f.severity] || 0;
    if (f.category === "security") security -= penalty;
    if (f.category === "launch") launchReadiness -= penalty;
    if (f.category === "seo") seo -= penalty;
    if (f.category === "growth") growth -= penalty;
  }

  return {
    security: Math.max(0, Math.min(100, security)),
    launchReadiness: Math.max(0, Math.min(100, launchReadiness)),
    seo: Math.max(0, Math.min(100, seo)),
    growth: Math.max(0, Math.min(100, growth)),
  };
}

function generateSummary(findings: AuditFinding[]): string {
  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const total = findings.length;

  let summary = `O.D.I.N. completed a live URL scan and found ${total} issue${total !== 1 ? "s" : ""}. `;

  if (critical > 0) {
    summary += `${critical} critical blocker${critical > 1 ? "s" : ""} must be resolved before launch. `;
  }
  if (high > 0) {
    summary += `${high} high-severity finding${high > 1 ? "s" : ""} require${high === 1 ? "s" : ""} attention. `;
  }
  if (critical === 0 && high === 0) {
    summary += "No critical or high-severity issues were detected. ";
  }
  summary += "Review all findings below for detailed explanations and step-by-step fix instructions.";

  return summary;
}
