import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicensingGhostSeatApi } from '../../licensing/public/licensing-ghost-seat.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { PersonnelApi } from '../../personnel/public/personnel.api';
import { GhostSeatRepo } from '../ghost-seat/ghost-seat.repo';
import { GhostSeatService } from '../ghost-seat/ghost-seat.service';
import { PAUSABLE_STATES } from '../ghost-seat/ghost-seat-state.policy';
import type { GhostSeatRecord } from '../ghost-seat/ghost-seat.types';
import { isOnLongLeave, resumeStepOf } from './decision-routing.policy';
import { DecisionRoutingService } from './decision-routing.service';
import type { FollowUpDay } from './decision.types';

const SYSTEM = { kind: 'SYSTEM' } as const;
const LEAVE = { cause: 'LONG_LEAVE' } as const;
const employeeIdsOf = (records: readonly GhostSeatRecord[]) => [
  ...new Set(records.flatMap((record) => record.employeeId ?? [])),
];
const canPause = (record: GhostSeatRecord) =>
  (record.group === 'G3' || record.group === 'G4') &&
  record.employeeId !== null &&
  PAUSABLE_STATES.includes(record.state);

@Injectable()
export class DecisionLeaveService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: GhostSeatRepo,
    private readonly seats: GhostSeatService,
    private readonly personnel: PersonnelApi,
    private readonly licensing: LicensingGhostSeatApi,
    private readonly organization: OrganizationReadApi,
    private readonly routing: DecisionRoutingService,
  ) {}

  async pause(day: FollowUpDay): Promise<number> {
    return this.pauseRecords(await this.repo.ofStates(day.organizationId, PAUSABLE_STATES), day.today, day.now);
  }

  async pauseIfOnLeave(ids: readonly string[], today: BusinessDate, now: Date): Promise<void> {
    await this.pauseRecords(await this.repo.findMany(ids), today, now, true);
  }

  private async pauseRecords(
    records: readonly GhostSeatRecord[],
    today: BusinessDate,
    now: Date,
    waitForLock = false,
  ): Promise<number> {
    const candidates = records.filter(canPause);
    if (candidates.length === 0) return 0;
    const leaves = await this.personnel.getLeaveIntervals(employeeIdsOf(candidates), today, today);
    const onLeave = new Set(leaves.filter((leave) => isOnLongLeave(leave, today)).map((leave) => leave.employeeId));
    let count = 0;
    for (const candidate of candidates) {
      if (!onLeave.has(candidate.employeeId ?? '')) continue;
      const changed = await this.runner.run(async (tx) => {
        const record = waitForLock
          ? await this.repo.lock(tx, candidate.id)
          : await this.repo.lockOrSkip(tx, candidate.id);
        if (!record || !canPause(record)) return false;
        await this.seats.transition(
          tx,
          record,
          'PAUSED',
          { pausedAt: now, pausedForLeave: true },
          'GHOST_SEAT.PAUSED',
          SYSTEM,
          LEAVE,
        );
        return true;
      });
      if (changed) count += 1;
    }
    return count;
  }

  async resume(day: FollowUpDay): Promise<number> {
    const candidates = (await this.repo.ofStates(day.organizationId, ['PAUSED'])).filter(
      (record) => record.pausedForLeave && record.employeeId !== null,
    );
    const employeeIds = employeeIdsOf(candidates);
    if (employeeIds.length === 0) return 0;
    const leaves = await this.personnel.getLeaveIntervals(employeeIds, day.today, day.today);
    const transfers = await this.personnel.getTransfersInOverlap(employeeIds, day.today);
    const handingOver = await this.personnel.getHandingOverCases(employeeIds);
    const blocked = new Set([
      ...leaves.filter((leave) => isOnLongLeave(leave, day.today)).map((leave) => leave.employeeId),
      ...transfers.map((transfer) => transfer.employeeId),
      ...handingOver.map((entry) => entry.employeeId),
    ]);
    const ready = candidates.filter((record) => !blocked.has(record.employeeId ?? ''));
    if (ready.length === 0) return 0;
    const seats = await this.licensing.listSeatsForRules({ asOf: day.today, employeeIds: employeeIdsOf(ready) });
    const openChains = new Set(seats.map((seat) => seat.chainRootId));
    let count = 0;
    for (const record of ready) {
      const changed = await this.runner.run((tx) => this.resumeOne(tx, record.id, openChains, day));
      if (changed) count += 1;
    }
    return count;
  }

  private async resumeOne(tx: DbTx, id: string, chains: ReadonlySet<string>, day: FollowUpDay): Promise<boolean> {
    const record = await this.repo.lockOrSkip(tx, id);
    if (!record || record.state !== 'PAUSED' || !record.pausedForLeave || record.employeeId === null) return false;
    const step = resumeStepOf({
      transferOver: true,
      seatStillOpen: record.seatChainId !== null && chains.has(record.seatChainId),
      tier: record.tier,
    });
    if (step.kind === 'SEAT_REVOKED') {
      await this.seats.close(tx, record, 'SEAT_ENDED', SYSTEM, day.now);
      return true;
    }
    if (step.kind === 'TO_OPEN') {
      await this.seats.transition(
        tx,
        record,
        'OPEN',
        {
          routedAt: null,
          decisionDueOn: null,
          overdueNoticedAt: null,
          deciderDepartmentId: null,
          pausedAt: null,
        },
        'GHOST_SEAT.RESUMED',
        SYSTEM,
        LEAVE,
      );
      return true;
    }
    if (step.kind !== 'TO_QUEUE') return false;
    const placement = await this.organization.getEmployeePlacement(record.employeeId, day.today, tx);
    if (!placement) return false;
    await this.routing.enterQueue(tx, record, day, {
      departmentId: placement.departmentId,
      returned: record.returnCount === 1,
      action: 'GHOST_SEAT.RESUMED',
      facts: LEAVE,
    });
    return true;
  }
}
