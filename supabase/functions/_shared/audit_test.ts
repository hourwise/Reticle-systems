// Deno unit tests for the shared URL-audit logic.
// Run with:  deno test --allow-net supabase/functions/_shared/audit_test.ts
import { assertEquals, assert } from "https://deno.land/std@0.208.0/assert/mod.ts";
import * as cheerio from "https://esm.sh/cheerio@1.0.0";
import {
  auditHtml,
  computeScores,
  extractMetadata,
  generateSummary,
  isPublicUrl,
  normalizeUrl,
} from "./audit.ts";

// ─── normalizeUrl ────────────────────────────────────────────────

Deno.test("normalizeUrl: adds https:// when no scheme is present", () => {
  assertEquals(normalizeUrl("example.com"), "https://example.com");
  assertEquals(normalizeUrl("  example.com/path  "), "https://example.com/path");
});

Deno.test("normalizeUrl: keeps an existing http(s) scheme", () => {
  assertEquals(normalizeUrl("http://example.com"), "http://example.com");
  assertEquals(normalizeUrl("https://example.com/page"), "https://example.com/page");
});

Deno.test("normalizeUrl: strips malformed schemes and leading slashes", () => {
  assertEquals(normalizeUrl("https:/example.com"), "https://example.com");
  assertEquals(normalizeUrl("https:\\example.com"), "https://example.com");
  assertEquals(normalizeUrl("///example.com"), "https://example.com");
});

Deno.test("normalizeUrl: always returns https:// for schemeless input", () => {
  assert(normalizeUrl("example.com").startsWith("https://"));
});

// ─── isPublicUrl (SSRF guard) ────────────────────────────────────

Deno.test("isPublicUrl: allows ordinary public https URLs", () => {
  assert(isPublicUrl("https://example.com"));
  assert(isPublicUrl("https://sub.example.com/page?q=1"));
  assert(isPublicUrl("http://93.184.216.34"));
});

Deno.test("isPublicUrl: rejects localhost and private hosts", () => {
  assert(!isPublicUrl("http://localhost"));
  assert(!isPublicUrl("http://localhost:3000"));
  assert(!isPublicUrl("https://127.0.0.1"));
  assert(!isPublicUrl("http://10.0.0.1"));
  assert(!isPublicUrl("http://192.168.1.1"));
  assert(!isPublicUrl("http://172.16.0.1"));
  assert(!isPublicUrl("http://169.254.169.254/latest/meta-data/"));
  assert(!isPublicUrl("http://[::1]"));
  assert(!isPublicUrl("http://foo.local"));
  assert(!isPublicUrl("http://foo.internal"));
});

Deno.test("isPublicUrl: rejects non-http schemes and credentials", () => {
  assert(!isPublicUrl("ftp://example.com"));
  assert(!isPublicUrl("file:///etc/passwd"));
  assert(!isPublicUrl("javascript:alert(1)"));
  assert(!isPublicUrl("https://user:pass@example.com"));
  assert(!isPublicUrl("not a url"));
});

// ─── auditHtml ───────────────────────────────────────────────────

const GOOD_HTML = `<!doctype html>
<html>
<head>
  <title>A Complete Page Title That Is Fine</title>
  <meta name="description" content="A solid meta description that is long enough to be useful for search engine results pages." />
  <meta property="og:title" content="Open Graph Title" />
  <meta property="og:description" content="Open graph description" />
  <meta property="og:image" content="https://example.com/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="canonical" href="https://example.com/" />
</head>
<body>
  <h1>Main Heading</h1>
  <h2>Section one</h2>
  <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.</p>
</body>
</html>`;

Deno.test("auditHtml: no findings for a well-formed HTTPS page", () => {
  const $ = cheerio.load(GOOD_HTML);
  const findings = auditHtml($, "https://example.com", 200);
  const titles = findings.map((f) => f.title);
  assert(!titles.some((t) => t.includes("HTTPS")), `unexpected HTTPS finding: ${titles}`);
  assert(!titles.some((t) => t.includes("Missing page title")));
  assert(!titles.some((t) => t.includes("Missing meta description")));
  assert(!titles.some((t) => t.includes("No H1")));
});

