import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { EmergencySeatCarryInput } from '../../public/subscription-period.types';
import type { WorkspaceEmergencySeatLine } from '../workspace.types';
import { selectedEmergencySeat } from './emergency-seat.policy';
import { EmergencySeatRepo } from './emergency-seat.repo';
import { EmergencySeatWriter, type EmergencyChangeInput } from './emergency-seat-writer.service';
import { EmergencySeatRenewalService } from './emergency-seat-renewal.service';

@Injectable()
export class WorkspaceEmergencySeatService {
  constructor(
    private readonly writer: EmergencySeatWriter,
    private readonly repo: EmergencySeatRepo,
    private readonly renewal: EmergencySeatRenewalService,
  ) {}

  applyChange(tx: DbTx, input: EmergencyChangeInput) {
    return this.writer.applyChange(tx, input);
  }

  carryToNextPeriod(tx: DbTx, input: EmergencySeatCarryInput): Promise<void> {
    return this.renewal.carryToNextPeriod(tx, input);
  }

  releaseResumableSeatsOfMovedLines(tx: DbTx, lineIds: readonly string[]): Promise<void> {
    return this.renewal.releaseResumableSeatsOfMovedLines(tx, lineIds);
  }

  endForLines(
    tx: DbTx,
    ends: readonly { lineId: string; endOn: BusinessDate }[],
    reason: 'LINE_CLOSED' | 'WORKSPACE_CHANGED',
  ): Promise<void> {
    return this.renewal.endForLines(tx, ends, reason);
  }

  async viewsOf(
    workspaceIds: readonly string[],
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<ReadonlyMap<string, WorkspaceEmergencySeatLine>> {
    const views = new Map<string, WorkspaceEmergencySeatLine>();
    if (workspaceIds.length === 0) return views;
    const intervals = await this.repo.currentOf(workspaceIds, today, tx);
    const groups = new Map<string, typeof intervals>();
    for (const interval of intervals) {
      const group = groups.get(interval.workspaceId);
      if (group) group.push(interval);
      else groups.set(interval.workspaceId, [interval]);
    }
    for (const [workspaceId, seats] of groups) {
      const selected = selectedEmergencySeat(seats, today);
      if (!selected) continue;
      let until = selected.validUntil;
      for (const seat of seats.slice(seats.indexOf(selected) + 1)) {
        if (until !== seat.validFrom) break;
        until = seat.validUntil;
      }
      views.set(workspaceId, {
        id: selected.subscriptionLineId,
        subscriptionId: selected.subscriptionId,
        planId: selected.planId,
        planName: selected.planName,
        occupiedFrom: selected.validFrom,
        occupiedThrough: until === null ? null : addDays(until, -1),
      });
    }
    return views;
  }
}
