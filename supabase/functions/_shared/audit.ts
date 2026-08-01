// ─────────────────────────────────────────────────────────────────────
// Shared URL-audit logic for Supabase Edge Functions.
//
// Kept dependency-light and framework-free so it can be unit-tested with
// `deno test` (see audit_test.ts) and reused by multiple edge functions.
//
// SSRF guidance: user-supplied URLs are fetched server-side, so the
// target must be validated before any network request is made. See
// isPublicUrl().
// ─────────────────────────────────────────────────────────────────────
import * as cheerio from "https://esm.sh/cheerio@1.0.0";

// ─── Types ───────────────────────────────────────────────────────

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface AuditFinding {
  category: string;
  severity: Severity;
  title: string;
  explanation: string;
  fix_summary: string;
  source_tool: string;
}

export interface UrlAuditMetadata {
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
}

export interface Scores {
  security: number;
  launchReadiness: number;
  seo: number;
  growth: number;
}

// ─── URL handling ─────────────────────────────────────────────────

/**
 * Normalise a user-supplied URL.
 *
 * - Preserves an explicit http:// or https:// scheme so that HTTP-only
 *   sites can be detected (forcing https would make the "not served
 *   over HTTPS" check dead code).
 * - Strips malformed scheme remnants (e.g. `https:/`, `https:\`) and
 *   leading slashes.
 * - Adds https:// when no usable scheme is present.
 */
export function normalizeUrl(input: string): string {
  const trimmed = input.trim().replace(/^\/+/, "");

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const stripped = trimmed.replace(/^https?[:\\]+[\/\\]*/i, "").replace(/^\/+/, "");
  return "https://" + stripped;
}

/**
 * SSRF guard. Returns true only for targets that are safe for the
 * edge function to fetch: public http(s) URLs with no embedded
 * credentials and no private/reserved hostnames.
 *
 * Deny-list covers: localhost, .local/.internal suffixes, private IPv4
 * ranges (10/8, 127/8, 169.254/16, 172.16/12, 192.168/16, 0/8,
 * multicast/reserved), and private/link-local IPv6 ranges.
 */
export function isPublicUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();

  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }

  // IPv4 literal
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a >= 224) return false; // multicast and reserved
    return true;
  }

  // IPv6 literal
  if (host.includes(":")) {
    if (host === "::1") return false;
    if (host.startsWith("::")) return false; // unspecified
    if (host.startsWith("fc") || host.startsWith("fd")) return false; // ULA fc00::/7
    if (host.startsWith("fe8") || host.startsWith("fe9") || host.startsWith("fea") || host.startsWith("feb")) {
      return false; // link-local fe80::/10
    }
  }

  return true;
}

// ─── Remote checks ────────────────────────────────────────────────

async function fetchWithTimeout(url: string, timeoutMs = 15000, maxBytes = 5 * 1024 * 1024) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "O.D.I.N.-Audit/1.0 (Reticle Systems; +https://reticle.systems)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      return { response, text };
    }

    let received = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        throw new Error(`Response exceeded ${maxBytes} bytes`);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const text = new TextDecoder().decode(bytes);
    return { response, text };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPage(
  url: string,
): Promise<{ html: string; statusCode: number; finalUrl: string }> {
  const { response, text } = await fetchWithTimeout(url);
  return {
    html: text,
    statusCode: response.status,
    finalUrl: response.url || url,
  };
}

export async function checkRobotsTxt(baseUrl: string): Promise<boolean> {
  try {
    const robotsUrl = new URL("/robots.txt", baseUrl).href;
    const res = await fetch(robotsUrl, { redirect: "follow" });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function checkSitemap(baseUrl: string): Promise<boolean> {
  try {
    const sitemapUrl = new URL("/sitemap.xml", baseUrl).href;
    const res = await fetch(sitemapUrl, { redirect: "follow" });
    return res.status === 200;
  } catch {
    return false;
  }
}

// ─── HTML audit ───────────────────────────────────────────────────

export function auditHtml(
  $: cheerio.CheerioAPI,
  url: string,
  statusCode: number,
): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const isHttps = url.startsWith("https://");

  const add = (
    category: string,
    severity: Severity,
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
      "Shorten your title. Move the brand name to the end. Keep it to 50-60 characters.",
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
      'No <meta name="description"> tag found. The meta description appears under your title in search results and influences click-through rates.',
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

export function extractMetadata(
  $: cheerio.CheerioAPI,
  hasRobotsTxt: boolean,
  hasSitemap: boolean,
): UrlAuditMetadata {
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

  return {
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
  };
}

// ─── Scoring and summary ──────────────────────────────────────────

export function computeScores(findings: AuditFinding[]): Scores {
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

export function generateSummary(findings: AuditFinding[]): string {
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
