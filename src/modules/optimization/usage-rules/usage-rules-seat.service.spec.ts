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
    const lockUsageEvidence = jest.fn().mockResolvedValue(undefined);
    const evidenceFor = jest.fn().mockResolvedValue(app.evidence);
    const service = new UsageRulesSeatService(
      { run: (step: (tx: DbTx) => Promise<unknown>) => step({} as DbTx) } as never,
      {} as never,
      {} as never,
      { saveSeatState } as never,
      {} as never,
      {} as never,
      { lockUsageEvidence } as never,
      { evidenceFor } as never,
    );
    for (const provisioningType of ['K1', 'K2'] as const) {
      await expect(service.assess(run, app, { ...seat, provisioningType } as RuleSeat)).rejects.toBe(stop);
    }
    expect(saveSeatState.mock.calls.map(([, state]) => state.status)).toEqual(['INSUFFICIENT_EVIDENCE', 'INACTIVE']);
  });

  it('locks usage-evidence before re-reading evidenceFor and uses the fresh evidence to judge the seat', async () => {
    const today = '2026-12-15';
    const usableOn = '2026-09-01';
    const coverage = { from: usableOn, to: '2026-12-14' };
    const vendor: EvidenceSource = {
      kind: 'VENDOR',
      rowMeaning: 'LAST_ACTIVITY',
      name: 'Vendor',
      sourceId: 'v1',
      coverage,
      windows: [coverage],
      ageDays: 1,
      stale: false,
      strictness: 'STRICT',
      activityDefinition: 'Uses app',
      canConcludeAbsence: true,
      detectableGroups: ['G3', 'G4'],
      employees: [],
    };
    const freshCollector: EvidenceSource = {
      kind: 'COLLECTOR',
      rowMeaning: null,
      name: 'collector',
      sourceId: null,
      coverage: { from: '2026-12-10', to: '2026-12-10' },
      windows: [{ from: '2026-12-10', to: '2026-12-10' }],
      ageDays: 5,
      stale: false,
      strictness: null,
      activityDefinition: null,
      canConcludeAbsence: false,
      detectableGroups: ['G1', 'G2', 'G3', 'G4'],
      employees: [
        {
          employeeId: 'employee',
          activeDates: ['2026-12-10'],
          otherAccountDates: [],
          appeared: true,
          lastAuthOnlyDate: null,
          weakestMethod: null,
          mappingChangedOn: null,
        },
      ],
    };
    const app: UsageApplicationContext = {
      applicationId: 'application',
      evidence: { applicationId: 'application', asOf: today, sources: [vendor], unmatchedIdentities: [] },
      verdict: verdictOfSources([vendor]),
      thresholds: { monitor: 30, review: 60, action: 90, origin: 'DEFAULT' },
      usableOn: new Map([['chain', usableOn]]),
      leaves: new Map(),
      price: () => Promise.resolve(null),
    };
    const run = {
      organizationId: 'organization',
      today,
      now: new Date(`${today}T08:00:00Z`),
      handingOver: new Set(),
      graceDays: 14,
      exemptions: new Map(),
      existing: new Map(),
      previous: new Map(),
      transfers: new Map(),
      tally: { run: { id: 'run' }, skip: jest.fn(), created: jest.fn(), closed: jest.fn(), updated: jest.fn() },
    } as unknown as UsageRunContext;
    const seat = {
      kind: 'PERSONAL',
      provisioningType: 'K2',
      applicationId: 'application',
      chainRootId: 'chain',
      assignmentId: 'assignment',
      employeeId: 'employee',
      expectedEndDate: null,
      isMachineAccount: false,
      liveRevocation: null,
    } as unknown as RuleSeat;
    const order: string[] = [];
    const lockUsageEvidence = jest.fn(() => {
      order.push('lock');
      return Promise.resolve();
    });
    const evidenceFor = jest.fn(() => {
      order.push('evidenceFor');
      return Promise.resolve({
        applicationId: 'application',
        asOf: today,
        sources: [vendor, freshCollector],
        unmatchedIdentities: [],
      });
    });
    const saveSeatState = jest.fn((_tx: DbTx, state: { status: string; lastActiveDate: string | null }) => {
      order.push(`save:${state.status}:${state.lastActiveDate}`);
      return Promise.resolve();
    });
    const create = jest.fn();
    const service = new UsageRulesSeatService(
      { run: (step: (tx: DbTx) => Promise<unknown>) => step({} as DbTx) } as never,
      {} as never,
      { create } as never,
      { saveSeatState } as never,
      {} as never,
      {} as never,
      { lockUsageEvidence } as never,
      { evidenceFor } as never,
    );

    await service.assess(run, app, seat);

    expect(order).toEqual(['lock', 'evidenceFor', 'save:ACTIVE:2026-12-10']);
    expect(lockUsageEvidence).toHaveBeenCalledWith(expect.anything(), [
      { applicationId: 'application', employeeId: 'employee' },
    ]);
    expect(evidenceFor).toHaveBeenCalledWith(
      { applicationId: 'application', employeeIds: ['employee'], asOf: today },
      expect.anything(),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('VD-B3: recomputes verdict from fresh sources after locking so K2 seat moves from NO_DATA to INACTIVE with G3 recommendation and both sources', async () => {
    const today = '2026-12-15';
    const usableOn = '2026-09-01';
    const coverage = { from: usableOn, to: '2026-12-14' };
    const freshSources: EvidenceSource[] = [
      {
        kind: 'VENDOR',
        rowMeaning: 'LAST_ACTIVITY',
        name: 'Vendor',
        sourceId: 'vendor-1',
        coverage,
        windows: [coverage],
        ageDays: 1,
        stale: false,
        strictness: 'STRICT',
        activityDefinition: 'Uses app',
        canConcludeAbsence: true,
        detectableGroups: ['G3', 'G4'],
        employees: [],
      },
      {
        kind: 'COLLECTOR',
        rowMeaning: null,
        name: 'collector',
        sourceId: null,
        coverage: { from: '2026-12-01', to: '2026-12-14' },
        windows: [{ from: '2026-12-01', to: '2026-12-14' }],
        ageDays: 1,
        stale: false,
        strictness: null,
        activityDefinition: null,
        canConcludeAbsence: false,
        detectableGroups: ['G1', 'G2', 'G3', 'G4'],
        employees: [],
      },
    ];
    const app: UsageApplicationContext = {
      applicationId: 'application',
      evidence: { applicationId: 'application', asOf: today, sources: [], unmatchedIdentities: [] },
      verdict: verdictOfSources([]),
      thresholds: { monitor: 30, review: 60, action: 90, origin: 'DEFAULT' },
      usableOn: new Map([['chain', usableOn]]),
      leaves: new Map(),
      price: () => Promise.resolve(null),
    };
    const tallyCreated = jest.fn();
    const run = {
      organizationId: 'organization',
      today,
      now: new Date(`${today}T08:00:00Z`),
      handingOver: new Set(),
      graceDays: 14,
      exemptions: new Map(),
      existing: new Map(),
      previous: new Map(),
      transfers: new Map(),
      tally: { run: { id: 'run' }, skip: jest.fn(), created: tallyCreated, closed: jest.fn(), updated: jest.fn() },
    } as unknown as UsageRunContext;
    const seat = {
      kind: 'PERSONAL',
      provisioningType: 'K2',
      applicationId: 'application',
      planId: 'plan-1',
      subscriptionId: 'sub-1',
      chainRootId: 'chain',
      assignmentId: 'assignment',
      employeeId: 'employee',
      owningDepartmentId: 'dept-1',
      expectedEndDate: null,
      isMachineAccount: false,
      liveRevocation: null,
    } as unknown as RuleSeat;
    const order: string[] = [];
    const lockUsageEvidence = jest.fn(() => {
      order.push('lock');
      return Promise.resolve();
    });
    const evidenceFor = jest.fn(() => {
      order.push('evidenceFor');
      return Promise.resolve({
        applicationId: 'application',
        asOf: today,
        sources: freshSources,
        unmatchedIdentities: [],
      });
    });
    const saveSeatState = jest.fn((_tx: DbTx, state: { status: string }) => {
      order.push(`save:${state.status}`);
      return Promise.resolve();
    });
    const create = jest.fn((_tx: DbTx, input: { group: string; evidence: { sources: Array<{ kind: string }> } }) => {
      order.push(`create:${input.group}`);
      return Promise.resolve();
    });
    const service = new UsageRulesSeatService(
      { run: (step: (tx: DbTx) => Promise<unknown>) => step({} as DbTx) } as never,
      {} as never,
      { create } as never,
      { saveSeatState } as never,
      {} as never,
      {
        getPurchaseFacts: jest.fn().mockResolvedValue([{ commitmentTermMonths: 12 }]),
        earliestReducibleOn: jest.fn().mockResolvedValue('2026-12-31'),
      } as never,
      { lockUsageEvidence } as never,
      { evidenceFor } as never,
    );

    await service.assess(run, app, seat);

    expect(order).toEqual(['lock', 'evidenceFor', 'save:INACTIVE', 'create:G3']);
    expect(saveSeatState).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: 'INACTIVE' }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][1].group).toBe('G3');
    expect(create.mock.calls[0][1].evidence.sources.map((source) => source.kind)).toEqual(['VENDOR', 'COLLECTOR']);
    expect(tallyCreated).toHaveBeenCalledTimes(1);
  });
});

