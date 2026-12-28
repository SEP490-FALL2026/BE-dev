import { Injectable } from '@nestjs/common';
import { addDays, fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import { seatHeldRange } from '../../../core/seat-month-cost';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { SeatInForce, SeatOfMonth, UnrequestedK1SeatInForce } from '../public/licensing-seat-month.types';
import { AssignmentChainRepo } from './assignment-chain.repo';

/** What is read of a seat of a K1 plan with no Request. */
const UNREQUESTED_K1_SEAT_COLUMNS = {
  id: true,
  planId: true,
  employeeId: true,
  kind: true,
  source: true,
  owningDepartmentId: true,
  predecessorId: true,
  validFrom: true,
  grantedOn: true,
  validUntil: true,
  billingAnchorOn: true,
  expectedEndDate: true,
} as const;

/** A date column as a business day, null when the column is empty. */
const optionalDay = (value: Date | null): BusinessDate | null => (value ? fromDateColumn(value) : null);

/**
 * What is read of the seats on subscriptions for the cost of a month (`SM-1`): a read that no write goes through (the writer of
 * `license_assignments` is `AssignmentRepo`; the request of a seat is read by the chain it was carried through, `AssignmentChainRepo`). A seat counts for the days it is in force (`seatHeldRange`), and a seat whose grant failed or was
 * cancelled never was.
 */
@Injectable()
export class AssignmentSeatMonthRepo {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chains: AssignmentChainRepo,
  ) {}

  async requestOfRecord(tx: DbTx, assignmentId: string): Promise<string | null> {
    return (await this.chains.grantsOfChains(tx, [assignmentId])).get(assignmentId)?.requestId ?? null;
  }

  async grantBeneficiaryOfRecord(tx: DbTx, assignmentId: string): Promise<string | null> {
    return (await this.chains.grantOfChain(tx, assignmentId))?.employeeId ?? null;
  }

  /** The plans that have a seat on a subscription (or on `subscriptionId`, when given) touching `[start, nextStart)`, in one statement. */
  async planIdsTouching(
    start: BusinessDate,
    nextStart: BusinessDate,
    tx?: DbTx,
    subscriptionId?: string,
  ): Promise<string[]> {
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: this.touching(start, nextStart, subscriptionId),
      select: { planId: true },
      distinct: ['planId'],
    });

    return rows.map((row) => row.planId);
  }

  /**
   * The seats of these plans on a subscription (or on `subscriptionId`, when given) that are in force on at least one day of `[start, nextStart)`, with the
   * request that asked for each.
   */
  async seatsOfPlans(
    planIds: readonly string[],
    start: BusinessDate,
    nextStart: BusinessDate,
    tx?: DbTx,
    subscriptionId?: string,
  ): Promise<SeatOfMonth[]> {
    const held = await this.loadHeldSeats(planIds, start, nextStart, tx, subscriptionId);

    return held.map(({ row, heldRange, request }) => ({
      assignmentId: row.id,
      subscriptionId: row.subscriptionId,
      planId: row.planId,
      employeeId: row.employeeId,
      kind: row.kind,
      owningDepartmentId: row.owningDepartmentId,
      heldFrom: heldRange.from,
      heldUntil: heldRange.until,
      requestId: request?.requestId ?? null,
      previousRequestId: request?.previousRequestId ?? null,
      renewedEnd: request?.renewedEnd ?? null,
      ...(row.roleRight ? { roleRight: true as const } : {}),
    }));
  }

  /**
   * The seats of these plans that are in force on `day` (`heldFrom <= day && (heldUntil === null || day < heldUntil)`),
   * with source, holder, owning department, and resolved chain request id.
   */
  async seatsInForceOfPlans(planIds: readonly string[], day: BusinessDate, tx?: DbTx): Promise<SeatInForce[]> {
    const held = await this.loadHeldSeats(planIds, day, addDays(day, 1), tx);

    return held.map(({ row, heldRange, request }) => ({
      assignmentId: row.id,
      subscriptionId: row.subscriptionId,
      planId: row.planId,
      requestId: request?.requestId ?? null,
      previousRequestId: request?.previousRequestId ?? null,
      renewedEnd: request?.renewedEnd ?? null,
      source: row.source,
      kind: row.kind,
      employeeId: row.employeeId,
      owningDepartmentId: row.owningDepartmentId,
      heldFrom: heldRange.from,
      heldUntil: heldRange.until,
      expectedEndOn: optionalDay(row.expectedEndDate),
      ...(row.roleRight ? { roleRight: true as const } : {}),
    }));
  }

  private async loadHeldSeats(
    planIds: readonly string[],
    start: BusinessDate,
    nextStart: BusinessDate,
    tx?: DbTx,
    subscriptionId?: string,
  ) {
    if (planIds.length === 0) return [];
    const db = tx ?? this.prisma;
    const rows = await db.licenseAssignment.findMany({
      where: { ...this.touching(start, nextStart, subscriptionId), planId: { in: [...planIds] } },
      select: {
        id: true,
        subscriptionId: true,
        planId: true,
        employeeId: true,
        kind: true,
        source: true,
        roleRight: true,
        owningDepartmentId: true,
        predecessorId: true,
        validFrom: true,
        grantedOn: true,
        validUntil: true,
        expectedEndDate: true,
      },
      orderBy: [{ subscriptionId: 'asc' }, { id: 'asc' }],
    });
    // A renewal owns the record it continued. Its predecessor request may still fund the boundary month.
    const requestOf = await this.chains.grantsOfChains(
      db,
      rows.map((row) => row.id),
    );

    return rows.flatMap((row) => {
      const held = seatHeldRange({
        validFrom: fromDateColumn(row.validFrom),
        grantedOn: row.grantedOn ? fromDateColumn(row.grantedOn) : null,
        validUntil: row.validUntil ? fromDateColumn(row.validUntil) : null,
        // An initial seat starts at grant completion. A renewed seat starts when its record takes over.
        needsGrant: row.source === 'REQUEST' && row.predecessorId === null,
      });
      if (!held || row.subscriptionId === null) return [];
      if (held.from >= nextStart || (held.until !== null && held.until <= start)) return [];

      return [
        {
          row: { ...row, subscriptionId: row.subscriptionId },
          heldRange: held,
          request: requestOf.get(row.id),
        },
      ];
    });
  }

  /** Plan ids of active standalone (subscriptionless) assignments on `day`. */
  async standalonePlanIdsOn(day: BusinessDate, tx?: DbTx): Promise<string[]> {
    const nextDay = addDays(day, 1);
    const rows = await (tx ?? this.prisma).licenseAssignment.findMany({
      where: {
        subscriptionId: null,
        failedAt: null,
        cancelledAt: null,
        validFrom: { lt: toDateColumn(nextDay) },
        OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
      },
      select: { planId: true },
      distinct: ['planId'],
    });

    return rows.map((row) => row.planId);
  }

  /** Active standalone K1 seats on `day` that have no Request in their chain (`K-A2`). */
  async unrequestedK1SeatsInForceOfPlans(
    planIds: readonly string[],
    day: BusinessDate,
    tx?: DbTx,
  ): Promise<Omit<UnrequestedK1SeatInForce, 'referenceMonthlyPriceMinor'>[]> {
    if (planIds.length === 0) return [];
    const db = tx ?? this.prisma;
    const nextDay = addDays(day, 1);
    const rows = await db.licenseAssignment.findMany({
      where: {
        subscriptionId: null,
        planId: { in: [...planIds] },
        failedAt: null,
        cancelledAt: null,
        validFrom: { lt: toDateColumn(nextDay) },
        OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(day) } }],
      },
      select: UNREQUESTED_K1_SEAT_COLUMNS,
      orderBy: [{ planId: 'asc' }, { id: 'asc' }],
    });
    const requestOf = await this.chains.grantsOfChains(
      db,
      rows.map((row) => row.id),
    );

    return rows.flatMap((row) => {
      if (requestOf.has(row.id)) return [];
      const held = seatHeldRange({
        validFrom: fromDateColumn(row.validFrom),
        grantedOn: row.grantedOn ? fromDateColumn(row.grantedOn) : null,
        validUntil: row.validUntil ? fromDateColumn(row.validUntil) : null,
        needsGrant: row.source === 'REQUEST' && row.predecessorId === null,
      });
      if (!held || held.from > day || (held.until !== null && day >= held.until)) return [];

      return [
        {
          assignmentId: row.id,
          planId: row.planId,
          source: row.source,
          kind: row.kind,
          employeeId: row.employeeId,
          owningDepartmentId: row.owningDepartmentId,
          heldFrom: held.from,
          heldUntil: held.until,
          expectedEndOn: optionalDay(row.expectedEndDate),
          billingAnchorOn: optionalDay(row.billingAnchorOn),
        },
      ];
    });
  }

  /** The seats on a subscription whose period reaches into the month, grants that failed or were cancelled left out (the days are checked after). */
  private touching(start: BusinessDate, nextStart: BusinessDate, subscriptionId?: string) {
    return {
      subscriptionId: subscriptionId ?? { not: null },
      failedAt: null,
      cancelledAt: null,
      validFrom: { lt: toDateColumn(nextStart) },
      OR: [{ validUntil: null }, { validUntil: { gt: toDateColumn(start) } }],
    };
  }
}
