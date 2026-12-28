import { Injectable } from '@nestjs/common';
import { fromDateColumn, type BusinessDate } from '../../../core/business-date';
import { fiscalYearOf } from '../../../core/fiscal-year';
import { renewalChargedFrom, renewalStartOf, type TermKind } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetsReadApi } from '../../budgets/public/budgets-read.api';
import { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { RenewalRecord } from '../access-request/access-request.types';
import { SettledNextYearService } from '../late-grant/settled-next-year.service';
import { RenewalRequestRepo, type PreviousRequestPricing } from '../renewal-apply/renewal-request.repo';

interface RenewalBoundary {
  assignmentId: string;
  previousEnd: BusinessDate;
  start: BusinessDate;
  kind: TermKind | undefined;
}

const monthOf = (date: BusinessDate): number => Number(date.slice(5, 7));

function pricingEndMonthInYear(end: Date, year: number): number {
  const day = fromDateColumn(end);
  const endYear = fiscalYearOf(day);
  if (endYear < year) return 0;
  return endYear === year ? monthOf(day) : 12;
}

@Injectable()
export class RenewalBoundaryService {
  constructor(
    private readonly renewals: RenewalRequestRepo,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly budgets: BudgetsReadApi,
    private readonly catalog: CatalogPricingApi,
    private readonly settled: SettledNextYearService,
  ) {}

  async chargedFromOf(tx: DbTx, facts: RenewalBoundary): Promise<BusinessDate> {
    if (facts.kind !== 'K2') return facts.start;

    return renewalChargedFrom({ ...facts, boundaryCounted: await this.boundaryCountedOf(tx, facts) });
  }

  /** The first charged day for pooled K2 slices, or null for a plan without those slices. */
  async firstSliceDayOf(
    tx: DbTx,
    planId: string,
    renewal: RenewalRecord | null,
    today: BusinessDate,
  ): Promise<BusinessDate | null> {
    const kind = (await this.catalog.findPlanSeatTargets([planId], tx))[0]?.provisioningType;
    if (kind !== 'K2') return null;
    if (renewal === null) return today;
    const previousEnd = renewal.previousExpectedEndDate;

    return this.chargedFromOf(tx, {
      assignmentId: renewal.assignmentId,
      previousEnd,
      start: renewalStartOf({ previousEnd, today }),
      kind,
    });
  }

  private async boundaryCountedOf(tx: DbTx, { assignmentId, previousEnd }: RenewalBoundary): Promise<boolean> {
    let previous = await this.renewals.previousRenewalOf(tx, assignmentId);
    if (previous === null) {
      const requestId = await this.licensing.requestOfRecord(tx, assignmentId);
      // A baseline seat closed on day one incurred running cost only through the preceding month.
      if (requestId === null) return !previousEnd.endsWith('-01');
      previous = await this.renewals.previousRequestOf(tx, requestId);
    }
    if (previous === null) return false;

    const year = fiscalYearOf(previousEnd);
    const month = monthOf(previousEnd);
    const settledMonths = await this.settled.boundaryMonthsOf(tx, settlementFactsOf(previous), year, assignmentId);
    if (settledMonths !== null) return settledMonths >= month;
    if (previous.type === 'GROUP_GRANT') return false;
    // A finite right with no saved next-year amount is priced by its end in the January batch.
    if (previous.budgetYear === year - 1 && previous.termMonths !== null && !previous.nextYearAmountMinor) {
      return true;
    }

    const pricedMonths = await this.budgets.pricedMonthsOf([previous.id], year, tx);
    const lastMonth = pricedMonths.has(previous.id)
      ? (pricedMonths.get(previous.id) ?? 0)
      : this.savedLastMonthOf(previous, year);

    return lastMonth >= month;
  }

  private savedLastMonthOf(previous: PreviousRequestPricing, year: number): number {
    const { budgetYear, amountMonths, expectedEndDate } = previous;
    if (budgetYear === year - 1) return this.lastMonthFromNextYearPrice(previous, year);
    if (budgetYear !== year || !amountMonths || expectedEndDate === null) return 0;

    const lastMonth = pricingEndMonthInYear(expectedEndDate, year);
    return lastMonth >= amountMonths ? lastMonth : 0;
  }

  private lastMonthFromNextYearPrice(previous: PreviousRequestPricing, year: number): number {
    const { nextYearAmountMinor, monthlyPriceMinor, expectedEndDate } = previous;
    if (nextYearAmountMinor === null || monthlyPriceMinor === null || monthlyPriceMinor <= 0n) return 0;
    const months = Number(nextYearAmountMinor / monthlyPriceMinor);
    // A finite renewal can skip January when its predecessor already paid for that month.
    if (months > 0 && previous.type === 'RENEWAL' && previous.termMonths !== null && expectedEndDate !== null) {
      return pricingEndMonthInYear(expectedEndDate, year);
    }
    return months;
  }
}

function settlementFactsOf(previous: PreviousRequestPricing) {
  return {
    ...previous,
    expectedEndDate: previous.expectedEndDate === null ? null : fromDateColumn(previous.expectedEndDate),
    beneficiaryEmployeeIds: previous.beneficiaries?.map(({ employeeId }) => employeeId),
  };
}
