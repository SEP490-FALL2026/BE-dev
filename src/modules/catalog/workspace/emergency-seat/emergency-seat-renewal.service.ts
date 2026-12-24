import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { EmergencySeatEndReason } from '../../../../generated/prisma/enums';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../../audit/public/audit.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { catalogAuditEvent } from '../../catalog-audit-event.mapper';
import { EmergencySeatCarryRefusedError } from '../../public/subscription-period.errors';
import type { CarrySeat, EmergencySeatCarryInput } from '../../public/subscription-period.types';
import { EmergencySeatRepo } from './emergency-seat.repo';

type Seat = Awaited<ReturnType<EmergencySeatRepo['lockSeatsOfLines']>>[number];
type SeatEnded = 'NO_NEXT_LINE' | 'LINE_CLOSED' | 'WORKSPACE_CHANGED';

const firstDayOf = (seat: Seat, start: BusinessDate): BusinessDate => (seat.validFrom > start ? seat.validFrom : start);

function assertFits(
  planId: string,
  quantity: number,
  start: BusinessDate,
  intervals: readonly Seat[],
  rights: readonly CarrySeat[],
): void {
  const relevant = rights.filter((seat) => seat.planId === planId);
  const days = [
    ...new Set([start, ...relevant.map((seat) => seat.from), ...intervals.map((seat) => firstDayOf(seat, start))]),
  ].sort();
  for (const day of days) {
    const held = relevant.filter(
      (seat) => seat.from <= day && (seat.untilExclusive === null || seat.untilExclusive > day),
    ).length;
    const reserved = intervals.filter(
      (seat) => firstDayOf(seat, start) <= day && (seat.validUntil === null || seat.validUntil > day),
    ).length;
    if (held + reserved > quantity)
      throw new EmergencySeatCarryRefusedError(planId, held + reserved, quantity, reserved);
  }
}

@Injectable()
export class EmergencySeatRenewalService {
  constructor(
    private readonly repo: EmergencySeatRepo,
    private readonly audit: AuditApi,
    private readonly notifications: NotificationsApi,
  ) {}

  async carryToNextPeriod(tx: DbTx, input: EmergencySeatCarryInput): Promise<void> {
    const { currentWorkspaceSeats, resumableIds } = await this.prepareCarry(tx, input);
    if (currentWorkspaceSeats.length === 0) return;
    const next = input.nextStatus === 'ACTIVE' ? input.nextLines : [];
    const byOld = new Map(next.map((line) => [line.renewedFromLineId, line]));
    for (const line of next) {
      const seats = currentWorkspaceSeats.filter((seat) => seat.subscriptionLineId === line.renewedFromLineId);
      if (seats.length > 0) assertFits(line.planId, line.quantity, input.startDate, seats, input.carrySeats);
    }

    for (const seat of currentWorkspaceSeats) {
      const destination = byOld.get(seat.subscriptionLineId);
      const line = destination ? await this.repo.line(tx, destination.lineId) : null;
      if (destination && !line) throw new Error('The renewed emergency seat line disappeared');
      if (!line) {
        if (!resumableIds.has(seat.id)) await this.endAndNotify(tx, seat, input.startDate, 'NO_NEXT_LINE');
        continue;
      }
      await this.repo.end(tx, [seat.id], input.startDate, 'MOVED_TO_NEXT_PERIOD');
      await this.repo.insertCarried(tx, seat, line, firstDayOf(seat, input.startDate));
      await this.changed(tx, seat, input.startDate, 'MOVED_TO_NEXT_PERIOD', line.id);
    }
  }

  private async prepareCarry(tx: DbTx, input: EmergencySeatCarryInput) {
    const resumable = await this.repo.resumableSeats({ lineIds: input.previousLineIds }, tx);
    const resumableIds = new Set(resumable.map((seat) => seat.id));
    const intervals = await this.repo.lockSeatsOfLines(tx, input.previousLineIds, input.startDate, [...resumableIds]);
    const currentWorkspaceSeats: Seat[] = [];
    for (const seat of intervals) {
      if (seat.workspaceId === seat.line.workspaceId) {
        currentWorkspaceSeats.push(
          resumableIds.has(seat.id) ? { ...seat, validUntil: null, endReason: null, endedAt: null } : seat,
        );
      } else await this.repo.end(tx, [seat.id], input.startDate, 'WORKSPACE_CHANGED');
    }
    return { currentWorkspaceSeats, resumableIds };
  }

  async releaseResumableSeatsOfMovedLines(tx: DbTx, lineIds: readonly string[]): Promise<void> {
    const resumable = await this.repo.resumableSeats({ lineIds }, tx);
    for (const seat of resumable) await this.repo.insertReleaseMark(tx, seat, 'WORKSPACE_CHANGED');
  }

  async endForLines(
    tx: DbTx,
    ends: readonly { lineId: string; endOn: BusinessDate }[],
    reason: 'LINE_CLOSED' | 'WORKSPACE_CHANGED',
  ) {
    if (ends.length === 0) return;
    const byLine = new Map(ends.map((end) => [end.lineId, end.endOn]));
    const earliest = ends.map((end) => end.endOn).sort()[0];
    const seats = await this.repo.lockSeatsOfLines(tx, [...byLine.keys()], earliest);
    for (const seat of seats) {
      const day = byLine.get(seat.subscriptionLineId);
      if (day && (seat.validUntil === null || seat.validUntil > day)) await this.endAndNotify(tx, seat, day, reason);
    }
  }

  private async endAndNotify(tx: DbTx, seat: Seat, day: BusinessDate, reason: SeatEnded): Promise<void> {
    await this.repo.end(tx, [seat.id], day, reason);
    await this.changed(tx, seat, day, reason, null);
    const recipient = seat.workspace.responsibleItAdminEmployeeId;
    if (recipient === null) return;
    await this.notifications.notifyInApp(tx, {
      organizationId: seat.organizationId,
      recipientEmployeeId: recipient,
      code: 'WORKSPACE_EMERGENCY_SEAT_ENDED',
      subject: { type: 'WORKSPACE', id: seat.workspaceId },
      params: {
        workspaceId: seat.workspaceId,
        planId: seat.planId,
        applicationId: seat.line.plan.applicationId,
        endOn: day,
        endReason: reason,
      },
      eventKey: seat.id,
    });
  }

  private async changed(
    tx: DbTx,
    seat: Seat,
    day: BusinessDate,
    reason: EmergencySeatEndReason,
    toLineId: string | null,
  ): Promise<void> {
    await this.audit.record(
      tx,
      catalogAuditEvent(
        { systemCorrelationId: seat.id },
        seat.organizationId,
        'WORKSPACE.EMERGENCY_SEAT_CHANGED',
        'Workspace',
        seat.workspaceId,
        null,
        { fromLineId: seat.subscriptionLineId, toLineId, endReason: reason, onDate: day },
      ),
    );
  }
}
