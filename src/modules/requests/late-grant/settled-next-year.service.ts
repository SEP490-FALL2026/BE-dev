import { Injectable, Logger } from '@nestjs/common';
import { monthBoundsOf, type BusinessDate } from '../../../core/business-date';
import { DONG } from '../../../core/money/money';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  monthsOfAmount,
  settledNextYearOf,
  unusedApprovalMonthsOf,
  type SettledNextYear,
} from './settled-next-year.policy';
import { SettledNextYearRepo } from './settled-next-year.repo';
import type {
  NewSeatHold,
  SettledNextYearLookup,
  SettledRequestFacts,
  SettledYearStartSeat,
} from './settled-next-year.types';

type ApprovedLine = Awaited<ReturnType<SettledNextYearRepo['approvedGroupAmounts']>>[number];
type ApprovedPerson = { employeeId: string; approvedMonths: number; savedMonths: number };
type AtYear = { year: number; today: BusinessDate };
type WithPlan = SettledRequestFacts & { planId: string };
type PlanTarget = Awaited<ReturnType<CatalogPricingApi['findPlanSeatTargets']>>[number];
type SeatTerm = Awaited<ReturnType<LicensingSeatMonthApi['listSeatTermsOfRequests']>>[number];

function byRequest<T extends { requestId: string }>(values: readonly T[]): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const value of values) {
    const group = result.get(value.requestId) ?? [];
    group.push(value);
    result.set(value.requestId, group);
  }
  return result;
}

function hasFiniteTerm(request: { termMonths: number | null; termUntilYearEnd?: boolean; expectedEndDate: unknown }) {
  return request.termMonths !== null && !request.termUntilYearEnd && request.expectedEndDate === null;
}

function canSettle(request: SettledRequestFacts, year: number): request is WithPlan {
  return (
    (request.type === 'GRANT' || request.type === 'GROUP_GRANT') &&
    request.planId !== null &&
    request.budgetYear === year - 1 &&
    hasFiniteTerm(request)
  );
}

function groupApprovalOf(
  lines: readonly ApprovedLine[],
  spendApprovedIds: readonly string[],
  year: number,
  monthlyMinor: bigint,
): ApprovedPerson[] | null {
  const ids = new Set([...spendApprovedIds, ...lines.map((line) => line.employeeId)]);
  if (ids.size === 0) return null;
  const result: ApprovedPerson[] = [];
  for (const employeeId of ids) {
    const before = lines.find((line) => line.employeeId === employeeId && line.budgetYear === year - 1);
    const after = lines.find((line) => line.employeeId === employeeId && line.budgetYear === year);
    if (before?.currency !== DONG || (after !== undefined && after.currency !== DONG)) return null;
    const held = monthsOfAmount(before.amountMinor, monthlyMinor);
    const saved = monthsOfAmount(after?.amountMinor ?? 0n, monthlyMinor);
    if (held === null || saved === null) return null;
    result.push({ employeeId, approvedMonths: held + saved, savedMonths: saved });
  }
  return result;
}

function singleApprovalOf(request: SettledRequestFacts, monthlyMinor: bigint): ApprovedPerson[] | null {
  const [employeeId] = request.beneficiaryEmployeeIds ?? [];
  const savedMonths = monthsOfAmount(request.nextYearAmountMinor ?? 0n, monthlyMinor);
  if (!employeeId || request.amountMonths == null || savedMonths === null) return null;
  return [{ employeeId, approvedMonths: request.amountMonths + savedMonths, savedMonths }];
}

function monthlyDongOf(amount: bigint | null | undefined, currency: string | null): bigint | null {
  return amount != null && amount > 0n && currency === DONG ? amount : null;
}

function settlementKind(plan: PlanTarget | undefined, type: SettledRequestFacts['type']): 'K1' | 'K2' | null {
  if (plan?.provisioningType === 'K2') return 'K2';
  return plan?.provisioningType === 'K1' && plan.referenceCommitmentMonths !== 12 && type !== 'GROUP_GRANT'
    ? 'K1'
    : null;
}

