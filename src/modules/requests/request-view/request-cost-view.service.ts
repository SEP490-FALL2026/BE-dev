import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import { termRunWithFlagOf } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { AccessRequestRecord, PricingRecord } from '../access-request/access-request.types';
import { SettledNextYearService } from '../late-grant/settled-next-year.service';
import { SpendDecisionRepo } from '../spend/spend-decision.repo';
import { YEAR_START_REQUEST_STATES } from '../year-start-commitments/year-start-commitments.policy';
import { PricingViewService, type CostTerm, type CostView } from './pricing-view.service';

const CYCLE_MONTHS: Readonly<Record<'MONTHLY' | 'QUARTERLY' | 'ANNUAL', bigint>> = {
  MONTHLY: 1n,
  QUARTERLY: 3n,
  ANNUAL: 12n,
};

type CostRequest = Pick<AccessRequestRecord, 'type' | 'termMonths' | 'expectedEndDate' | 'beneficiaryEmployeeIds'> &
  Partial<Pick<AccessRequestRecord, 'id' | 'state' | 'planId' | 'termUntilYearEnd' | 'submittedAt'>>;

const ceilDiv = (numerator: bigint, denominator: bigint): bigint => (numerator + denominator - 1n) / denominator;

/**
 * The months an amount of the year after stands for, at a price by a billing cycle: the fewest whose price, rounded up as it was worked out, is
 * that amount.
 */
function monthsOfAmount(amountMinor: bigint, unitMinor: bigint, cycle: bigint): number {
  if (unitMinor <= 0n) return 0;
  let months = (amountMinor * cycle) / unitMinor;
  while (ceilDiv(unitMinor * months, cycle) < amountMinor) months += 1n;
  while (months > 0n && ceilDiv(unitMinor * (months - 1n), cycle) >= amountMinor) months -= 1n;

  return Number(months);
}

/** The months of the year after that the amount kept stands for: none without an amount; null when the price is not one that can be counted. */
function nextMonthsOf(pricing: PricingRecord): number | null {
  if (pricing.nextYearAmount === null) return 0;
  const { billingCycle, unitPrice } = pricing;
  if (unitPrice === null || billingCycle === null || billingCycle === 'OTHER') return null;

  return monthsOfAmount(pricing.nextYearAmount.amountMinor, unitPrice.amountMinor, CYCLE_MONTHS[billingCycle]);
}

/**
 * What a request that was sent costs by the year, for the readers of its detail and of its spend step (`QĐ-111j`, `QĐ-111k`, R-38, R-39). Every
 * number is read from what the request keeps (the months and the amounts of the day it was last worked out), never from the day it is looked at:
 * the months of the year after are what its amount stands for, the months that have begun are those with the months of this year, and the term was
 * cut at the contract of the person when fewer months have begun than were asked. A request for a group, whose people have each their own months,
 * and a request of an older release that carries an end date, show the amounts and no months.
 */
