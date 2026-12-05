import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { LicensingGhostSeatApi } from '../../licensing/public/licensing-ghost-seat.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { PersonnelApi } from '../../personnel/public/personnel.api';
import type { GhostSeatRepo } from '../ghost-seat/ghost-seat.repo';
import type { GhostSeatService } from '../ghost-seat/ghost-seat.service';
import type { GhostSeatRecord } from '../ghost-seat/ghost-seat.types';
import { DecisionLeaveService } from './decision-leave.service';
import type { DecisionRoutingService } from './decision-routing.service';
import type { FollowUpDay } from './decision.types';

const day: FollowUpDay = {
  organizationId: 'org',
  today: '2026-12-04',
  now: new Date('2026-12-04'),
  workingDays: 5,
  nonWorking: new Set(),
};
const record = (id: string, patch: Partial<GhostSeatRecord> = {}): GhostSeatRecord =>
  ({
    id,
    employeeId: id,
    group: 'G4',
    state: 'OPEN',
    tier: 'REVIEW',
    seatChainId: id,
    returnCount: 0,
    pausedForLeave: false,
    ...patch,
  }) as GhostSeatRecord;

function setup(records: GhostSeatRecord[]) {
  const tx = {};
  const runner = { run: (fn: (value: object) => unknown) => fn(tx) };
  const repo = {
    ofStates: jest.fn().mockResolvedValue(records),
    findMany: jest.fn().mockResolvedValue(records),
    lock: jest.fn((_tx: object, id: string) => records.find((row) => row.id === id)),
    lockOrSkip: jest.fn((_tx: object, id: string) => records.find((row) => row.id === id)),
  };
  const seats = { transition: jest.fn(), close: jest.fn() };
  const personnel = {
    getLeaveIntervals: jest.fn().mockResolvedValue([]),
    getTransfersInOverlap: jest.fn().mockResolvedValue([]),
    getHandingOverCases: jest.fn().mockResolvedValue([]),
  };
  const licensing = { listSeatsForRules: jest.fn().mockResolvedValue([]) };
  const organization = { getEmployeePlacement: jest.fn().mockResolvedValue({ departmentId: 'now' }) };
  const routing = { enterQueue: jest.fn() };
  const leave = new DecisionLeaveService(
    runner as unknown as TransactionRunner,
    repo as unknown as GhostSeatRepo,
    seats as unknown as GhostSeatService,
    personnel as unknown as PersonnelApi,
    licensing as unknown as LicensingGhostSeatApi,
    organization as unknown as OrganizationReadApi,
    routing as unknown as DecisionRoutingService,
  );
  return { leave, personnel, licensing, repo, routing, seats, tx };
}

describe('DecisionLeaveService', () => {
  it('waits for the recommendation lock when checking leave before a decision', async () => {
    const awaiting = record('awaiting', { state: 'AWAITING_DECISION' });
    const h = setup([awaiting]);
    h.personnel.getLeaveIntervals.mockResolvedValue([{ employeeId: awaiting.id, startedOn: day.today, endedOn: null }]);
    await h.leave.pauseIfOnLeave([awaiting.id], day.today, day.now);
    expect(h.repo.lock).toHaveBeenCalledWith(h.tx, awaiting.id);
    expect(h.repo.lockOrSkip).not.toHaveBeenCalled();
    expect(h.seats.transition).toHaveBeenCalledWith(
      h.tx,
      awaiting,
      'PAUSED',
      { pausedAt: day.now, pausedForLeave: true },
      'GHOST_SEAT.PAUSED',
      { kind: 'SYSTEM' },
      { cause: 'LONG_LEAVE' },
    );
  });

  it('pauses only undecided G3/G4 recommendations of people on leave today', async () => {
    const active = record('active');
    const ended = record('ended');
    const decided = record('decided', { state: 'RECLAIM_DECIDED' });
    const paused = record('paused', { state: 'PAUSED' });
    const h = setup([active, ended, decided, paused]);
    h.personnel.getLeaveIntervals.mockResolvedValue([
      { employeeId: 'active', startedOn: day.today, endedOn: null },
      { employeeId: 'ended', startedOn: '2026-12-03', endedOn: day.today },
    ]);
    expect(await h.leave.pause(day)).toBe(1);
    expect(h.seats.transition).toHaveBeenCalledWith(
      h.tx,
      active,
      'PAUSED',
      { pausedAt: day.now, pausedForLeave: true },
      'GHOST_SEAT.PAUSED',
      { kind: 'SYSTEM' },
      { cause: 'LONG_LEAVE' },
    );
  });

  it('reopens a monitor, routes a review, and closes a seat that ended after leave', async () => {
    const patch = { state: 'PAUSED', pausedForLeave: true } as const;
    const monitor = record('monitor', { ...patch, tier: 'MONITOR' });
    const review = record('review', { ...patch, returnCount: 1 });
    const ended = record('ended', patch);
    const transferring = record('transferring', patch);
    const handingOver = record('handingOver', patch);
    const h = setup([monitor, review, ended, transferring, handingOver]);
    h.licensing.listSeatsForRules.mockResolvedValue([{ chainRootId: 'monitor' }, { chainRootId: 'review' }]);
    h.personnel.getTransfersInOverlap.mockResolvedValue([{ employeeId: 'transferring' }]);
    h.personnel.getHandingOverCases.mockResolvedValue([{ employeeId: 'handingOver' }]);
    expect(await h.leave.resume(day)).toBe(3);
    expect(h.seats.transition).toHaveBeenCalledTimes(1);
    expect(h.seats.transition).toHaveBeenCalledWith(
      h.tx,
      monitor,
      'OPEN',
      expect.objectContaining({ pausedAt: null }),
      'GHOST_SEAT.RESUMED',
      { kind: 'SYSTEM' },
      { cause: 'LONG_LEAVE' },
    );
    expect(h.routing.enterQueue).toHaveBeenCalledWith(h.tx, review, day, {
      departmentId: 'now',
      returned: true,
      action: 'GHOST_SEAT.RESUMED',
      facts: { cause: 'LONG_LEAVE' },
    });
    expect(h.seats.close).toHaveBeenCalledWith(h.tx, ended, 'SEAT_ENDED', { kind: 'SYSTEM' }, day.now);
  });

  it('M43: does not pause G1 or G2 recommendations of people on leave while pausing G3 and G4', async () => {
    const g1 = record('g1', { group: 'G1' });
    const g2 = record('g2', { group: 'G2' });
    const g3 = record('g3', { group: 'G3' });
    const g4 = record('g4', { group: 'G4' });
    const h = setup([g1, g2, g3, g4]);
    h.personnel.getLeaveIntervals.mockResolvedValue([
      { employeeId: 'g1', startedOn: day.today, endedOn: null },
      { employeeId: 'g2', startedOn: day.today, endedOn: null },
      { employeeId: 'g3', startedOn: day.today, endedOn: null },
      { employeeId: 'g4', startedOn: day.today, endedOn: null },
    ]);

    expect(await h.leave.pause(day)).toBe(2);
    expect(h.seats.transition).toHaveBeenCalledTimes(2);
    expect(h.seats.transition.mock.calls.map((call: unknown[]) => (call[1] as GhostSeatRecord).id)).toEqual([
      'g3',
      'g4',
    ]);

    h.seats.transition.mockClear();
    await h.leave.pauseIfOnLeave(['g1', 'g2', 'g3', 'g4'], day.today, day.now);
    expect(h.seats.transition.mock.calls.map((call: unknown[]) => (call[1] as GhostSeatRecord).id)).toEqual([
      'g3',
      'g4',
    ]);
  });
});
