// ─────────────────────────────────────────────────────────────────────
// Deterministic secret detection for web content.
//
// Pure, dependency-free functions so they can be unit-tested with
// `deno test` (see secrets_test.ts) and reused by the scan-secrets edge
// function and future repo scanners.
//
// Rules are conservative: they match real credential formats and skip
// obvious placeholder text (`your-...`, `example`, `REDACTED`, `xxx`).
// ─────────────────────────────────────────────────────────────────────

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface AuditFinding {
  category: string;
  severity: Severity;
  title: string;
  explanation: string;
  fix_summary: string;
  source_tool: string;
  redacted_snippet?: string;
}

export interface SecretRule {
  id: string;
  name: string;
  category: string;
  severity: Severity;
  pattern: RegExp;
  explanation: string;
  fix: string;
}

const PLACEHOLDER_RE =
  /your[-_ ]|example|redacted|sample|test-key|placeholder|xxxx+|change-me|lorem/i;

/** True when a candidate looks like documentation placeholder text. */
export function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_RE.test(value);
}

/** Masks a secret, keeping only a small prefix/suffix for context. */
export function redact(value: string): string {
  if (value.length <= 12) return "***";
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

/** Decodes the payload of a JWT (base64url) without verifying it. */
export function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** True when a JWT claims the `service_role` role (Supabase admin key). */
export function jwtIsServiceRole(jwt: string): boolean {
  const payload = decodeJwtPayload(jwt);
  if (!payload) return false;
  const role = payload.role;
  return typeof role === "string" && role === "service_role";
}

export const SECRET_RULES: SecretRule[] = [
  {
    id: "aws-access-key",
    name: "AWS Access Key",
    category: "secrets",
    severity: "critical",
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
    explanation:
      "An AWS access key ID was found in publicly served content. If the associated secret key is exposed, an attacker can access the AWS account.",
    fix: "Rotate the key immediately, revoke it from the codebase, and move all credentials to server-side environment variables or a secret manager.",
  },
  {
    id: "github-pat",
    name: "GitHub Personal Access Token",
    category: "secrets",
    severity: "critical",
    pattern: /\bghp_[0-9A-Za-z]{36}\b/,
    explanation:
      "A GitHub personal access token was found. It grants repository and account access and must be treated as compromised.",
    fix: "Revoke the token in GitHub settings immediately and regenerate. Move it to a secret manager used only by backend processes.",
  },
  {
    id: "github-fine-grained-pat",
    name: "GitHub Fine-grained PAT",
    category: "secrets",
    severity: "critical",
    pattern: /\bgithub_pat_[0-9A-Za-z_]{82}\b/,
    explanation: "A GitHub fine-grained personal access token was found in public content.",
    fix: "Revoke the token immediately and use short-lived, scoped tokens from a secret manager.",
  },
  {
    id: "stripe-live-key",
    name: "Stripe Live Secret Key",
    category: "secrets",
    severity: "critical",
    pattern: /\bsk_live_[0-9A-Za-z]{24,}\b/,
    explanation:
      "A Stripe live secret key was found. Anyone with this key can read charges, refunds, and customer data.",
    fix: "Rotate the key in the Stripe dashboard immediately. Store it only in backend environment variables.",
  },
  {
    id: "stripe-test-key",
    name: "Stripe Test Secret Key",
    category: "secrets",
    severity: "high",
    pattern: /\bsk_test_[0-9A-Za-z]{24,}\b/,
    explanation:
      "A Stripe test secret key was found. Test keys are lower risk but should never be exposed in client code.",
    fix: "Move the key to backend-only environment variables and restrict its scope.",
  },
  {
    id: "stripe-restricted-key",
    name: "Stripe Restricted Key",
    category: "secrets",
    severity: "high",
    pattern: /\brk_(live|test)_[0-9A-Za-z]{24,}\b/,
    explanation: "A Stripe restricted API key was found in public content.",
    fix: "Rotate the key and ensure restricted keys are only used server-side.",
  },
  {
    id: "openai-key",
    name: "OpenAI API Key",
    category: "secrets",
    severity: "critical",
    pattern: /\bsk-proj-[0-9A-Za-z_-]{20,}\b/,
    explanation: "An OpenAI API key was found. Exposed keys can be used to spend on the owner's account.",
    fix: "Revoke the key in the OpenAI dashboard and move it to a backend secret store.",
  },
  {
    id: "openai-legacy-key",
    name: "OpenAI Legacy API Key",
    category: "secrets",
    severity: "critical",
    pattern: /\bsk-[0-9A-Za-z]{40,}\b/,
    explanation: "An OpenAI legacy API key was found in public content.",
    fix: "Revoke the key immediately and rotate it. Keep API keys out of client bundles.",
  },
  {
    id: "google-api-key",
    name: "Google API Key",
    category: "secrets",
    severity: "high",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/,
    explanation: "A Google API key was found. Depending on its restrictions it may be usable for paid Google services.",
    fix: "Restrict the key to the required APIs and referrers, or rotate it if it has no restrictions.",
  },
  {
    id: "private-key",
    name: "Private Key Block",
    category: "secrets",
    severity: "critical",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----\s+[A-Za-z0-9+/=]{20,}/,
    explanation: "A private key block was found in public content. Anyone with it can impersonate the owner.",
    fix: "Rotate the key pair immediately and remove the key from all public locations.",
  },
  {
    id: "service-role-jwt",
    name: "Supabase Service Role Key (JWT)",
    category: "secrets",
    severity: "critical",
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
    explanation:
      "A JWT was found. If its role claim is `service_role` it is a Supabase admin key that bypasses all Row-Level Security.",
    fix: "Rotate the key in the Supabase dashboard. Service-role keys must only ever live in backend functions.",
  },
  {
    id: "generic-api-key",
    name: "Generic API Key Assignment",
    category: "secrets",
    severity: "medium",
    pattern: /(?:api[_-]?key|api[_-]?secret|token)\s*[:=]\s*["'][A-Za-z0-9_\-./+]{16,}["']/i,
    explanation:
      "A client-side assignment of a key/token was found. Many AI-generated apps hardcode credentials directly into JavaScript.",
    fix: "Remove hardcoded keys from client code and serve them from backend environment variables instead.",
  },
];

/**
 * Scans free text for credential patterns. Skips matches whose value
 * looks like placeholder documentation text. Returns findings with
 * redacted snippets.
 */
export function scanTextForSecrets(text: string, sourceLabel: string): AuditFinding[] {
  const findings: AuditFinding[] = [];

  for (const rule of SECRET_RULES) {
    let match: RegExpExecArray | null;
    const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes("g") ? rule.pattern.flags : rule.pattern.flags + "g");
    while ((match = re.exec(text)) !== null) {
      const value = match[0];
      if (isPlaceholder(value)) continue;

      // Service-role JWTs need claim verification.
      if (rule.id === "service-role-jwt" && !jwtIsServiceRole(value)) continue;

      findings.push({
        category: rule.category,
        severity: rule.severity,
        title: `${rule.name} exposed in ${sourceLabel}`,
        explanation: rule.explanation,
        fix_summary: rule.fix,
        source_tool: "secret-scanner",
        redacted_snippet: redact(value),
      });

      // Avoid re-matching the same region for this rule.
      if (match.index + value.length > re.lastIndex) {
        re.lastIndex = match.index + value.length;
      }
    }
  }

  return findings;
}

/**
 * Scans an HTML document (including inline scripts) for secrets and
 * common configuration exposures.
 */
export function scanHtmlForSecrets(html: string, url: string): AuditFinding[] {
  const findings = scanTextForSecrets(html, "page content");

  // Embedded Firebase web config is public-by-design but worth flagging
  // so the owner can confirm it is the restricted web config.
  if (/firebaseConfig\s*[:=]\s*\{/.test(html) || /authDomain\s*:\s*["'][^"']+["']/.test(html)) {
    findings.push({
      category: "secrets",
      severity: "info",
      title: "Embedded Firebase configuration found",
      explanation:
        "The page embeds a Firebase web configuration object. The web API key is public by design, but confirm no server-side credentials or service-account material is bundled.",
      fix_summary:
        "Verify the embedded config only contains the web-safe values (apiKey, authDomain, projectId, appId). Never bundle service-account credentials.",
      source_tool: "secret-scanner",
    });
  }

  // Supabase exposure: the project URL is public, but a bundled service-role
  // key is not. Flag pages referencing a Supabase project so the owner
  // double-checks which keys are used client-side.
  if (/supabase\.co/.test(html)) {
    findings.push({
      category: "secrets",
      severity: "info",
      title: "Supabase project referenced in page content",
      explanation:
        "This page references a Supabase project URL. Confirm only the anon key is used client-side and that the service-role key is never shipped in the bundle.",
      fix_summary:
        "Use only the anon (publishable) key in frontend code. Keep the service-role key in edge functions or a backend server.",
      source_tool: "secret-scanner",
    });
  }

  // Deduplicate by (severity,title,source_tool) keeping the strongest.
  const seen = new Set<string>();
  return findings.filter((f) => {
    const key = `${f.severity}|${f.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Content that looks like a leaked .env file (KEY=value pairs). */
export function looksLikeEnvFile(content: string): boolean {
  const lines = content.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  if (lines.length === 0) return false;
  const pairs = lines.filter((l) => /^[A-Z0-9_]{2,}=.+/.test(l));
  return pairs.length >= 2 && pairs.length / lines.length >= 0.5;
}
