import { allowlistBody } from '../steps/devices.steps';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

describe('shared dataset v5: machines, reports of errors, returns and renewal (SEED-TABLE §3.11, §3.13, §3.15)', () => {
  it('has nine legacy machines and five new ones: six collectors, one waiting, one stop request, one retired', () => {
    expect(F.devices).toHaveLength(9);
    expect(F.newDevices).toHaveLength(5);
    expect(new Set([...F.devices.map((d) => d.assetCode), ...F.newDevices.map((d) => d.hostname)]).size).toBe(14);
    const device = (code: string) => F.devices.find((d) => d.assetCode === code)!;
    expect([device('SV-LT-001').holder, device('SV-LT-002').holder]).toEqual(['NV-ENG1', 'NV-ENG2']);
    for (const code of ['SV-LT-001', 'SV-LT-002'])
      expect(device(code)).toMatchObject({ signature: true, acknowledge: true });
    expect(device('SV-LT-003')).toMatchObject({ holder: 'NV-DES1', signature: true, acknowledge: false });
    expect(device('SV-LT-004')).toMatchObject({ holder: 'NV-DES3', stop: 'OPEN', acknowledge: true });
    expect(device('SV-LT-005').retire).toBe(true);
    expect(F.devices.filter((d) => d.stop)).toHaveLength(1);
  });

  it('runs the Office key after the Requests, so no earlier approval compares a person with it (D-18)', () => {
    expect(F.devices.some((d) => d.initialKeyOf !== undefined)).toBe(false);
    expect(F.devices.filter((d) => d.laterKeyOf === 'm365-office-stock').map((d) => d.assetCode)).toEqual([
      'SV-LT-001',
      'SV-LT-002',
    ]);
    expect(F.newDevices.filter((d) => d.keyOf).map((d) => d.hostname)).toEqual(['SV-NEW-0002', 'SV-NEW-0003']);
    expect(F.keys).toEqual([expect.objectContaining({ lot: 'm365-office-stock', count: 8 })]);
  });

  it('puts two machines in the stock, a broken one with DES2 and one with the person who leaves suddenly', () => {
    const byHost = (host: string) => F.newDevices.find((d) => d.hostname === host)!;
    expect(byHost('SV-NEW-0001').holder).toBeUndefined();
    expect(byHost('SV-NEW-0002').holder).toBeUndefined();
    expect(byHost('SV-NEW-0003')).toMatchObject({ holder: 'NV-DES2', condition: 'BROKEN' });
    expect(byHost('SV-NEW-0004').holder).toBe(F.abruptDeparture.employee);
  });

  it('collects all three tools on exactly the six declared collector machines', () => {
    const ids = emptyIds();
    ids.applications.set('chatgpt', 'chatgpt-id');
    ids.applications.set('claude', 'claude-id');
    ids.applications.set('antigravity', 'antigravity-id');
    const body = allowlistBody({ fixture: F, ids } as unknown as DemoRunContext);
    expect(body.aiTools).toEqual(
      expect.arrayContaining([
        { tool: 'CODEX', applicationId: 'chatgpt-id' },
        { tool: 'CLAUDE_CODE', applicationId: 'claude-id' },
        { tool: 'ANTIGRAVITY_CLI', applicationId: 'antigravity-id' },
      ]),
    );
    expect(body.aiTools).toHaveLength(3);
    expect(body.reason).toContain('[W8]');
    const collectors = F.devices.filter((candidate) => candidate.tools);
    expect(collectors.map((d) => [d.assetCode, d.holder, d.tools])).toEqual([
      ['SV-LT-001', 'NV-ENG1', ['CODEX', 'ANTIGRAVITY_CLI']],
      ['SV-LT-002', 'NV-ENG2', ['CODEX', 'CLAUDE_CODE']],
      ['SV-LT-006', 'NV-ITA1', ['CODEX', 'ANTIGRAVITY_CLI']],
      ['SV-LT-007', 'NV-ENGH', ['CODEX']],
      ['SV-LT-008', 'NV-DESH', ['ANTIGRAVITY_CLI']],
      ['SV-LT-009', 'NV-FIN1', ['ANTIGRAVITY_CLI', 'CODEX']],
    ]);
    for (const d of collectors) {
      expect(d).toMatchObject({
        signature: true,
        acknowledge: true,
        handedOverDaysAgo: 60,
        history: d.assetCode === 'SV-LT-008' ? 'STALE' : 'FULL',
      });
      expect(d.unlistedTools).toBeUndefined();
    }
  });

  it('reports nine SaaS issues, each on a seat the reporter holds', () => {
    expect(F.saasIssues.map((issue) => issue.end).sort()).toEqual([
      'DUPLICATE',
      'DUPLICATE',
      'IN_PROGRESS',
      'IN_PROGRESS',
      'NEW',
      'NEW',
      'RESOLVED',
      'RESOLVED',
      'WAITING_PROVIDER',
    ]);
    const completed = new Set(
      F.requests.filter((r) => r.target === 'COMPLETED').map((r) => `${r.requester}:${r.plan}`),
    );
    const baseline = new Set(
      F.seats.map((seat) => `${seat.holder}:${F.subscriptions.find((s) => s.key === seat.subscription)!.plan}`),
    );
    for (const issue of F.saasIssues) {
      expect(completed.has(`${issue.reporter}:${issue.plan}`) || baseline.has(`${issue.reporter}:${issue.plan}`)).toBe(
        true,
      );
    }
  });

  it('returns three seats: ENG1 Slack and ENG2 Jira wait for IT, FIN2 Slack is taken away', () => {
    expect(F.returns.map((r) => [r.holder, r.subscription, r.complete])).toEqual([
      ['NV-ENG1', 'slack', false],
      ['NV-ENG2', 'jira', false],
      ['NV-FIN2', 'slack', true],
    ]);
  });

  it('records the outcome of the renewal of Zoom (renew as it is: Jira would have to revoke its excess first, D-28), whose payment day is close enough for its point of adjustment to have come', () => {
    expect(F.renewals.map((r) => [r.subscription, r.outcome])).toEqual([['zoom', 'VENDOR_REFUSED']]);
    expect(F.subscriptions.find((s) => s.key === 'zoom')!.renewalInDays).toBeLessThanOrEqual(7);
  });
});
