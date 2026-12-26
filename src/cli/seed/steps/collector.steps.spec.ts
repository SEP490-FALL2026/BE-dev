import type { DemoRunContext } from '../demo-run.types';
import type { DemoDevice } from '../fixture/demo-fixture.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import {
  COLLECTOR_STEPS,
  collector,
  demoAccountCollector,
  installKey,
  machinesToCollect,
  usageBatchBody,
  statusSnapshotsBody,
} from './collector.steps';
import { historySnapshotsBody, historyUsageBody } from './collector-history.policy';

const legacy: DemoDevice = {
  assetCode: 'SV-LT-001',
  holder: 'NV-ENG1',
  deviceType: 'LAP',
  serialNumber: 'legacy-1',
  bundled: [],
  signature: true,
  acknowledge: true,
  tools: ['CODEX'],
};
const legacyFixture = {
  ...fixture,
  devices: [legacy, { ...legacy, assetCode: 'SV-LT-002', unlistedTools: ['CLAUDE_CODE'] as 'CLAUDE_CODE'[] }],
};
const ctx = { fixture: legacyFixture, today: '2026-11-18' } as unknown as DemoRunContext;
const now = new Date('2026-11-18T08:00:00Z');
const acceptFromAt = '2026-11-01T00:00:00.000Z';
/** v5 collects Codex only; the payloads of both tools are checked on a machine that names both. */
const both = { ...legacy, tools: ['CLAUDE_CODE', 'CODEX'] as ('CLAUDE_CODE' | 'CODEX')[] };
/** A machine whose Codex cannot be observed, as the payload of the collector knows it (the one of code SV-LT-003). */
const unobservableMachine = { ...legacy, assetCode: 'SV-LT-003', tools: ['CODEX'] as 'CODEX'[] };
describe('the simulated collector payloads', () => {
  it('reports only today with partial coverage and deterministic values per device and day', () => {
    const body = usageBatchBody(ctx, legacy, now, acceptFromAt);
    expect(body.acceptFromAt).toBe(acceptFromAt);
    expect(body.days.map(({ date }) => date)).toEqual(['2026-11-18']);
    expect(new Date(body.generatedAt).getTime()).toBeLessThanOrEqual(now.getTime());
    expect(body.days[0].tools.every(({ coverage }) => coverage === 'PARTIAL')).toBe(true);
    expect(usageBatchBody(ctx, legacy, new Date(now.getTime() + 3600000), acceptFromAt).days).toEqual(body.days);
    expect(usageBatchBody({ ...ctx, today: '2026-11-19' }, legacy, now, acceptFromAt).days[0].tools).not.toEqual(
      body.days[0].tools,
    );
  });
  it('reports Codex on the two machines of the dataset, and on the second also Claude Code, which the allowlist does not name (its status is not sent)', () => {
    for (const machine of legacyFixture.devices.filter(({ tools }) => tools)) {
      const sent = usageBatchBody(ctx, machine, now, acceptFromAt).days[0].tools.map(({ tool }) => tool);
      expect(sent).toEqual(['CODEX', ...(machine.unlistedTools ?? [])]);
      expect(statusSnapshotsBody(ctx, machine, now).snapshots.map(({ tool }) => tool)).toEqual(['CODEX']);
    }
    expect(
      legacyFixture.devices.filter(({ unlistedTools }) => unlistedTools).map(({ assetCode }) => assetCode),
    ).toEqual(['SV-LT-002']);
    const unobservable = usageBatchBody(ctx, unobservableMachine, now, acceptFromAt).days[0].tools.find(
      ({ coverage }) => coverage === 'NOT_OBSERVABLE',
    )!;
    expect(unobservable).toBeDefined();
    expect(unobservable.responses).toBe(0);
    expect(unobservable.totalTokens).toBe(0);
  });
  it('reports logged-in quota windows using the codes owned by each tool', () => {
    const { snapshots } = statusSnapshotsBody(ctx, both, now);
    expect(snapshots.map(({ tool, quota }) => [tool, quota.windows.map(({ code }) => code)])).toEqual([
      ['CLAUDE_CODE', ['SESSION', 'WEEKLY_ALL']],
      ['CODEX', ['PRIMARY', 'SECONDARY']],
    ]);
    for (const snapshot of snapshots) {
      expect(snapshot.auth.status).toBe('LOGGED_IN');
      expect(snapshot.quota.status).toBe('OK');
      expect(new Date(snapshot.observedAt).getTime()).toBeLessThanOrEqual(now.getTime());
    }
  });
  it('makes a fresh base64url install key and excludes stopped or unacknowledged machines', () => {
    const keys = Array.from({ length: 8 }, () => installKey());
    expect(new Set(keys).size).toBe(8);
    for (const key of keys) expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(
      machinesToCollect([
        { assetCode: 'a', state: 'ACTIVE' },
        { assetCode: 'b', state: 'COLLECTION_STOPPED' },
        { assetCode: 'c', state: 'AWAITING_ACKNOWLEDGEMENT' },
      ]).map(({ assetCode }) => assetCode),
    ).toEqual(['a']);
  });

  it('never enrolls a stopped machine on the next business day', async () => {
    const call = jest.fn().mockResolvedValue({ items: [{ assetCode: 'SV-LT-003', state: 'COLLECTION_STOPPED' }] });
    const callPublic = jest.fn();
    const nextDay = {
      ...ctx,
      mode: 'apply',
      today: '2026-11-19',
      fixture: { ...fixture, devices: [unobservableMachine] },
      api: { call, callPublic, signIn: jest.fn() },
    } as unknown as DemoRunContext;
    await expect(COLLECTOR_STEPS[0].run(nextDay)).resolves.toMatchObject({ status: 'present' });
    expect(callPublic).not.toHaveBeenCalled();
    expect(call.mock.calls.every((args: unknown[]) => args[1] === 'GET')).toBe(true);
  });

  it.each([
    ['the day before (a rerun on the next business day)', '2026-11-18'],
    ['the day of the run itself', '2026-11-19'],
  ])('writes nothing when the machine already reported usage on %s', async (_label, usageDate) => {
    const call = jest.fn((_email: string, _method: string, path: string) => {
      if (path.startsWith('/devices?'))
        return Promise.resolve({
          items: [{ id: 'machine-1', assetCode: 'SV-LT-001', state: 'ACTIVE', registrationId: 'reg-1' }],
        });
      if (path.endsWith('/usage?page=1&pageSize=100'))
        return Promise.resolve({ items: [{ date: usageDate, tool: 'CODEX' }] });
      return Promise.resolve({});
    });
    const callPublic = jest.fn();
    const callAsDevice = jest.fn();
    const nextDay = {
      ...ctx,
      mode: 'apply',
      today: '2026-11-19',
      fixture: { ...fixture, devices: [legacy] },
      api: { call, callPublic, callAsDevice, signIn: jest.fn() },
    } as unknown as DemoRunContext;

    await expect(COLLECTOR_STEPS[0].run(nextDay)).resolves.toMatchObject({ status: 'present' });
    expect(callPublic).not.toHaveBeenCalled();
    expect(callAsDevice).not.toHaveBeenCalled();
    expect(call.mock.calls.every((args: unknown[]) => args[1] === 'GET')).toBe(true);
  });

  it('still collects a machine that reported nothing for one of its tools', async () => {
    const call = jest.fn((_email: string, _method: string, path: string) => {
      if (path.startsWith('/devices?'))
        return Promise.resolve({
          items: [{ id: 'machine-1', assetCode: 'SV-LT-001', state: 'ACTIVE', registrationId: 'reg-1' }],
        });
      if (path.endsWith('/usage?page=1&pageSize=100'))
        return Promise.resolve({ items: [{ date: '2026-11-18', tool: 'CLAUDE_CODE' }] });
      return Promise.resolve({ code: 'test-enrollment' });
    });
    const callAsDevice = jest.fn((_token: string, method: string) =>
      Promise.resolve(
        method === 'GET'
          ? { state: 'ACTIVE', timezone: 'Asia/Ho_Chi_Minh', acceptFromAt: '2026-11-01T00:00:00.000Z' }
          : { results: [] },
      ),
    );
    const current = {
      ...ctx,
      mode: 'plan',
      today: '2026-11-19',
      fixture: { ...fixture, devices: [legacy] },
      api: { call, callAsDevice, callPublic: jest.fn(), signIn: jest.fn() },
    } as unknown as DemoRunContext;

    await expect(COLLECTOR_STEPS[0].run(current)).resolves.toMatchObject({ status: 'planned' });
  });

  it('reports an intake rejection as a conflict and does not send status after rejected usage', async () => {
    const call = jest.fn((_email: string, _method: string, path: string) => {
      if (path.startsWith('/devices?'))
        return Promise.resolve({
          items: [{ id: 'machine-1', assetCode: 'SV-LT-001', state: 'ACTIVE', registrationId: 'reg-1' }],
        });
      if (path.endsWith('/usage?page=1&pageSize=100')) return Promise.resolve({ items: [] });
      return Promise.resolve({ code: 'test-enrollment' });
    });
    const callAsDevice = jest.fn((_token: string, method: string) =>
      Promise.resolve(
        method === 'GET'
          ? { state: 'ACTIVE', timezone: 'Asia/Ho_Chi_Minh', acceptFromAt: '2026-11-01T00:00:00.000Z' }
          : { results: [{ outcome: 'REJECTED' }] },
      ),
    );
    const current = {
      ...ctx,
      mode: 'apply',
      fixture: { ...fixture, devices: [legacy] },
      api: { call, callAsDevice, callPublic: jest.fn().mockResolvedValue({ token: 'fake-token' }), signIn: jest.fn() },
    } as unknown as DemoRunContext;
    await expect(COLLECTOR_STEPS[0].run(current)).resolves.toMatchObject({ status: 'conflict' });
    expect(callAsDevice).toHaveBeenCalledTimes(2);
  });

  it('sends the business day of the machine when the first run has passed midnight', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }).setSystemTime(new Date('2026-11-18T17:30:00Z'));
    try {
      const call = jest.fn((_email: string, _method: string, path: string) => {
        if (path.startsWith('/devices?'))
          return Promise.resolve({
            items: [{ id: 'machine-1', assetCode: 'SV-LT-001', state: 'ACTIVE', registrationId: 'reg-1' }],
          });
        if (path.endsWith('/usage?page=1&pageSize=100')) return Promise.resolve({ items: [] });
        return Promise.resolve({ code: 'test-enrollment' });
      });
      const sent: { acceptFromAt?: string; days?: { date: string }[] }[] = [];
      const callAsDevice = jest.fn(
        (
          _token: string,
          method: string,
          _path: string,
          body?: { acceptFromAt?: string; days?: { date: string }[] },
        ) => {
          if (method === 'GET')
            return Promise.resolve({
              state: 'ACTIVE',
              timezone: 'Asia/Ho_Chi_Minh',
              acceptFromAt: '2026-11-18T00:00:00.000Z',
            });
          if (body) sent.push(body);
          return Promise.resolve({ results: [{ outcome: 'ACCEPTED' }] });
        },
      );
      const current = {
        ...ctx,
        mode: 'apply',
        today: '2026-11-18',
        fixture: { ...fixture, devices: [legacy] },
        api: {
          call,
          callAsDevice,
          callPublic: jest.fn().mockResolvedValue({ token: 'fake-token' }),
          signIn: jest.fn(),
        },
      } as unknown as DemoRunContext;
      await expect(COLLECTOR_STEPS[0].run(current)).resolves.toMatchObject({ status: 'done' });
      expect(sent[0].acceptFromAt).toBe('2026-11-18T00:00:00.000Z');
      expect(sent[0].days?.map(({ date }) => date)).toEqual(['2026-11-19']);
    } finally {
      jest.useRealTimers();
    }
  });
});

