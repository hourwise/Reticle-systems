import { describe, it, expect } from 'vitest';
import { generateFindings, computeScores, scoreColor, severityBadge } from '@/lib/scoring';
import type { StoredProject } from '@/lib/storage';

function makeProject(overrides: Partial<StoredProject> = {}): StoredProject {
  return {
    id: 'p1',
    userId: 'u1',
    name: 'Test project',
    websiteUrl: '',
    builderUsed: null,
    backendUsed: null,
    status: 'idea',
    auditType: 'full',
    hasAuth: null,
    storesUserData: null,
    acceptsPayments: null,
    targetAudience: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('generateFindings', () => {
  it('flags unauthenticated user-data storage as critical', () => {
    const findings = generateFindings(makeProject({ hasAuth: 'no', storesUserData: 'yes' }));
    const critical = findings.find(
      (f) => f.severity === 'critical' && f.title.includes('without authentication')
    );
    expect(critical).toBeTruthy();
    expect(critical?.category).toBe('security');
  });

  it('flags missing target audience as a growth finding', () => {
    const findings = generateFindings(makeProject({}));
    expect(
      findings.some((f) => f.category === 'growth' && f.title === 'Target audience not defined')
    ).toBe(true);
  });

  it('does not flag target audience when provided', () => {
    const findings = generateFindings(makeProject({ targetAudience: 'Indie hackers' }));
    expect(findings.some((f) => f.title === 'Target audience not defined')).toBe(false);
    expect(findings.some((f) => f.title.includes('Target audience: Indie hackers'))).toBe(true);
  });

  it('recommends a live SEO audit when a URL exists', () => {
    const findings = generateFindings(makeProject({ websiteUrl: 'https://example.com' }));
    expect(findings.some((f) => f.title === 'Live SEO audit pending')).toBe(true);
  });

  it('flags a launched project with no URL', () => {
    const findings = generateFindings(makeProject({ status: 'launched' }));
    expect(findings.some((f) => f.title === 'Launched project has no verified URL')).toBe(true);
  });
});

describe('computeScores', () => {
  it('returns baseline scores with no findings', () => {
    const scores = computeScores(
      makeProject({ websiteUrl: 'https://x.com', targetAudience: 'Indie hackers' }),
      []
    );
    expect(scores.security).toBe(70);
    expect(scores.launchReadiness).toBe(65);
    expect(scores.seo).toBe(40);
    expect(scores.growth).toBe(50);
  });

  it('penalises findings by category', () => {
    const findings = [
      {
        category: 'security' as const,
        severity: 'critical' as const,
        title: 'a',
        detail: '',
        fix: '',
      },
      { category: 'seo' as const, severity: 'high' as const, title: 'b', detail: '', fix: '' },
    ];
    const scores = computeScores(makeProject({ websiteUrl: 'https://x.com' }), findings);
    expect(scores.security).toBe(45);
    expect(scores.seo).toBe(25);
  });

  it('clamps scores to 0-100', () => {
    const findings = Array.from({ length: 20 }, () => ({
      category: 'security' as const,
      severity: 'critical' as const,
      title: 'f',
      detail: '',
      fix: '',
    }));
    const scores = computeScores(makeProject({ websiteUrl: 'https://x.com' }), findings);
    expect(scores.security).toBe(0);
    expect(scores.security).toBeGreaterThanOrEqual(0);
    expect(scores.seo).toBeLessThanOrEqual(100);
  });
});

describe('scoreColor', () => {
  it('returns green for >= 70', () => {
    expect(scoreColor(70)).toContain('green');
  });
  it('returns yellow for 40-69', () => {
    expect(scoreColor(40)).toContain('yellow');
  });
  it('returns red for < 40', () => {
    expect(scoreColor(39)).toContain('red');
  });
});

describe('severityBadge', () => {
  it('maps known severities and falls back to info', () => {
    expect(severityBadge('critical')).toContain('red');
    expect(severityBadge('info')).toContain('muted');
    expect(severityBadge('unknown')).toContain('muted');
  });
});
