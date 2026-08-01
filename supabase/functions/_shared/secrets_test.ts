// Deno unit tests for deterministic secret detection.
// Run with: deno test --allow-net supabase/functions/_shared/secrets_test.ts
import { assertEquals, assert } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  isPlaceholder,
  redact,
  decodeJwtPayload,
  jwtIsServiceRole,
  scanTextForSecrets,
  scanHtmlForSecrets,
  looksLikeEnvFile,
} from "./secrets.ts";

// ─── isPlaceholder ───────────────────────────────────────────────

Deno.test("isPlaceholder: detects documentation placeholders", () => {
  assert(isPlaceholder("sk-your-openai-key-here"));
  assert(isPlaceholder("your-api-key"));
  assert(isPlaceholder("REDACTED"));
  assert(isPlaceholder("xxxx"));
});

Deno.test("isPlaceholder: real-looking keys are not placeholders", () => {
  assert(!isPlaceholder("sk-proj-" + "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh"));
  assert(!isPlaceholder("AKIAIOSFODNN7ABCDEFGH"));
});

// ─── redact ──────────────────────────────────────────────────────

Deno.test("redact: masks the middle of a value", () => {
  const r = redact("sk-proj-" + "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert(r.includes("…"));
  assert(r.length < 20);
});

// ─── JWT helpers ─────────────────────────────────────────────────

Deno.test("decodeJwtPayload: decodes a base64url payload", () => {
  // {"role":"service_role"}
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature";
  const payload = decodeJwtPayload(jwt);
  assertEquals(payload?.role, "service_role");
  assert(jwtIsServiceRole(jwt));
});

Deno.test("jwtIsServiceRole: false for anon JWTs", () => {
  // {"role":"anon"}
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.signature";
  assert(!jwtIsServiceRole(jwt));
});

// ─── scanTextForSecrets ──────────────────────────────────────────

Deno.test("scanTextForSecrets: detects real credentials", () => {
  const text = `const key = "${openAiFixture()}";`;
  const findings = scanTextForSecrets(text, "page content");
  assert(findings.some((f) => f.severity === "critical" && f.title.includes("OpenAI API Key")));
});

// Fake key fixtures are assembled at runtime so the source file never
// contains a literal credential-shaped string (keeps check:secrets green).
function openAiFixture(): string {
  return "sk-proj-" + "AbCdEfGhIjKlMnOpQrStUvWxYz123456";
}

Deno.test("scanTextForSecrets: ignores placeholder examples", () => {
  const text = `const key = "sk-your-openai-key-here";`;
  const findings = scanTextForSecrets(text, "page content");
  assertEquals(findings.length, 0);
});

Deno.test("scanTextForSecrets: detects a service-role JWT but not an anon JWT", () => {
  const svc = `supabaseKey: "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.aGVsbG93b3JsZHRoaXNpc2FzaWduYXR1cmU"`;
  const svcFindings = scanTextForSecrets(svc, "page content");
  assert(
    svcFindings.some((f) => f.title.includes("Service Role Key")),
    "expected service-role JWT finding",
  );

  const anon = `supabaseKey: "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.aGVsbG93b3JsZHRoaXNpc2FzaWduYXR1cmU"`;
  const anonFindings = scanTextForSecrets(anon, "page content");
  assert(
    !anonFindings.some((f) => f.title.includes("Service Role Key")),
    "anon JWT should not be flagged as service role",
  );
});

Deno.test("scanTextForSecrets: redacts snippets", () => {
  const text = `AKIAIOSFODNN7EXAMPLE1234567890`;
  const findings = scanTextForSecrets(text, "page content");
  const aws = findings.find((f) => f.title.includes("AWS Access Key"));
  if (aws) {
    assert(aws.redacted_snippet?.includes("…"));
  }
});

Deno.test("scanTextForSecrets: flags generic api key assignments", () => {
  const text = `window.config = { apiKey: "aBcDeFgHiJkLmNoPqRsTuVwXyZ012345" };`;
  const findings = scanTextForSecrets(text, "page content");
  assert(findings.some((f) => f.title.includes("Generic API Key Assignment")));
});

// ─── scanHtmlForSecrets ──────────────────────────────────────────

Deno.test("scanHtmlForSecrets: flags embedded firebase config", () => {
  const html = `<script>const firebaseConfig = { apiKey: "${googleApiFixture()}", authDomain: "app.firebaseapp.com" };</script>`;
  const findings = scanHtmlForSecrets(html, "https://example.com");
  assert(findings.some((f) => f.title.includes("Firebase configuration")));
});

function googleApiFixture(): string {
  return "AIzaSy" + "A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q";
}

Deno.test("scanHtmlForSecrets: flags supabase project references", () => {
  const html = `<script>const url = "https://xyz.supabase.co"</script>`;
  const findings = scanHtmlForSecrets(html, "https://example.com");
  assert(findings.some((f) => f.title.includes("Supabase project referenced")));
});

// ─── looksLikeEnvFile ────────────────────────────────────────────

Deno.test("looksLikeEnvFile: detects KEY=value files", () => {
  const content = `DATABASE_URL=postgres://user:pass@host/db\nSECRET_TOKEN=abc123\nNODE_ENV=production\n`;
  assert(looksLikeEnvFile(content));
});

Deno.test("looksLikeEnvFile: rejects normal web content", () => {
  assert(!looksLikeEnvFile("<html><body>Hello world</body></html>"));
});
