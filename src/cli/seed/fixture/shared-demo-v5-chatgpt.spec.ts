import { baseFor, expectedOf, nextYearBaselineAmount, tightPlanFor } from '../steps/budget-targets';
import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

const emailOf = (code: string) => `${F.people.find((person) => person.code === code)!.email}@${F.emailDomain}`;
const windows = [
  [120, 76],
  [75, 46],
  [45, 16],
  [15, 1],
];

describe('ChatGPT Business roster and Tokens fixture', () => {
  it('pairs four Members imports with four Leaderboard windows without changing the responsible importer', () => {
    const members = F.usageSources.find((source) => source.profile === 'CHATGPT_MEMBERS')!;
    const board = F.usageSources.find((source) => source.profile === 'CHATGPT_LEADERBOARD')!;
    expect(members.name).not.toContain('[W8]');
    expect(board.name).not.toContain('[W8]');
    expect(members.importer).toBe('NV-ITA1');
    expect(board.importer).toBe('NV-ITA1');
    expect(board.rosterOf).toBe(members.key);
    expect(members.imports?.map((entry) => [entry.fromDaysAgo, entry.toDaysAgo])).toEqual(
      windows.map(([, to]) => [to, to]),
    );
    expect(board.imports?.map((entry) => [entry.fromDaysAgo, entry.toDaysAgo])).toEqual(windows);
    for (const entry of members.imports ?? []) {
      expect(entry.rows.map((row) => row.identifier)).toEqual(
        ['NV-ITA1', 'NV-FIN1', 'NV-ENG1', 'NV-ITA2', 'NV-ENG3'].map(emailOf),
      );
    }
    const tokensOf = (code: string) =>
      board.imports?.map((entry) => entry.rows.find((row) => row.identifier === emailOf(code))?.activityAmount);
    expect(tokensOf('NV-ITA1')).toEqual([1000, 1000, 1000, 1000]);
    expect(tokensOf('NV-FIN1')).toEqual([1000, 0, undefined, undefined]);
    expect(tokensOf('NV-ENG1')).toEqual([undefined, undefined, 1000, 1000]);
    expect(tokensOf('NV-ITA2')).toEqual([0, 0, 0, 0]);
    expect(tokensOf('NV-ENG3')).toEqual([0, 0, 0, 0]);
    expect(board.activityDefinition).toContain('chưa xác minh Tokens gồm Chat');
  });

  it('adds only the two Team baseline holders and keeps two seats free before existing grants', () => {
    expect(F.seats.filter((seat) => seat.subscription === 'chatgpt').map((seat) => seat.holder)).toEqual([
      'NV-ITA1',
      'NV-FIN1',
      'NV-DES1',
    ]);
    expect(F.subscriptions.find((sub) => sub.key === 'chatgpt')?.freeAfterBaseline).toBe(2);
  });

  it('precomputes the added FIN/DES annual baseline cost and the ITO budget light before live S6', () => {
    const beforeChatgpt = {
      ...F,
      seats: F.seats.filter((seat) => seat.subscription !== 'chatgpt' || seat.holder === 'NV-ITA1'),
    };
    for (const department of ['DES', 'FIN']) {
      expect(nextYearBaselineAmount(F, department) - nextYearBaselineAmount(beforeChatgpt, department)).toBe(
        649000 * 12,
      );
    }
    expect(baseFor(F, 'ITO', '2026-12-07')).toMatchObject({ light: 'GREEN', reachable: true });
    for (const department of ['DES', 'FIN']) {
      const plan = tightPlanFor(F, department, '2026-12-07');
      expect(plan).not.toBeNull();
      const expected = expectedOf(F, department, '2026-12-07');
      expect(plan!.base).toBeGreaterThan(expected.runningUncommitted + expected.spentThrough);
      const forecast = expected.spentThrough + expected.runningUncommitted + expected.committed + expected.pending;
      const reserve = Math.round((plan!.base * plan!.reservePercent) / 100);
      if (department === 'DES') {
        expect(forecast).toBeGreaterThan(plan!.base + reserve); // RED, same as before the extra Team seat.
      } else {
        expect(forecast).toBeLessThanOrEqual(plan!.base);
        expect(forecast * 100).toBeGreaterThanOrEqual(70 * plan!.base); // GREEN, not UNDER.
        expect(expected.spentThrough).toBe(9_588_000 + 3 * (649_000 - 625_000)); // Three FIN ChatGPT seat-months through November.
      }
    }
  });
});