@Injectable()
export class RequestCostViewService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly pricing: PricingViewService,
    private readonly settled: SettledNextYearService,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly spendDecisions: SpendDecisionRepo,
  ) {}

  async of(request: CostRequest, pricing: PricingRecord, tx?: DbTx): Promise<CostView | null> {
    if (pricing.status !== 'PRICED' || pricing.kind !== 'RECURRING') return this.pricing.costView(pricing, null);
    const adjusted = await this.adjustedPricingOf(request, pricing, tx);
    pricing = adjusted ?? pricing;
    const none = { currentMonths: null, nextMonths: null, startedMonths: null, cutAt: null };
    if (request.type === 'GROUP_GRANT') return this.pricing.costView(pricing, none);
    if (request.expectedEndDate !== null) {
      return this.pricing.costView(pricing, { ...none, currentMonths: pricing.amountMonths });
    }

    return this.pricing.costView(pricing, await this.termOf(request, pricing, tx));
  }

  private async adjustedPricingOf(
    request: CostRequest,
    pricing: PricingRecord,
    tx?: DbTx,
  ): Promise<PricingRecord | null> {
    if (
      !request.id ||
      !request.state ||
      !YEAR_START_REQUEST_STATES.some((state) => state === request.state) ||
      pricing.budgetYear === null ||
      pricing.amount === null
    )
      return null;
    const transferred = await this.settled.adjustedCostOf(
      settlementFactsOf(request, request.id, pricing),
      pricing.budgetYear + 1,
      tx,
    );
    return transferred === null ? null : applyCarriedMonths(pricing, pricing.amount, transferred);
  }

  /** The months of one person's request from what it keeps; a right with no end has twelve months of the year after and no count of the term. */
  private async termOf(request: CostRequest, pricing: PricingRecord, tx?: DbTx): Promise<CostTerm> {
    const currentMonths = pricing.amountMonths;
    if (request.termMonths === null) {
      return {
        currentMonths,
        nextMonths: pricing.nextYearAmount === null ? null : 12,
        startedMonths: null,
        cutAt: null,
      };
    }
    const nextMonths = nextMonthsOf(pricing);
    const totalMonths = nextMonths === null || currentMonths === null ? null : currentMonths + nextMonths;
    const startedMonths = totalMonths === null ? null : Math.min(totalMonths, request.termMonths);
    const contractEndDate = await this.contractEndOf(request.beneficiaryEmployeeIds[0], tx);
    const cutAt = await this.termCutAtOf(request, totalMonths, contractEndDate, tx);

    return { currentMonths, nextMonths, startedMonths, cutAt };
  }

  private async termCutAtOf(
    request: CostRequest,
    totalMonths: number | null,
    contractEndDate: BusinessDate | null,
    tx?: DbTx,
  ): Promise<BusinessDate | null> {
    if (contractEndDate === null || request.termMonths === null) return null;
    if (request.id === undefined && request.submittedAt === undefined) {
      return totalMonths !== null && totalMonths < request.termMonths ? contractEndDate : null;
    }
    const { start, submittedOn } = await this.startAndSubmittedOn(request, tx);
    if (start === null) return null;

    return termRunWithFlagOf({
      start,
      months: request.termMonths,
      contractEndDate,
      termUntilYearEnd: request.termUntilYearEnd,
      submittedOn,
    }).cutAt;
  }

  private async startAndSubmittedOn(
    request: CostRequest,
    tx?: DbTx,
  ): Promise<{ start: BusinessDate | null; submittedOn: BusinessDate | undefined }> {
    const grantedOn = await this.grantedOnOf(request, tx);
    const needsTimeZone = grantedOn === null || request.submittedAt !== undefined;
    const timeZone = needsTimeZone
      ? ((await this.organizationReads.getOrganization(tx))?.timeZone ?? 'Asia/Ho_Chi_Minh')
      : 'Asia/Ho_Chi_Minh';
    const submittedOn = request.submittedAt ? businessDateAt(request.submittedAt, timeZone) : undefined;
    const start = grantedOn ?? (await this.approvedOnOf(request.id, timeZone, tx)) ?? submittedOn ?? null;

    return { start, submittedOn };
  }

  private async grantedOnOf(request: CostRequest, tx?: DbTx): Promise<BusinessDate | null> {
    if (request.id === undefined) return null;
    const terms = await this.licensing.listSeatTermsOfRequests([request.id], tx);
    const match = terms.find((term) => term.employeeId === request.beneficiaryEmployeeIds[0]) ?? terms[0];

    return match?.grantedOn ?? null;
  }

  private async approvedOnOf(requestId: string | undefined, timeZone: string, tx?: DbTx): Promise<BusinessDate | null> {
    if (requestId === undefined) return null;
    const spend = await this.spendDecisions.latest(requestId, tx);

    return spend?.decision === 'APPROVED' ? businessDateAt(spend.decidedAt, timeZone) : null;
  }

  private async contractEndOf(employeeId: string | undefined, tx?: DbTx): Promise<BusinessDate | null> {
    if (employeeId === undefined) return null;

    return (await this.organizationReads.getEmployee(employeeId, tx))?.contractEndDate ?? null;
  }
}

function settlementFactsOf(request: CostRequest, id: string, pricing: PricingRecord) {
  return {
    ...request,
    id,
    planId: request.planId ?? null,
    budgetYear: pricing.budgetYear,
    amountMonths: pricing.amountMonths,
    amountCurrency: pricing.amount?.currency ?? null,
    nextYearAmountMinor: pricing.nextYearAmount?.amountMinor ?? null,
    monthlyPriceMinor: pricing.monthlyPriceMinor,
  };
}

function applyCarriedMonths(
  pricing: PricingRecord,
  amount: NonNullable<PricingRecord['amount']>,
  transferred: { amountMinor: bigint; months: number },
): PricingRecord | null {
  const total = amount.amountMinor + (pricing.nextYearAmount?.amountMinor ?? 0n);
  if (transferred.amountMinor > total) return null;
  const previousNextMonths = nextMonthsOf(pricing);
  const { currency } = amount;
  return {
    ...pricing,
    amount: { currency, amountMinor: total - transferred.amountMinor },
    nextYearAmount: { currency, amountMinor: transferred.amountMinor },
    amountMonths:
      pricing.amountMonths === null || previousNextMonths === null
        ? null
        : Math.max(0, pricing.amountMonths + previousNextMonths - transferred.months),
  };
}
