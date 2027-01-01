import { Injectable } from '@nestjs/common';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { seatLastDay } from '../../../core/seat-month-cost';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { roleRightForecastMinor } from './shared-pool-line.policy';

@Injectable()
export class RoleRightForecastService {
  constructor(
    private readonly organization: OrganizationReadApi,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly periods: SubscriptionPeriodApi,
  ) {}

  async ofYear(year: number): Promise<bigint> {
    const today = await this.organization.businessToday(new Date());
    if (fiscalYearOf(today) !== year) return 0n;
    const seats = (await this.licensing.getSeatsInForceOn(today)).filter((seat) => seat.roleRight);
    if (seats.length === 0) return 0n;
    const [lines, tailDates] = await Promise.all([
      this.periods.linesOfSubscriptions([...new Set(seats.map((seat) => seat.subscriptionId))]),
      this.licensing.renewalCarryTailDatesOf(seats.map((seat) => seat.assignmentId)),
    ]);

    return seats.reduce((total, seat) => {
      const line = lines
        .get(seat.subscriptionId)
        ?.find(
          (row) =>
            row.planId === seat.planId &&
            row.closedReason !== 'REMOVED' &&
            (row.closedOn === null || today <= row.closedOn),
        );
      return (
        total +
        roleRightForecastMinor({
          monthlyMinor: line?.monthlyUnitPriceMinor ?? null,
          lastDay: seatLastDay(tailDates.get(seat.assignmentId) ?? seat),
          today,
          year,
        })
      );
    }, 0n);
  }
}
