import { Injectable } from '@nestjs/common';
import { monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import type { SubscriptionLineRecord } from '../../catalog/public/seat-ledger.api';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { SeatOfMonth } from '../../licensing/public/licensing-seat-month.types';
import { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import type { LockedCommitmentOfRequest } from '../budget/commitment.repo';
import { lineMonthPrice } from '../shared-pool-line/line-month-price.policy';
import type { SeatToCharge } from './seat-month-plan.policy';
import type { PlacementPeriod } from './seat-month.types';

/**
 * What the charge of one subscription reads about its seats (`SM-1`): the seats of the subscription in force on some day of the month, and where the holders
 * were placed over the month. Both are read in the transaction of the charge, after the lock of the month of the subscription, never before it.
 */
@Injectable()
export class SeatMonthSeatFactsService {
  constructor(
    private readonly licensing: LicensingSeatMonthApi,
    private readonly history: OrganizationHistoryApi,
    private readonly pricing: CatalogPricingApi,
  ) {}

  /** The seats of the subscription in force on at least one day of the month, read in `tx`. */
  read(tx: DbTx, month: BusinessDate, subscriptionId: string): Promise<SeatOfMonth[]> {
    return this.licensing.getSeatsOfMonth(month, tx, subscriptionId);
  }

  async linePricesOfMonth(
    tx: DbTx,
    lines: readonly SubscriptionLineRecord[],
    month: BusinessDate,
  ): Promise<Map<string, bigint | null> | undefined> {
    if (lines.length === 0) return undefined;
    const prices = await this.pricing.pricesOfMonth(
      lines.map((line) => line.id),
      month,
      tx,
    );

    return new Map(lines.map((line) => [line.planId, lineMonthPrice(line, prices)]));
  }

  /** The seats with where their holders were placed over the month, their line price (`B2-R7`), and the commitment behind each. */
  async toCharge(
    tx: DbTx,
    month: BusinessDate,
    seats: readonly SeatOfMonth[],
    commitmentOf: ReadonlyMap<string, LockedCommitmentOfRequest>,
    monthlySliceByCommitment: ReadonlyMap<string, bigint | null>,
    linePriceByPlan?: ReadonlyMap<string, bigint | null>,
  ): Promise<SeatToCharge[]> {
    // Role-right seats are borne by the shared-pool line, never charged as department seat-months (`D16-AL`).
    const chargeable = seats.filter((seat) => !seat.roleRight);
    if (chargeable.length === 0) return [];
    const { start, nextStart } = monthBoundsOf(month);
    const spans = await this.history.getPlacementsBetween(
      [...new Set(chargeable.map((seat) => seat.employeeId))],
      start,
      nextStart,
      tx,
    );
    const placements = new Map<string, PlacementPeriod[]>();
    for (const span of spans) {
      placements.set(span.employeeId, [
        ...(placements.get(span.employeeId) ?? []),
        { departmentId: span.departmentId, from: span.validFrom, to: span.validTo },
      ]);
    }

    return chargeable.map((seat) => {
      const current = seat.requestId === null ? undefined : commitmentOf.get(seat.requestId);
      const previous = seat.previousRequestId === null ? undefined : commitmentOf.get(seat.previousRequestId);
      const currentSlice = current ? monthlySliceByCommitment.get(current.id) : null;
      const previousSlice = previous ? monthlySliceByCommitment.get(previous.id) : null;
      const commitment = currentSlice == null && previousSlice != null ? previous : current;

      return {
        assignmentId: seat.assignmentId,
        employeeId: seat.employeeId,
        planId: seat.planId,
        ...(linePriceByPlan !== undefined ? { monthlyPriceMinor: linePriceByPlan.get(seat.planId) ?? null } : {}),
        fixedDepartmentId: seat.kind === 'SERVICE' ? seat.owningDepartmentId : null,
        held: { from: seat.heldFrom, until: seat.heldUntil },
        placements: placements.get(seat.employeeId) ?? [],
        commitment: commitment ? { id: commitment.id, costCenterId: commitment.costCenterId } : null,
      };
    });
  }
}