function projectPerson(
  person: ApprovedPerson,
  right: SeatTerm | undefined,
  facts: AtYear & {
    kind: 'K1' | 'K2';
    monthlyMinor: bigint;
    contractEndDate: BusinessDate | null | undefined;
    invoiceMonths: readonly { month: BusinessDate }[];
  },
): SettledNextYear {
  const grantedOn = right?.grantedOn ?? null;
  const firstDay = `${facts.year}-01-01`;
  if (grantedOn === null && facts.today < firstDay) {
    return {
      months: person.savedMonths,
      monthlyMinor: facts.monthlyMinor,
      grantedOn,
      extraMonths: 0,
      amountMinor: BigInt(person.savedMonths) * facts.monthlyMinor,
    };
  }
  const cutoff = grantedOn === null ? firstDay : monthBoundsOf(grantedOn).start;
  return settledNextYearOf({
    ...person,
    ...facts,
    grantedOn,
    invoicedMonthsBeforeGrant: facts.invoiceMonths.filter(({ month }) => month < cutoff).length,
    lastDay: right?.expectedEndDate ?? facts.contractEndDate ?? null,
  });
}

@Injectable()
export class SettledNextYearService {
  private readonly logger = new Logger(SettledNextYearService.name);

  constructor(
    private readonly repo: SettledNextYearRepo,
    private readonly pricing: CatalogPricingApi,
    private readonly licensing: LicensingSeatMonthApi,
    private readonly organization: OrganizationReadApi,
  ) {}

  /** Computes the provisional months for each approved seat. Existing commitments use heldOf instead. */
  async settledOf(requests: readonly SettledRequestFacts[], at: AtYear, tx?: DbTx): Promise<SettledNextYearLookup> {
    const base = requests.filter((row) => canSettle(row, at.year));
    const settled = new Map<string, Map<string, SettledYearStartSeat>>();
    const singleIds = new Map<string, string>();
    const lookup: SettledNextYearLookup = {
      of: (id, employee) => settled.get(id)?.get(employee ?? singleIds.get(id) ?? '') ?? null,
    };
    if (base.length === 0) return lookup;

    const data = await this.loadFacts(base, at.year, tx);
    for (const request of base) {
      const result = this.projectRequest(request, at, data);
      if (result === null) continue;
      settled.set(request.id, result);
      const employeeId = request.beneficiaryEmployeeIds?.[0];
      if (request.type === 'GRANT' && employeeId) singleIds.set(request.id, employeeId);
    }
    return lookup;
  }

  private async loadFacts(base: readonly WithPlan[], year: number, tx?: DbTx) {
    const plans = new Map(
      (await this.pricing.findPlanSeatTargets([...new Set(base.map((row) => row.planId))], tx)).map((plan) => [
        plan.planId,
        plan,
      ]),
    );
    const groups = base.filter((row) => row.type === 'GROUP_GRANT').map((row) => row.id);
    const k1Ids = base.filter((row) => plans.get(row.planId)?.provisioningType === 'K1').map((row) => row.id);
    const amounts = byRequest(await this.repo.approvedGroupAmounts(groups, year, tx));
    const approved = byRequest(await this.repo.approvedGroupBeneficiaries(groups, tx));
    const terms = byRequest(
      await this.licensing.listSeatTermsOfRequests(
        base.map((row) => row.id),
        tx,
      ),
    );
    const invoices = byRequest(await this.repo.confirmedServiceMonths(k1Ids, year - 1, tx));
    const groupEmployeeIds = [...amounts.values()].flatMap((rows) => rows.map((row) => row.employeeId));
    const employeeIds = [...new Set([...base.flatMap((row) => row.beneficiaryEmployeeIds ?? []), ...groupEmployeeIds])];
    const employees = new Map((await this.organization.getEmployees(employeeIds, tx)).map((row) => [row.id, row]));
    return { plans, amounts, approved, terms, invoices, employees };
  }

  private projectRequest(
    request: WithPlan,
    at: AtYear,
    data: Awaited<ReturnType<SettledNextYearService['loadFacts']>>,
  ) {
    const kind = settlementKind(data.plans.get(request.planId), request.type);
    if (kind === null) return null;
    const monthlyMinor = monthlyDongOf(request.monthlyPriceMinor, request.amountCurrency);
    if (monthlyMinor === null) return this.warnMissing(request.id);
    const people =
      request.type === 'GROUP_GRANT'
        ? groupApprovalOf(
            data.amounts.get(request.id) ?? [],
            (data.approved.get(request.id) ?? []).map((row) => row.employeeId),
            at.year,
            monthlyMinor,
          )
        : singleApprovalOf(request, monthlyMinor);
    if (people === null) return this.warnMissing(request.id);

    const terms = data.terms.get(request.id) ?? [];
    const invoiceMonths = data.invoices.get(request.id) ?? [];
    return new Map(
      people.map((person) => {
        const right = terms.find((term) => term.employeeId === person.employeeId);
        const contractEndDate = data.employees.get(person.employeeId)?.contractEndDate;
        const projection = projectPerson(person, right, { ...at, kind, monthlyMinor, contractEndDate, invoiceMonths });
        return [person.employeeId, { ...projection, kind, employeeId: person.employeeId }];
      }),
    );
  }

