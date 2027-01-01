import type { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { LicensingGhostSeatApi } from '../../../licensing/public/licensing-ghost-seat.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { PersonnelApi } from '../../../personnel/public/personnel.api';
import type { GhostSeatRepo } from '../../ghost-seat/ghost-seat.repo';
import type { GhostSeatService } from '../../ghost-seat/ghost-seat.service';
import type { GhostSeatRecord } from '../../ghost-seat/ghost-seat.types';
import type { DecisionRoutingService } from '../decision-routing.service';
import { DecisionTransferService } from '../decision-transfer.service';
import type { FollowUpDay } from '../decision.types';

const day: FollowUpDay = {
  organizationId: 'org',
  today: '2026-12-04',
  now: new Date('2026-12-04T03:00:00.000Z'),
  workingDays: 5,
  nonWorking: new Set(),
};
const paused = {
  id: 'recommendation',
  employeeId: 'holder',
  seatChainId: 'chain',
  state: 'PAUSED',
  tier: 'REVIEW',
  pauseTransferId: 'transfer',
  pausedForLeave: false,
} as GhostSeatRecord;

function setup(locked: GhostSeatRecord = paused) {
  const tx = {};
  const repo = {
    ofStates: jest.fn().mockResolvedValue([paused]),
    lockOrSkip: jest.fn().mockResolvedValue(locked),
    update: jest.fn(),
  };
  const ghostSeats = { close: jest.fn() };
  const personnel = {
    getTransfersByIds: jest.fn().mockResolvedValue([{ transferId: 'transfer', status: 'CANCELLED', closedAt: null }]),
    getLeaveIntervals: jest.fn().mockResolvedValue([{ startedOn: '2026-12-03', endedOn: null }]),
  };
  const organization = { getEmployeePlacement: jest.fn().mockResolvedValue({ departmentId: 'fresh' }) };
  const routing = { enterQueue: jest.fn() };
  const service = new DecisionTransferService(
    { run: (fn: (scope: object) => unknown) => Promise.resolve(fn(tx)) } as unknown as TransactionRunner,
    repo as unknown as GhostSeatRepo,
    ghostSeats as unknown as GhostSeatService,
    personnel as unknown as PersonnelApi,
    { listSeatsForRules: jest.fn().mockResolvedValue([{ chainRootId: 'chain' }]) } as unknown as LicensingGhostSeatApi,
    organization as unknown as OrganizationReadApi,
    routing as unknown as DecisionRoutingService,
  );
  return { tx, repo, personnel, routing, service };
}

describe('DecisionTransferService resume', () => {
  it('M56/M58 transfers the pause to ongoing long leave and keeps the recommendation out of the queue', async () => {
    const { tx, repo, routing, service } = setup();
    await expect(service.resume(day)).resolves.toBe(1);
    expect(repo.update).toHaveBeenCalledWith(tx, paused.id, { pauseTransferId: null, pausedForLeave: true });
    expect(routing.enterQueue).not.toHaveBeenCalled();
  });

  it.each([
    ['M57 a transfer pause already replaced with a leave pause', { pauseTransferId: null, pausedForLeave: true }],
    ['M62 a recommendation already moved out of PAUSED', { state: 'OPEN' }],
  ] as const)('skips %s after taking the lock', async (_case, patch) => {
    const { repo, personnel, routing, service } = setup({ ...paused, ...patch });
    await expect(service.resume(day)).resolves.toBe(0);
    expect(repo.lockOrSkip).toHaveBeenCalled();
    expect(personnel.getLeaveIntervals).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
    expect(routing.enterQueue).not.toHaveBeenCalled();
  });
});
