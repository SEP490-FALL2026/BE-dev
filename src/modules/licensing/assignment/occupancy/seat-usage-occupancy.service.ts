import { Injectable } from '@nestjs/common';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../../catalog/public/license-lot.api';
import { SeatLedgerApi } from '../../../catalog/public/seat-ledger.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { DeviceActivationRepo } from '../../device-activation/device-activation.repo';
import { SeatTargetNotFoundError } from '../../public/licensing.errors';
import type { SeatUsage } from '../../public/licensing.types';
import { AssignmentRepo } from '../assignment.repo';

/**
 * The seats of a subscription as the IT Admin reads them: bought, taken and free. Taken are the assignments that occupy a seat today
 * plus the open activations of a lot of keys on machines (the same count the catalog reads through the seat-occupancy hook). A lot of a K4 plan is
 * counted by the lot alone: bought are its licenses, taken what the database counts of it, so no seat is counted twice (DL-2).
 * For K2 subscriptions with lines, bought is the sum of seats today across lines serving today.
 */
@Injectable()
export class SubscriptionSeatUsageService {
  constructor(
    private readonly assignments: AssignmentRepo,
    private readonly deviceActivations: DeviceActivationRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly lots: LicenseLotApi,
    private readonly seatLedger: SeatLedgerApi,
  ) {}

  /** The seats bought, taken and free on today in the organization calendar. Throws SeatTargetNotFoundError. */
  async get(subscriptionId: string): Promise<SeatUsage> {
    const target = await this.catalog.findSeatTarget({ subscriptionId });
    if (!target) throw new SeatTargetNotFoundError('SUBSCRIPTION');
    const asOf = await this.organizationReads.businessToday();
    const lot = target.provisioningType === 'K4' ? await this.lots.findLot(subscriptionId) : null;
    const deviceOccupied = await this.deviceActivations.occupiedBySubscription(subscriptionId);
    const occupied = lot
      ? deviceOccupied
      : (await this.occupiedOn(subscriptionId, asOf, target.provisioningType === 'K2')) + deviceOccupied;
    const purchased = await this.purchasedOf(target, lot?.licenseCount ?? null, asOf);

    return {
      subscriptionId,
      purchased,
      occupied,
      free: purchased === null ? null : Math.max(0, purchased - occupied),
      asOf,
    };
  }

  private async occupiedOn(subscriptionId: string, day: string, includesEmergency: boolean): Promise<number> {
    const assignments = await this.assignments.countOccupying(subscriptionId, day);
    if (!includesEmergency) return assignments;
    const intervals = await this.catalog.emergencySeatsOn([subscriptionId], day);
    return assignments + [...intervals.values()].reduce((total, count) => total + count, 0);
  }

  private async purchasedOf(
    target: NonNullable<Awaited<ReturnType<CatalogApi['findSeatTarget']>>>,
    lotLicenseCount: number | null,
    asOf: string,
  ): Promise<number | null> {
    if (lotLicenseCount !== null) return lotLicenseCount;
    if (target.provisioningType !== 'K2') return target.purchasedQuantity;

    const lines = await this.catalog.getSubscriptionServingLineIds(target.subscriptionId!, asOf);
    if (!lines.hasLines) return target.purchasedQuantity;
    if (lines.servingLineIds.length === 0) return target.purchasedQuantity === null ? null : 0;

    const byLine = await this.seatLedger.seatsOnDays(lines.servingLineIds, asOf, asOf);
    const values = lines.servingLineIds.map((lineId) => byLine.get(lineId)?.get(asOf) ?? null);
    if (values.every((value) => value === null)) return null;

    return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  }
}
