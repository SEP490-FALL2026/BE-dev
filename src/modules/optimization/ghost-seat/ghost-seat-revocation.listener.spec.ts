import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { LicensingGhostSeatApi } from '../../licensing/public/licensing-ghost-seat.api';
import type { RuleSeat } from '../../licensing/public/licensing-ghost-seat.types';
import { RevocationListeners, type RevocationEvent } from '../../licensing/public/licensing.extension-points';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { RECLAIM_REFERENCE_KIND } from '../board/board-reclaim.service';
import { GhostSeatRevocationListener } from './ghost-seat-revocation.listener';
import type { GhostSeatRepo } from './ghost-seat.repo';
import type { GhostSeatService } from './ghost-seat.service';
import type { GhostSeatRecord } from './ghost-seat.types';

const TX = { marker: 'tx' } as unknown as DbTx;
const NOW = new Date('2026-12-03T05:00:00Z');
const TODAY = '2026-12-03';
const ACTOR: AuthenticatedPrincipal = {
  subject: 'user-it',
  appUserId: 'user-it',
  employeeId: 'employee-it',
  sessionId: 'session-it',
  roles: ['IT_ADMIN'],
  directRoles: ['IT_ADMIN'],
};
const TASK = {
  id: 'task-1',
  assignmentId: 'assignment-1',
  employeeId: 'employee-1',
  planId: 'plan-1',
  status: 'QUEUED',
} as const;
const RECORD = {
  id: 'recommendation-1',
  group: 'G2',
  state: 'OPEN',
  seatChainId: 'chain-1',
  revocationTaskId: null,
} as GhostSeatRecord;
const SEAT = { assignmentId: TASK.assignmentId, chainRootId: 'chain-1' } as RuleSeat;

const opened = (overrides: Partial<Extract<RevocationEvent, { moment: 'OPENED' }>> = {}): RevocationEvent => ({
  moment: 'OPENED',
  task: TASK,
  reasons: [],
  context: {},
  actor: ACTOR,
  now: NOW,
  ...overrides,
});

function build() {
  const lockUnclosedG2OfChain = jest.fn().mockResolvedValue([RECORD]);
  const lockUnclosedOfTask = jest.fn().mockResolvedValue([RECORD]);
  const markReclaimDecided = jest.fn().mockResolvedValue(undefined);
  const settle = jest.fn().mockResolvedValue(undefined);
  const listSeatsForRules = jest.fn().mockResolvedValue([SEAT]);
  const getRevocationTaskStatuses = jest.fn().mockResolvedValue(new Map([[TASK.id, { referencedIds: [RECORD.id] }]]));
  const businessToday = jest.fn().mockResolvedValue(TODAY);
  const events = new RevocationListeners();
  const listener = new GhostSeatRevocationListener(
    { lockUnclosedG2OfChain, lockUnclosedOfTask } as unknown as GhostSeatRepo,
    { markReclaimDecided, settle } as unknown as GhostSeatService,
    { listSeatsForRules, getRevocationTaskStatuses } as unknown as LicensingGhostSeatApi,
    { businessToday } as unknown as OrganizationReadApi,
    events,
  );
  listener.onModuleInit();

  return {
    events,
    lockUnclosedG2OfChain,
    lockUnclosedOfTask,
    markReclaimDecided,
    settle,
    listSeatsForRules,
    getRevocationTaskStatuses,
    businessToday,
  };
}

