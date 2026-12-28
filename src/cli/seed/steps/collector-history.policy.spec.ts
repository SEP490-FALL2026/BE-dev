import type { DemoDevice } from '../fixture/demo-fixture.types';
import {
  DEMO_FIN1_PERSONAL_EMAIL,
  DEMO_FIN1_PERSONAL_REF,
  dayValue,
  historySnapshotsBody,
  historyUsageBody,
  recentWeekdaysBefore,
  runsOf,
} from './collector-history.policy';

const machine = (
  assetCode: string,
  tools: NonNullable<DemoDevice['tools']>,
  history = 'FULL' as 'FULL' | 'STALE',
): DemoDevice => ({
  assetCode,
  tools,
  history,
  holder: 'NV-ENG1',
  deviceType: 'LAP',
  serialNumber: assetCode,
  bundled: [],
  signature: true,
  acknowledge: true,
});

describe('historical collector policy', () => {
  const full = machine('SV-LT-001', ['CODEX', 'ANTIGRAVITY_CLI']);

  it.each(['2026-12-03', '2026-12-04', '2026-12-05'])(
    'builds exactly31 distinct days in five batches for %s',
    (today) => {
      const runs = runsOf(full, today);
      expect(runs.map(({ dates }) => dates.length)).toEqual([7, 7, 7, 7, 3]);
      expect(new Set(runs.flatMap(({ dates }) => dates)).size).toBe(31);
      expect(runs.at(-1)?.dates.at(-1)).toBe(today);
      expect(runs.at(-1)?.generatedOn).toBeNull();
    },
  );

  it('uses the specified historical build days and stops STALE after14 dates', () => {
    const stale = runsOf(machine('SV-LT-008', ['ANTIGRAVITY_CLI'], 'STALE'), '2026-12-03');
    expect(stale.map(({ generatedOn }) => generatedOn)).toEqual(['2026-11-10', '2026-11-17']);
    expect(stale.flatMap(({ dates }) => dates)).toHaveLength(14);
    expect(stale[0].dates[0]).toBe('2026-11-03');
    expect(stale[1].dates.at(-1)).toBe('2026-11-16');
  });

  it('keeps zero-valued covered rows on unused weekdays and deterministic positive counts on sparse use days', () => {
    expect(dayValue(full, 'ANTIGRAVITY_CLI', '2026-12-03')).toEqual({
      coverage: 'COVERED',
      responses: 0,
      totalTokens: 0,
    });
    expect(dayValue(full, 'ANTIGRAVITY_CLI', '2026-12-01').responses).toBeGreaterThan(0);
    const rare = machine('SV-LT-007', ['CODEX']);
    expect(dayValue(rare, 'CODEX', '2026-12-04').responses).toBeGreaterThan(0);
    expect(dayValue(rare, 'CODEX', '2026-12-05')).toEqual({ coverage: 'COVERED', responses: 0, totalTokens: 0 });
    expect(dayValue(full, 'CODEX', '2026-12-03')).toEqual(dayValue(full, 'CODEX', '2026-12-03'));
  });

  it('marks only the current business day partial and preserves unobservable zero counts', () => {
    const fin = machine('SV-LT-009', ['ANTIGRAVITY_CLI', 'CODEX']);
    const run = runsOf(fin, '2026-12-03')[4];
    const body = historyUsageBody(
      fin,
      run,
      new Date('2026-12-03T06:00:00Z'),
      'Asia/Ho_Chi_Minh',
      '2026-11-01T00:00:00.000Z',
    );
    expect(body.acceptFromAt).toBe('2026-11-01T00:00:00.000Z');
    expect(body.days.map(({ date }) => date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(body.days[0].tools[0].coverage).toBe('COVERED');
    expect(body.days[2].tools[0].coverage).toBe('PARTIAL');
    expect(
      body.days.every(
        ({ tools }) => tools[1].coverage === 'NOT_OBSERVABLE' && tools[1].responses === 0 && tools[1].totalTokens === 0,
      ),
    ).toBe(true);
  });

  it('B14: emits 5 recent Mon-Fri weekdays of personal-account Codex usage on SV-LT-009 when seedToday is supplied', () => {
    const fin = machine('SV-LT-009', ['ANTIGRAVITY_CLI', 'CODEX']);
    const seedToday = '2026-12-22'; // Tue -> 5 weekdays before: Dec 15, 16, 17, 18, 21
    expect([...recentWeekdaysBefore(seedToday, 5)].sort()).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-21',
    ]);
    const allDays = runsOf(fin, seedToday).flatMap(
      (run) =>
        historyUsageBody(
          fin,
          run,
          new Date(`${run.generatedOn ?? seedToday}T01:00:00Z`),
          'Asia/Ho_Chi_Minh',
          '2026-11-01T00:00:00.000Z',
          seedToday,
        ).days,
    );
    const positiveCodex = allDays.filter((d) => {
      const codex = d.tools.find((t) => t.tool === 'CODEX')!;
      return codex.responses > 0;
    });
    expect(positiveCodex.map((d) => d.date).sort()).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-21',
    ]);
    for (const d of positiveCodex) {
      const codex = d.tools.find((t) => t.tool === 'CODEX')!;
      expect(codex.accounts).toEqual([
        {
          ref: DEMO_FIN1_PERSONAL_REF,
          email: DEMO_FIN1_PERSONAL_EMAIL,
          responses: codex.responses,
          totalTokens: codex.totalTokens,
        },
      ]);
      expect(DEMO_FIN1_PERSONAL_EMAIL).toMatch(/\.example$/);
      expect(DEMO_FIN1_PERSONAL_EMAIL).not.toContain('saoviet.example');
    }
  });

  it.each([
    [
      'SV-LT-001',
      'CODEX',
      [
        ['PRIMARY', 35],
        ['SECONDARY', 20],
      ],
    ],
    [
      'SV-LT-001',
      'ANTIGRAVITY_CLI',
      [
        ['FIVE_HOUR', 10],
        ['DAILY', 5],
        ['WEEKLY', 3],
      ],
    ],
    [
      'SV-LT-002',
      'CODEX',
      [
        ['PRIMARY', 50],
        ['SECONDARY', 30],
      ],
    ],
    [
      'SV-LT-002',
      'CLAUDE_CODE',
      [
        ['SESSION', 40],
        ['WEEKLY_ALL', 25],
      ],
    ],
    ['SV-LT-006', 'CODEX', [['PRIMARY', 96]]],
    ['SV-LT-006', 'ANTIGRAVITY_CLI', [['WEEKLY', 60]]],
    [
      'SV-LT-007',
      'CODEX',
      [
        ['PRIMARY', 5],
        ['SECONDARY', 2],
      ],
    ],
    ['SV-LT-008', 'ANTIGRAVITY_CLI', [['DAILY', 20]]],
    ['SV-LT-009', 'ANTIGRAVITY_CLI', [['DAILY', 100]]],
  ] as const)('uses the exact quota profile for %s %s', (assetCode, tool, expected) => {
    const body = historySnapshotsBody(machine(assetCode, [tool]), new Date('2026-12-03T06:00:00Z'));
    expect(body.snapshots[0].auth.status).toBe('LOGGED_IN');
    expect(body.snapshots[0].quota.status).toBe('OK');
    expect(body.snapshots[0].quota.windows.map(({ code, usedPercent }) => [code, usedPercent])).toEqual(expected);
    expect(body.snapshots[0].quota.windows.every(({ resetsAt }) => resetsAt === null)).toBe(true);
  });

  it('reports FIN1 Codex logged out without quota windows', () => {
    expect(
      historySnapshotsBody(machine('SV-LT-009', ['CODEX']), new Date('2026-12-03T06:00:00Z')).snapshots[0],
    ).toMatchObject({
      auth: { status: 'LOGGED_OUT' },
      quota: { status: 'NOT_SUPPORTED', windows: [] },
    });
  });
});
