import { describe, it, expect } from 'vitest';
import { generateRepairPrompt } from '@/lib/repairPrompts';
import type { Finding } from '@/types/report';

const finding: Finding = {
  category: 'security',
  severity: 'high',
  title: 'Missing auth',
  detail: 'User data stored without authentication.',
  fix: 'Add Supabase Auth and require login.',
};

describe('generateRepairPrompt', () => {
  it('includes the project name, fix, and issue detail', () => {
    const prompt = generateRepairPrompt(finding, 'My App');
    expect(prompt).toContain('My App');
    expect(prompt).toContain('Add Supabase Auth and require login.');
    expect(prompt).toContain('User data stored without authentication.');
  });

  it('instructs the builder not to rebuild or weaken security', () => {
    const prompt = generateRepairPrompt(finding, 'My App');
    expect(prompt).toContain('Do not rebuild the app from scratch');
    expect(prompt).toContain('Do not disable authentication or weaken security rules');
    expect(prompt).toContain('Do not place secret keys in frontend code');
  });
});