describe('closeLeftOut (M61)', () => {
  it('M61: leaves RECLAIM_DECIDED and pausedForLeave alone while closing undecided recommendations on handover', async () => {
    const today = '2026-09-07';
    const now = new Date('2026-09-07T00:00:00Z');
    const app: UsageApplicationContext = {
      applicationId: 'application',
      evidence: { applicationId: 'application', asOf: today, sources: [], unmatchedIdentities: [] },
      verdict: verdictOfSources([]),
      thresholds: { monitor: 30, review: 60, action: 90, origin: 'DEFAULT' },
      usableOn: new Map(),
      leaves: new Map(),
      price: () => Promise.resolve(null),
    };
    const seat = {
      kind: 'PERSONAL',
      provisioningType: 'K2',
      applicationId: 'application',
      chainRootId: 'chain',
      assignmentId: 'assignment',
      employeeId: 'employee',
      expectedEndDate: null,
      isMachineAccount: false,
      liveRevocation: null,
    } as unknown as RuleSeat;

    const runCase = async (existing: { id: string; group: string; state: string; pausedForLeave: boolean }) => {
      const close = jest.fn().mockResolvedValue(undefined);
      const tallyClosed = jest.fn();
      const saveSeatState = jest.fn().mockResolvedValue(undefined);
      const service = new UsageRulesSeatService(
        { run: (step: (tx: DbTx) => Promise<unknown>) => step({} as DbTx) } as never,
        { lock: jest.fn().mockResolvedValue(existing) } as never,
        { close } as never,
        { saveSeatState } as never,
        {} as never,
        {} as never,
        { lockUsageEvidence: jest.fn().mockResolvedValue(undefined) } as never,
        { evidenceFor: jest.fn().mockResolvedValue(app.evidence) } as never,
      );
      const run = {
        organizationId: 'organization',
        today,
        now,
        handingOver: new Set(['employee']),
        graceDays: 14,
        exemptions: new Map(),
        existing: new Map([['chain', { id: existing.id, group: existing.group }]]),
        tally: { run: { id: 'run' }, skip: jest.fn(), closed: tallyClosed },
      } as unknown as UsageRunContext;

      await service.assess(run, app, seat);
      return { close, tallyClosed };
    };

    const decided = await runCase({ id: 'rec-decided', group: 'G4', state: 'RECLAIM_DECIDED', pausedForLeave: false });
    expect(decided.close).not.toHaveBeenCalled();
    expect(decided.tallyClosed).not.toHaveBeenCalled();

    const leavePaused = await runCase({ id: 'rec-leave', group: 'G4', state: 'PAUSED', pausedForLeave: true });
    expect(leavePaused.close).not.toHaveBeenCalled();
    expect(leavePaused.tallyClosed).not.toHaveBeenCalled();

    const openUndecided = await runCase({ id: 'rec-open', group: 'G4', state: 'OPEN', pausedForLeave: false });
    expect(openUndecided.close).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'rec-open' }),
      'OUT_OF_SCOPE',
      { kind: 'SYSTEM' },
      now,
    );
    expect(openUndecided.tallyClosed).toHaveBeenCalledTimes(1);
  });
});