type StoredUsage = { date: string; tool: string; registrationId: string; generatedAt: string };
type StoredStatus = {
  tool: string;
  observedAt: string;
  authStatus: string;
  quotaStatus: string;
  windowCode: string | null;
  usedPercent: number | null;
};
function historyHarness(assetCode = 'SV-LT-001') {
  const machine = fixture.devices.find((candidate) => candidate.assetCode === assetCode)!;
  const usage: StoredUsage[] = [];
  const snapshots: StoredStatus[] = [];
  const collection = { lastAcceptedAt: null as string | null };
  const posted: ReturnType<typeof historyUsageBody>[] = [];
  const call = jest.fn((_email: string, _method: string, path: string) => {
    if (path.startsWith('/devices?'))
      return Promise.resolve({
        items: [{ id: 'device', assetCode, state: 'ACTIVE', registrationId: 'reg', collection }],
      });
    if (path.includes('/usage?')) return Promise.resolve({ items: usage });
    if (path.includes('/tool-status?')) return Promise.resolve({ items: snapshots });
    return Promise.resolve({ code: 'enrollment' });
  });
  const callPublic = jest
    .fn()
    .mockResolvedValue({ token: `sstd_00000000-0000-4000-8000-000000000123_${'a'.repeat(43)}` });
  const callAsDevice = jest.fn(
    (
      _token: string,
      method: string,
      path: string,
      body?: unknown,
    ): Promise<
      { state: string; timezone: string; acceptFromAt: string | null } | { results: { outcome: string }[] }
    > => {
      if (method === 'GET')
        return Promise.resolve({
          state: 'ACTIVE',
          timezone: 'Asia/Ho_Chi_Minh',
          acceptFromAt: '2026-11-01T00:00:00.000Z',
        });
      collection.lastAcceptedAt = '2026-12-03T06:00:00.000Z';
      if (path === '/ai-usage-batches') {
        const batch = body as ReturnType<typeof historyUsageBody>;
        posted.push(batch);
        for (const day of batch.days)
          for (const tool of day.tools) {
            const row = { date: day.date, tool: tool.tool, registrationId: 'reg', generatedAt: batch.generatedAt };
            const existing = usage.findIndex((item) => item.date === row.date && item.tool === row.tool);
            if (existing >= 0) usage[existing] = row;
            else usage.push(row);
          }
        return Promise.resolve({ results: batch.days.map(() => ({ outcome: 'ACCEPTED' })) });
      }
      const batch = body as ReturnType<typeof historySnapshotsBody>;
      for (const snapshot of batch.snapshots) {
        for (let index = snapshots.length - 1; index >= 0; index--)
          if (snapshots[index].tool === snapshot.tool) snapshots.splice(index, 1);
        const windows = snapshot.quota.windows.length ? snapshot.quota.windows : [{ code: null, usedPercent: null }];
        snapshots.push(
          ...windows.map((window) => ({
            tool: snapshot.tool,
            observedAt: snapshot.observedAt,
            authStatus: snapshot.auth.status,
            quotaStatus: snapshot.quota.status,
            windowCode: window.code,
            usedPercent: window.usedPercent,
          })),
        );
      }
      return Promise.resolve({ results: batch.snapshots.map(() => ({ outcome: 'ACCEPTED' })) });
    },
  );
  const setLastAccepted = jest.fn((_id: string, at: Date) => {
    collection.lastAcceptedAt = at.toISOString();
    return Promise.resolve(true);
  });
  const context = {
    ...ctx,
    mode: 'apply',
    today: '2026-12-03',
    fixture: { ...fixture, devices: [machine] },
    api: { call, callPublic, callAsDevice, signIn: jest.fn() },
    collectorSeed: { setLastAccepted },
  } as unknown as DemoRunContext;
  return { context, machine, usage, snapshots, collection, posted, call, callPublic, callAsDevice, setLastAccepted };
}

