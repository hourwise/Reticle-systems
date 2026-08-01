#!/usr/bin/env node
/**
 * Deterministic secret scanner for the repository.
 *
 * Scans files for common API-key and private-key patterns and exits
 * non-zero if any are found. Used in CI (`.github/workflows/ci.yml`)
 * and locally via `npm run check:secrets`.
 *
 * Placeholder values (e.g. `sk-your-key`, `your-supabase-anon-key`)
 * and documentation examples are tolerated by design; real-looking
 * credentials are not.
 */
import { readdirSync, statSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

const SKIP_DIRS = new Set([
  '.git',
  '.idea',
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.vercel',
  '.firebase',
  '.temp',
  'lib',
])

const SKIP_PATHS = [
  'package-lock.json',
  'firebase/functions/package-lock.json',
  'deno.lock',
]

// [name, regex] — the regex must match a REAL credential, not a placeholder.
const RULES = [
  ['AWS Access Key', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub PAT', /\bghp_[0-9A-Za-z]{36}\b/],
  ['GitHub Fine-grained PAT', /\bgithub_pat_[0-9A-Za-z_]{82}\b/],
  ['Slack token', /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/],
  ['Stripe live key', /\bsk_live_[0-9A-Za-z]{24,}\b/],
  ['Stripe test key', /\bsk_test_[0-9A-Za-z]{24,}\b/],
  ['Stripe restricted', /\brk_(live|test)_[0-9A-Za-z]{24,}\b/],
  ['OpenAI key', /\bsk-proj-[0-9A-Za-z_-]{20,}\b/],
  ['OpenAI legacy key', /\bsk-[0-9A-Za-z]{40,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  // Real service-account JSON files (excludes gitignore glob patterns like
  // `service-account*.json`)
  ['Firebase service account', /service-account(?!\*)[^\s'"]*\.json/],
  // Private key header followed by actual base64 content (docs often show a
  // redacted header like `-----BEGIN PRIVATE KEY-----...REDACTED`)
  ['Private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----\s+[A-Za-z0-9+/=]{20,}/],
  ['Twilio API key', /\bSK[0-9a-fA-F]{32}\b/],
  ['SendGrid key', /\bSG\.[0-9A-Za-z_-]{22}\.[0-9A-Za-z_-]{43}\b/],
]

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) {
      walk(full, out)
    } else {
      out.push(full)
    }
  }
  return out
}

function main() {
  const files = walk(root).filter(
    (f) => !SKIP_PATHS.some((p) => relative(root, f).replace(/\\/g, '/') === p),
  )

  let failures = 0
  const textFiles = files.filter((f) => {
    const name = f.toLowerCase()
    // Only scan text-like files
    return !/[.]((png|jpe?g|gif|webp|ico|woff2?|ttf|eot|zip|gz|map|pdf))$/.test(name)
  })

  for (const file of textFiles) {
    let content
    try {
      content = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const [name, re] of RULES) {
      const match = content.match(re)
      if (match) {
        const rel = relative(root, file).replace(/\\/g, '/')
        const snippet = match[0].slice(0, 12) + '…'
        console.error(`[SECRET] ${name} in ${rel}: ${snippet}`)
        failures++
      }
    }
  }

  if (failures > 0) {
    console.error(`\n✗ ${failures} potential secret(s) found. Remove them before committing.`)
    process.exit(1)
  }
  console.log('✓ No secrets detected.')
}

main()