describe('GhostSeatRevocationListener', () => {
  it('registers the listener on module init', () => {
    expect(build().events.names()).toEqual(['optimization.ghost-seat']);
    expect(GhostSeatRevocationListener.binds).toEqual([RevocationListeners]);
  });

  it('OPENED attaches the unlinked G2 of the exact assignment chain using the event actor and transaction', async () => {
    const ctx = build();
    ctx.listSeatsForRules.mockResolvedValue([{ assignmentId: 'other-seat', chainRootId: 'other-chain' }, SEAT]);

    await ctx.events.emit(TX, opened());

    expect(ctx.businessToday).toHaveBeenCalledWith(NOW, TX);
    expect(ctx.listSeatsForRules).toHaveBeenCalledWith({ asOf: TODAY, employeeIds: [TASK.employeeId] }, TX);
    expect(ctx.lockUnclosedG2OfChain).toHaveBeenCalledWith(TX, SEAT.chainRootId);
    expect(ctx.markReclaimDecided).toHaveBeenCalledTimes(1);
    expect(ctx.markReclaimDecided).toHaveBeenCalledWith(TX, RECORD, TASK.id, { kind: 'USER', principal: ACTOR });
    expect(ctx.lockUnclosedOfTask).not.toHaveBeenCalled();
    expect(ctx.settle).not.toHaveBeenCalled();
  });

  it('OPENED audits a task opened by the system as SYSTEM', async () => {
    const ctx = build();

    await ctx.events.emit(TX, opened({ actor: null }));

    expect(ctx.markReclaimDecided).toHaveBeenCalledWith(TX, RECORD, TASK.id, { kind: 'SYSTEM' });
  });

  it('OPENED leaves a recommendation referenced by board reclaim to its existing caller', async () => {
    const ctx = build();

    await ctx.events.emit(
      TX,
      opened({
        reasons: [
          {
            source: 'ABRUPT_DEPARTURE',
            decidedByEmployeeId: ACTOR.employeeId,
            decidedRole: 'IT_ADMIN_G2',
            referenceKind: RECLAIM_REFERENCE_KIND,
            referenceId: RECORD.id,
          },
        ],
      }),
    );

    expect(ctx.markReclaimDecided).not.toHaveBeenCalled();
    expect(ctx.settle).not.toHaveBeenCalled();
  });

  it('OPENED does not exclude a different reference kind that has the same id', async () => {
    const ctx = build();

    await ctx.events.emit(
      TX,
      opened({
        reasons: [
          {
            source: 'DEPARTURE',
            decidedByEmployeeId: null,
            decidedRole: 'OFFBOARDING_PROCESS',
            referenceKind: 'OFFBOARDING_CASE',
            referenceId: RECORD.id,
          },
        ],
      }),
    );

    expect(ctx.markReclaimDecided).toHaveBeenCalledTimes(1);
  });

  it('OPENED skips an assignment absent from the holder seats without touching another chain', async () => {
    const ctx = build();
    ctx.listSeatsForRules.mockResolvedValue([{ assignmentId: 'other-seat', chainRootId: 'other-chain' }]);

    await ctx.events.emit(TX, opened());

    expect(ctx.lockUnclosedG2OfChain).not.toHaveBeenCalled();
    expect(ctx.markReclaimDecided).not.toHaveBeenCalled();
  });

  it('OPENED changes nothing when the chain has no lockable unlinked G2', async () => {
    const ctx = build();
    ctx.lockUnclosedG2OfChain.mockResolvedValue([]);

    await ctx.events.emit(TX, opened());

    expect(ctx.markReclaimDecided).not.toHaveBeenCalled();
  });

  it('AFTER_WORK still ignores a claim that has not completed', async () => {
    const ctx = build();

    await ctx.events.emit(TX, {
      moment: 'AFTER_WORK',
      task: { ...TASK, status: 'IN_PROGRESS' },
      actor: ACTOR,
      now: NOW,
    });

    expect(ctx.lockUnclosedOfTask).not.toHaveBeenCalled();
    expect(ctx.lockUnclosedG2OfChain).not.toHaveBeenCalled();
    expect(ctx.settle).not.toHaveBeenCalled();
  });

  it('AFTER_WORK settles a completed task using seat and reason facts as before', async () => {
    const ctx = build();

    await ctx.events.emit(TX, { moment: 'AFTER_WORK', task: { ...TASK, status: 'COMPLETED' }, actor: ACTOR, now: NOW });

    expect(ctx.settle).toHaveBeenCalledWith(
      TX,
      RECORD,
      { seatStillOpen: true, task: { status: 'COMPLETED', referencesRecommendation: true } },
      { kind: 'USER', principal: ACTOR },
      NOW,
    );
    expect(ctx.markReclaimDecided).not.toHaveBeenCalled();
  });

  it('CLOSED_FAILED still settles G2/G3/G4 and excludes G1', async () => {
    const ctx = build();
    const records = ['G1', 'G2', 'G3', 'G4'].map((group) => ({ ...RECORD, group }));
    ctx.lockUnclosedOfTask.mockResolvedValue(records);

    await ctx.events.emit(TX, {
      moment: 'CLOSED_FAILED',
      task: { ...TASK, status: 'CLOSED_FAILED' },
      closeReason: 'could not remove',
      actor: ACTOR,
      now: NOW,
    });

    expect(ctx.settle).toHaveBeenCalledTimes(3);
    for (const record of records.slice(1))
      expect(ctx.settle).toHaveBeenCalledWith(
        TX,
        record,
        { seatStillOpen: true, task: { status: 'CLOSED_FAILED', referencesRecommendation: true } },
        { kind: 'USER', principal: ACTOR },
        NOW,
      );
    expect(ctx.markReclaimDecided).not.toHaveBeenCalled();
  });

  it('still ignores BEFORE_WORK and REASON_WITHDRAWN', async () => {
    const ctx = build();

    await ctx.events.emit(TX, { moment: 'BEFORE_WORK', task: TASK, now: NOW });
    await ctx.events.emit(TX, {
      moment: 'REASON_WITHDRAWN',
      task: TASK,
      now: NOW,
      actor: ACTOR,
      withdrawn: {
        source: 'DEPARTURE',
        decidedByEmployeeId: null,
        decidedRole: 'OFFBOARDING_PROCESS',
        referenceKind: 'OFFBOARDING_CASE',
        referenceId: 'case-1',
      },
      remaining: [],
      cancelled: true,
    });

    expect(ctx.lockUnclosedOfTask).not.toHaveBeenCalled();
    expect(ctx.lockUnclosedG2OfChain).not.toHaveBeenCalled();
  });
});