describe('collector historical HTTP flow', () => {
  const thursday = new Date('2026-12-03T06:00:00Z');

  it.each(['SV-LT-001', 'SV-LT-002', 'SV-LT-006', 'SV-LT-007', 'SV-LT-009'])(
    'sends31 days per tool in five runs with at most20 HTTP requests for %s',
    async (assetCode) => {
      const h = historyHarness(assetCode);
      const runner = assetCode === 'SV-LT-009' ? demoAccountCollector : collector;
      await expect(runner(h.context, thursday)).resolves.toMatchObject({ status: 'done' });
      expect(h.posted.map(({ days }) => days.length)).toEqual([7, 7, 7, 7, 3]);
      for (const tool of h.machine.tools!)
        expect(new Set(h.usage.filter((row) => row.tool === tool).map(({ date }) => date)).size).toBe(31);
      expect(h.callAsDevice.mock.calls.filter(([, method]) => method === 'GET')).toHaveLength(5);
      expect(
        h.call.mock.calls.length + h.callPublic.mock.calls.length + h.callAsDevice.mock.calls.length,
      ).toBeLessThanOrEqual(20);
      expect(h.posted.at(-1)?.generatedAt).toBe(thursday.toISOString());
      expect(
        h.posted
          .at(-1)
          ?.days.at(-1)
          ?.tools.filter(({ coverage }) => coverage !== 'NOT_OBSERVABLE')
          .every(({ coverage }) => coverage === 'PARTIAL'),
      ).toBe(true);
      expect(h.setLastAccepted).not.toHaveBeenCalled();
    },
  );

  it('sends STALE14 days in two runs and backdates only the issued credential after status is accepted', async () => {
    const h = historyHarness('SV-LT-008');
    await expect(collector(h.context, thursday)).resolves.toMatchObject({ status: 'done' });
    expect(h.usage).toHaveLength(14);
    expect(h.callAsDevice).toHaveBeenCalledTimes(6);
    expect(h.setLastAccepted).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000123',
      new Date('2026-11-17T01:00:00Z'),
    );
    expect(h.callAsDevice.mock.invocationCallOrder.at(-1)).toBeLessThan(h.setLastAccepted.mock.invocationCallOrder[0]);
  });

  it.each(['SV-LT-001', 'SV-LT-008'])(
    'is present on the next day and Saturday without enrollment or facade writes for %s',
    async (assetCode) => {
      const h = historyHarness(assetCode);
      await collector(h.context, thursday);
      h.callPublic.mockClear();
      h.callAsDevice.mockClear();
      h.setLastAccepted.mockClear();
      for (const today of ['2026-12-04', '2026-12-05'])
        await expect(collector({ ...h.context, today }, new Date(`${today}T06:00:00Z`))).resolves.toMatchObject({
          status: 'present',
        });
      expect(h.callPublic).not.toHaveBeenCalled();
      expect(h.callAsDevice).not.toHaveBeenCalled();
      expect(h.setLastAccepted).not.toHaveBeenCalled();
    },
  );

  it('does not treat31 duplicates or another registration as complete history', async () => {
    for (const registrationId of ['reg', 'former-reg']) {
      const h = historyHarness('SV-LT-007');
      h.usage.push(
        ...Array.from({ length: 31 }, (_, index) => ({
          date:
            registrationId === 'reg'
              ? '2026-12-01'
              : new Date(Date.UTC(2026, 10, index + 1)).toISOString().slice(0, 10),
          tool: 'CODEX',
          registrationId,
          generatedAt: thursday.toISOString(),
        })),
      );
      h.snapshots.push(
        ...[
          { windowCode: 'PRIMARY', usedPercent: 5 },
          { windowCode: 'SECONDARY', usedPercent: 2 },
        ].map((window) => ({
          ...window,
          tool: 'CODEX',
          observedAt: thursday.toISOString(),
          authStatus: 'LOGGED_IN',
          quotaStatus: 'OK',
        })),
      );
      await expect(collector({ ...h.context, mode: 'plan' }, thursday)).resolves.toMatchObject({ status: 'planned' });
      expect(h.callPublic).not.toHaveBeenCalled();
    }
  });

  it('replays FULL history when the last usage succeeded but the final snapshot is missing', async () => {
    const h = historyHarness();
    await collector(h.context, thursday);
    h.snapshots.splice(0);
    h.callPublic.mockClear();
    await expect(collector(h.context, thursday)).resolves.toMatchObject({ status: 'done' });
    expect(h.callPublic).toHaveBeenCalledTimes(1);
  });

  it('reports incomplete STALE state as a conflict instead of claiming present or issuing another credential', async () => {
    const h = historyHarness('SV-LT-008');
    await collector(h.context, thursday);
    h.collection.lastAcceptedAt = thursday.toISOString();
    h.callPublic.mockClear();
    h.setLastAccepted.mockClear();
    const outcome = await collector(h.context, thursday);
    expect(outcome.status).toBe('conflict');
    expect(outcome.detail).toContain('STALE');
    expect(h.callPublic).not.toHaveBeenCalled();
    expect(h.setLastAccepted).not.toHaveBeenCalled();
  });

  it.each(['session', 'usage', 'status'])(
    'stops on a historical %s refusal without backdating acceptance',
    async (refused) => {
      const h = historyHarness('SV-LT-008');
      const normal = h.callAsDevice.getMockImplementation()!;
      h.callAsDevice.mockImplementation((token, method, path, body) => {
        if (refused === 'session' && method === 'GET')
          return Promise.resolve({
            state: 'AWAITING_ACKNOWLEDGEMENT',
            timezone: 'Asia/Ho_Chi_Minh',
            acceptFromAt: null,
          });
        if (
          (refused === 'usage' && path === '/ai-usage-batches') ||
          (refused === 'status' && path === '/ai-tool-status-snapshots')
        )
          return Promise.resolve({ results: [{ outcome: 'REJECTED' }] });
        return normal(token, method, path, body);
      });
      await expect(collector(h.context, thursday)).resolves.toMatchObject({ status: 'conflict' });
      expect(h.setLastAccepted).not.toHaveBeenCalled();
      if (refused !== 'status')
        expect(h.callAsDevice.mock.calls.some(([, , path]) => path === '/ai-tool-status-snapshots')).toBe(false);
    },
  );

  it('leaves a partial STALE history for operator review without enrolling another credential', async () => {
    const h = historyHarness('SV-LT-008');
    h.usage.push({
      date: '2026-11-03',
      tool: 'ANTIGRAVITY_CLI',
      registrationId: 'reg',
      generatedAt: '2026-11-10T01:00:00Z',
    });
    const outcome = await collector(h.context, thursday);
    expect(outcome.status).toBe('conflict');
    expect(outcome.detail).toContain('STALE');
    expect(h.callPublic).not.toHaveBeenCalled();
    expect(h.setLastAccepted).not.toHaveBeenCalled();
  });
});
