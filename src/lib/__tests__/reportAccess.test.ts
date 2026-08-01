import { describe, it, expect } from 'vitest';
import {
  getReportAccess,
  redactFindingsForFree,
  canViewRepairPrompts,
  FREE_LIMIT_PER_CATEGORY,
  FREE_FINDING_DETAIL,
} from '@/lib/reportAccess';
import type { Finding } from '@/types/report';

function finding(category: Finding['category'], severity: Finding['severity'], i: number): Finding {
  return { category, severity, title: `Finding ${i}`, detail: 'secret detail', fix: 'secret fix' };
}

describe('redactFindingsForFree', () => {
  it('removes detailed explanations and fixes', () => {
    const findings = [finding('security', 'high', 1)];
    const redacted = redactFindingsForFree(findings);
    expect(redacted[0].detail).toBe(FREE_FINDING_DETAIL);
    expect(redacted[0].fix).not.toContain('secret fix');
    expect(redacted[0].title).toBe('Finding 1');
    expect(redacted[0].severity).toBe('high');
  });

  it('caps findings per category', () => {
    const findings = Array.from({ length: 10 }, (_, i) => finding('seo', 'medium', i));
    const redacted = redactFindingsForFree(findings);
    expect(redacted.length).toBe(FREE_LIMIT_PER_CATEGORY);
  });

  it('keeps all categories represented', () => {
    const findings = [
      ...Array.from({ length: 5 }, (_, i) => finding('security', 'high', i)),
      ...Array.from({ length: 5 }, (_, i) => finding('growth', 'low', i)),
    ];
    const redacted = redactFindingsForFree(findings);
    const cats = new Set(redacted.map((f) => f.category));
    expect(cats.has('security')).toBe(true);
    expect(cats.has('growth')).toBe(true);
    expect(redacted.length).toBe(FREE_LIMIT_PER_CATEGORY * 2);
  });
});

describe('getReportAccess', () => {
  it('returns an access object with a level and restricted flag', () => {
    const access = getReportAccess();
    expect(['free', 'paid']).toContain(access.level);
    expect(typeof access.restricted).toBe('boolean');
  });
});

describe('canViewRepairPrompts', () => {
  it('blocks repair prompts when restricted', () => {
    expect(canViewRepairPrompts({ level: 'free', restricted: true })).toBe(false);
  });
  it('allows repair prompts when unrestricted', () => {
    expect(canViewRepairPrompts({ level: 'paid', restricted: false })).toBe(true);
  });
});
