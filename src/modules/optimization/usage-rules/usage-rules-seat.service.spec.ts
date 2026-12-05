import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { RuleSeat } from '../../licensing/public/licensing-ghost-seat.types';
import type { EvidenceSource } from '../../usage/public/usage-evidence.types';
import { verdictOfSources } from './usage-gates.policy';
import { UsageRulesSeatService } from './usage-rules-seat.service';
import type { UsageApplicationContext, UsageRunContext } from './usage-rules.types';

describe('leaderboard evidence for personal rights', () => {
  it('requires other absence evidence for K1 and still uses the leaderboard for K2', async () => {
    const today = '2026-09-07';
    const usableOn = '2026-05-01';
    const coverage = { from: usableOn, to: '2026-09-06' };
    const leaderboard: EvidenceSource = {
      kind: 'VENDOR',
      rowMeaning: 'ACTIVE_IN_WINDOW',
      name: 'Leaderboard',
      sourceId: 'leaderboard',
      coverage,
      windows: [coverage],
      ageDays: 1,
      stale: false,
      strictness: 'STRICT',
      activityDefinition: 'Uses the application',
      canConcludeAbsence: true,
      detectableGroups: ['G3', 'G4'],
      employees: [],
    };
    const roster: EvidenceSource = {
      ...leaderboard,
      rowMeaning: 'MEMBER_LIST',
      name: 'Members',
      sourceId: 'roster',
      canConcludeAbsence: false,
      detectableGroups: ['G1', 'G2'],
    };
    const sources = [leaderboard, roster];
    const app: UsageApplicationContext = {
      applicationId: 'application',
      evidence: { applicationId: 'application', asOf: today, sources, unmatchedIdentities: [] },
      verdict: verdictOfSources(sources),
      thresholds: { monitor: 30, review: 60, action: 90, origin: 'DEFAULT' },
      usableOn: new Map([['chain', usableOn]]),
      leaves: new Map(),
      price: () => Promise.resolve(null),
    };
    const run = {
      organizationId: 'organization',
      today,
      handingOver: new Set(),
      graceDays: 14,
      exemptions: new Map(),
      existing: new Map(),
      tally: { run: { id: 'run' } },
    } as unknown as UsageRunContext;
    const seat = {
      kind: 'PERSONAL',
      applicationId: 'application',
      chainRootId: 'chain',
      assignmentId: 'assignment',
      employeeId: 'employee',
      expectedEndDate: null,
      isMachineAccount: false,
      liveRevocation: null,
    } as const;
    const stop = new Error('Stop after saving seat state');
    const saveSeatState = jest.fn<Promise<void>, [DbTx, { status: string }]>().mockRejectedValue(stop);
    const service = new UsageRulesSeatService(
      { run: (step: (tx: DbTx) => Promise<unknown>) => step({} as DbTx) } as never,
      {} as never,
      {} as never,
      { saveSeatState } as never,
      {} as never,
      {} as never,
    );
    for (const provisioningType of ['K1', 'K2'] as const) {
      await expect(service.assess(run, app, { ...seat, provisioningType } as RuleSeat)).rejects.toBe(stop);
    }
    expect(saveSeatState.mock.calls.map(([, state]) => state.status)).toEqual(['INSUFFICIENT_EVIDENCE', 'INACTIVE']);
  });
});
