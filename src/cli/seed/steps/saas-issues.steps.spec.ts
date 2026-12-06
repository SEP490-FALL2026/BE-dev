import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { demoSteps } from '../seed-steps';
import { issueCommands } from './saas-issues.steps';

describe('SaaS issue scenarios', () => {
  const transition = (to: string) => ({ kind: 'TRANSITION', to });

  it('reports ten SaaS issues on held seats with the expected states', () => {
    expect(fixture.saasIssues.map(({ key, reporter, plan, end }) => [key, reporter, plan, end])).toEqual([
      ['S01', 'NV-ENG1', 'claude-team-standard', 'NEW'],
      ['S02', 'NV-DES1', 'figma-professional', 'NEW'],
      ['S03', 'NV-ENG2', 'jira-standard', 'IN_PROGRESS'],
      ['S04', 'NV-FINH', 'figma-professional', 'WAITING_PROVIDER'],
      ['S05', 'NV-ENG3', 'm365-business-standard', 'RESOLVED'],
      ['S06', 'NV-DES2', 'm365-business-standard', 'IN_PROGRESS'],
      ['S07', 'NV-ENG2', 'claude-team-standard', 'RESOLVED'],
      ['S08', 'NV-ENG1', 'claude-team-standard', 'DUPLICATE'],
      ['S09', 'NV-DES1', 'figma-professional', 'DUPLICATE'],
      ['S10', 'NV-ENGH', 'github-team', 'WAITING_PROVIDER'],
    ]);
  });

  it.each([
    ['S08', 'S01'],
    ['S09', 'S02'],
  ])('marks %s as a duplicate of the earlier issue %s for the same reporter and plan', (key, originalKey) => {
    const duplicate = fixture.saasIssues.find((issue) => issue.key === key)!;
    const originalIndex = fixture.saasIssues.findIndex((issue) => issue.key === duplicate.duplicateOf);
    expect(originalIndex).toBeGreaterThanOrEqual(0);
    expect(originalIndex).toBeLessThan(fixture.saasIssues.indexOf(duplicate));
    expect(fixture.saasIssues[originalIndex]).toMatchObject({
      key: originalKey,
      reporter: duplicate.reporter,
      plan: duplicate.plan,
      end: 'NEW',
    });
  });

  it('starts handling before waiting for the provider, and resumes after partial progress', () => {
    expect(issueCommands({ state: 'NEW', reopenCount: 0, replied: false }, { end: 'WAITING_PROVIDER' })).toEqual([
      transition('IN_PROGRESS'),
      transition('WAITING_PROVIDER'),
    ]);
    expect(
      issueCommands({ state: 'IN_PROGRESS', reopenCount: 0, replied: false }, { end: 'WAITING_PROVIDER' }),
    ).toEqual([transition('WAITING_PROVIDER')]);
  });

  it('resolves before the reporter reopens once, then leaves the reopened issue in progress', () => {
    const spec = { end: 'REOPENED' } as const;
    expect(issueCommands({ state: 'NEW', reopenCount: 0, replied: false }, spec)).toEqual([
      transition('IN_PROGRESS'),
      transition('RESOLVED'),
      { kind: 'REOPEN' },
    ]);
    expect(issueCommands({ state: 'IN_PROGRESS', reopenCount: 1, replied: false }, spec)).toEqual([]);
    expect(issueCommands({ state: 'IN_PROGRESS', reopenCount: 2, replied: false }, spec)).toBeNull();
  });

  it('accepts a resolved issue closed by the sweep and rejects an unrelated state', () => {
    expect(issueCommands({ state: 'CLOSED', reopenCount: 0, replied: false }, { end: 'RESOLVED' })).toEqual([]);
    expect(issueCommands({ state: 'DUPLICATE', reopenCount: 0, replied: false }, { end: 'RESOLVED' })).toBeNull();
    expect(
      issueCommands({ state: 'RESOLVED', reopenCount: 0, replied: false }, { end: 'WAITING_PROVIDER' }),
    ).toBeNull();
  });

  it('replies once after IT starts handling and marks the second report as a duplicate', () => {
    const spec = { end: 'IN_PROGRESS', reporterReply: 'Đã thử lại.' } as const;
    expect(issueCommands({ state: 'NEW', reopenCount: 0, replied: false }, spec)).toEqual([
      transition('IN_PROGRESS'),
      { kind: 'REPLY' },
    ]);
    expect(issueCommands({ state: 'IN_PROGRESS', reopenCount: 0, replied: true }, spec)).toEqual([]);
    expect(issueCommands({ state: 'NEW', reopenCount: 0, replied: false }, { end: 'DUPLICATE' })).toEqual([
      { kind: 'DUPLICATE' },
    ]);
  });

  it('orders the reports after their seats and first request', () => {
    const keys = demoSteps(fixture).map(({ key }) => key);
    expect(keys.indexOf('saas.issues')).toBeGreaterThan(keys.indexOf('requests.R01'));
    expect(keys.indexOf('saas.issues')).toBeGreaterThan(keys.indexOf('catalog.baseline-close'));
    expect(keys).not.toContain('saas.issue');
  });
});
