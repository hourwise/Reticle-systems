import { describe, it, expect } from 'vitest';
import { normalizeUrl } from '@/lib/url';

describe('normalizeUrl', () => {
  it('adds https:// when no scheme is present', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(normalizeUrl('  example.com/path  ')).toBe('https://example.com/path');
  });

  it('preserves an explicit http(s) scheme', () => {
    expect(normalizeUrl('http://example.com')).toBe('http://example.com');
    expect(normalizeUrl('https://example.com/page')).toBe('https://example.com/page');
  });

  it('strips malformed schemes and leading slashes', () => {
    expect(normalizeUrl('https:/example.com')).toBe('https://example.com');
    expect(normalizeUrl('https:\\example.com')).toBe('https://example.com');
    expect(normalizeUrl('///example.com')).toBe('https://example.com');
  });

  it('is deterministic for bare hostnames', () => {
    expect(normalizeUrl('example.com').startsWith('https://')).toBe(true);
  });
});