  heldOf(tx: DbTx | undefined, requestIds: readonly string[], year: number) {
    return this.repo.heldOf(tx, requestIds, year);
  }

  async adjustedCostOf(request: SettledRequestFacts, year: number, tx?: DbTx) {
    if (!canSettle(request, year)) return null;
    const held = (await this.heldOf(tx, [request.id], year)).get(request.id);
    const projected = held
      ? null
      : await this.settledOf([request], { year, today: await this.organization.businessToday(new Date(), tx) }, tx);
    const seats = held
      ? [...held.values()]
      : (request.beneficiaryEmployeeIds ?? []).flatMap((employeeId) => {
          const seat = projected?.of(request.id, employeeId);
          return seat ? [seat] : [];
        });
    if (!seats.some((seat) => seat.extraMonths > 0)) return null;
    return seats.reduce(
      (total, seat) => ({
        months: total.months + seat.months,
        amountMinor: total.amountMinor + BigInt(seat.months) * seat.monthlyMinor,
      }),
      { months: 0, amountMinor: 0n },
    );
  }

  async boundaryMonthsOf(tx: DbTx, previous: SettledRequestFacts, year: number, assignmentId: string) {
    if (!canSettle(previous, year)) return null;
    const employee = await this.licensing.grantBeneficiaryOfRecord(tx, assignmentId);
    const held = (await this.heldOf(tx, [previous.id], year)).get(previous.id);
    if (held) return employee === null ? 0 : (held.get(employee)?.months ?? 0);
    if (employee === null) return null;
    const today = await this.organization.businessToday(new Date(), tx);
    const projected = await this.settledOf([previous], { year, today }, tx);
    return projected.of(previous.id, employee)?.months ?? null;
  }

  async unusedK1ApprovalOf(tx: DbTx, requestId: string, grantedOn: BusinessDate, lastDay: BusinessDate | null) {
    const approval = await this.repo.monthlyApproval(tx, requestId);
    if (
      approval?.type !== 'GRANT' ||
      approval.planId === null ||
      approval.budgetYear === null ||
      approval.amountMonths === null ||
      !hasFiniteTerm(approval)
    )
      return null;
    const monthlyMinor = monthlyDongOf(approval.monthlyPriceMinor, approval.amountCurrency);
    if (monthlyMinor === null) return null;
    const [plan] = await this.pricing.findPlanSeatTargets([approval.planId], tx);
    if (settlementKind(plan, approval.type) !== 'K1') return null;
    const cutoff = monthBoundsOf(grantedOn).start;
    const signed = await this.repo.confirmedServiceMonths([requestId], approval.budgetYear, tx);
    const months = unusedApprovalMonthsOf({
      approvalYear: approval.budgetYear,
      heldMonths: approval.amountMonths,
      invoicedMonthsBeforeGrant: signed.filter(({ month }) => month < cutoff).length,
      grantedOn,
      lastDay,
    });
    return { year: approval.budgetYear, amountMinor: BigInt(months) * monthlyMinor };
  }

  async releaseTermsOf(tx: DbTx, yearsByRequest: ReadonlyMap<number, readonly string[]>) {
    const heldByYear = new Map<number, Awaited<ReturnType<SettledNextYearRepo['heldOf']>>>();
    for (const [year, ids] of yearsByRequest) {
      heldByYear.set(year, await this.heldOf(tx, ids, year));
    }
    const heldRequestIds = [...new Set([...heldByYear.values()].flatMap((rows) => [...rows.keys()]))];
    const termsByRequest = byRequest(await this.licensing.listSeatTermsOfRequests(heldRequestIds, tx));

    return (requestId: string, year: number, employeeId: string | null) => {
      const seats = heldByYear.get(year)?.get(requestId);
      if (seats === undefined) return undefined;
      const grantedOn =
        termsByRequest.get(requestId)?.find((term) => term.employeeId === employeeId)?.grantedOn ?? null;

      return { yearStartMonths: employeeId === null ? 0 : (seats.get(employeeId)?.months ?? 0), grantedOn };
    };
  }

  recordHolds(tx: DbTx, holds: readonly NewSeatHold[]): Promise<void> {
    return this.repo.insertHolds(tx, holds);
  }

  private warnMissing(requestId: string): null {
    this.logger.warn(`Using the recorded next-year amount for ${requestId}: incomplete monthly approval facts`);
    return null;
  }
}