Deno.test("auditHtml: flags HTTP as a critical security issue", () => {
  const $ = cheerio.load(GOOD_HTML);
  const findings = auditHtml($, "http://example.com", 200);
  const https = findings.find((f) => f.title.includes("HTTPS"));
  assert(https, "expected an HTTPS finding");
  assertEquals(https.severity, "critical");
});

Deno.test("auditHtml: flags missing title, meta description and H1", () => {
  const $ = cheerio.load("<html><body><p>Some short body text.</p></body></html>");
  const findings = auditHtml($, "https://example.com", 200);
  const titles = findings.map((f) => f.title);
  assert(titles.includes("Missing page title"));
  assert(titles.includes("Missing meta description"));
  assert(titles.includes("No H1 heading found"));
});

Deno.test("auditHtml: flags multiple H1 headings", () => {
  const $ = cheerio.load(
    `<html><head><title>Good Enough Title</title></head><body><h1>One</h1><h1>Two</h1><p>Some body text here that is reasonably long to avoid the thin-content check from firing unexpectedly across multiple words of filler content.</p></body></html>`,
  );
  const findings = auditHtml($, "https://example.com", 200);
  assert(findings.some((f) => f.title.includes("Multiple H1")));
});

Deno.test("auditHtml: flags error status codes as high severity", () => {
  const $ = cheerio.load(GOOD_HTML);
  const findings = auditHtml($, "https://example.com", 404);
  const status = findings.find((f) => f.title.includes("error status"));
  assert(status, "expected an error-status finding");
  assertEquals(status.severity, "high");
});

Deno.test("auditHtml: flags thin content", () => {
  const $ = cheerio.load(
    `<html><head><title>Short Title</title><meta name="description" content="desc" /></head><body><p>Hi</p></body></html>`,
  );
  const findings = auditHtml($, "https://example.com", 200);
  assert(findings.some((f) => f.title.includes("Very low word count")));
});

// ─── extractMetadata ─────────────────────────────────────────────

Deno.test("extractMetadata: reads meta tags and headings", () => {
  const $ = cheerio.load(GOOD_HTML);
  const meta = extractMetadata($, true, false);
  assertEquals(meta.title, "A Complete Page Title That Is Fine");
  assertEquals(meta.headings.h1, ["Main Heading"]);
  assertEquals(meta.has_robots_txt, true);
  assertEquals(meta.has_sitemap, false);
  assertEquals(meta.og_title, "Open Graph Title");
});

// ─── computeScores ───────────────────────────────────────────────

Deno.test("computeScores: penalises findings per category and clamps", () => {
  const findings = [
    { category: "security", severity: "critical", title: "a", explanation: "", fix_summary: "", source_tool: "test" },
    { category: "seo", severity: "high", title: "b", explanation: "", fix_summary: "", source_tool: "test" },
  ] as const;

  const scores = computeScores(findings as never);
  assertEquals(scores.security, 45); // 70 - 25
  assertEquals(scores.seo, 35); // 50 - 15
  assertEquals(scores.launchReadiness, 65);
  assertEquals(scores.growth, 50);
});

Deno.test("computeScores: never goes below 0 or above 100", () => {
  const criticals = Array.from({ length: 20 }, (_, i) => ({
    category: "security", severity: "critical", title: `f${i}`, explanation: "", fix_summary: "", source_tool: "test",
  }));
  const scores = computeScores(criticals as never);
  assertEquals(scores.security, 0);
});

// ─── generateSummary ─────────────────────────────────────────────

Deno.test("generateSummary: reports counts and severity", () => {
  const findings = [
    { category: "security", severity: "critical", title: "a", explanation: "", fix_summary: "", source_tool: "test" },
    { category: "security", severity: "high", title: "b", explanation: "", fix_summary: "", source_tool: "test" },
  ] as const;
  const summary = generateSummary(findings as never);
  assert(summary.includes("2 issues"));
  assert(summary.includes("1 critical blocker"));
  assert(summary.includes("1 high-severity finding"));
});

Deno.test("generateSummary: clean summary when nothing critical/high", () => {
  const summary = generateSummary([]);
  assert(summary.includes("0 issues"));
  assert(summary.includes("No critical or high-severity issues were detected"));
});
