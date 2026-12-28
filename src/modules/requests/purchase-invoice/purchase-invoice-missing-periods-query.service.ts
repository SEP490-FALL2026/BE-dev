import { Inject, Injectable } from '@nestjs/common';
import { pageOf, type Page } from '../../../core/application/pagination';
import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import { addMonths } from '../../../core/fiscal-year';
import { endsOnOfSubscriptionLines } from '../../../core/subscription-line-ends';
import { K1_TERM_LIMIT_MONTHS } from '../../../core/term-limit';
import { instantAtWallClock } from '../../../core/working-days';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { LicensingOpenGrantsApi } from '../../licensing/public/licensing-open-grants.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { InvoiceTaskRecipientService } from '../invoice-task/invoice-task-recipient.service';
import type {
  InvoicePeriodKey,
  InvoicePeriodKind,
  InvoicePeriodState,
  UnpaidInvoicePeriod,
} from '../invoice-task/invoice-period-source.types';
import { invoicePeriodKeyOf } from '../invoice-task/invoice-task.policy';
import { firstOfMonth, labelOfPurchaseInvoice } from './labels/purchase-invoice-labels.policy';
import {
  lotInvoiceStateOf,
  PurchaseInvoiceCoverageService,
  type SubscriptionPeriodInvoiceFact,
} from './period-coverage/purchase-invoice-period-coverage.service';
import {
  owedFromOf,
  coveredMonthsOf,
  lastDayOfSeats,
  liveLineIdsOn,
  nonWorkingLookaheadEnd,
  periodCoverage,
  periodDueDate,
  requestPaymentPeriods,
  subscriptionPaymentPeriods,
  type PaymentCycle,
  type PaymentPeriod,
} from './purchase-invoice-missing-periods.policy';
import type { PurchaseInvoiceMissingPeriodWire } from './purchase-invoice.dto';
import { toMissingPeriod } from './purchase-invoice.mapper';
import { PurchaseInvoiceRepo, type OpenServiceMonths, type TermGrantFacts } from './purchase-invoice.repo';
import type { MissingInvoicePeriod, MissingInvoiceScope } from './purchase-invoice.types';

export type { InvoicePeriodKey, InvoicePeriodKind, InvoicePeriodState, UnpaidInvoicePeriod };

/** Line shape returned by `SubscriptionPeriodApi.linesOfSubscriptions`, derived through the public facade. */
type PeriodLine =
  Awaited<ReturnType<SubscriptionPeriodApi['linesOfSubscriptions']>> extends Map<string, (infer L)[]> ? L : never;

/** Internal rich unpaid row carrying both HD-1 fields and MissingInvoicePeriod display fields (PR-6). */
interface RichUnpaidPeriod extends Omit<MissingInvoicePeriod, 'dueDate' | 'link'> {
  link: { kind: 'REQUEST'; requestId: string } | { kind: 'SUBSCRIPTION'; subscriptionId: string };
  months: number;
  nextPaymentDate?: BusinessDate | null;
  billingCycle?: PaymentCycle;
  invoicedLater?: boolean;
}

type SubFacts = Awaited<ReturnType<SubscriptionPeriodApi['getPurchaseFacts']>>[number];

function stateOfSubscriptionPeriod(
  sub: SubFacts | undefined,
  lines: readonly PeriodLine[],
  invoices: SubscriptionPeriodInvoiceFact[],
  paymentDate: BusinessDate,
): InvoicePeriodState {
  if (!sub || sub.kind !== 'TERM' || sub.status !== 'ACTIVE' || sub.startDate === null) return 'NOT_OWED';
  if (sub.billingCycle !== 'MONTHLY' && sub.billingCycle !== 'QUARTERLY' && sub.billingCycle !== 'ANNUAL') {
    return 'NOT_OWED';
  }
  const endsOn = endsOnOfSubscriptionLines(lines);
  const matched = subscriptionPaymentPeriods({
    billingCycle: sub.billingCycle,
    startDate: sub.startDate,
    endDate: sub.endDate,
    renewalDate: sub.renewalDate,
    autoRenew: sub.autoRenew,
    endsOn,
    notBefore: sub.startDate,
    until: paymentDate,
  }).find((p) => p.paymentDate === paymentDate);
  if (!matched) return 'NOT_OWED';

  return periodCoverage({
    months: coveredMonthsOf(matched),
    invoices,
    liveLineIds: liveLineIdsOn(lines, paymentDate),
  })
    ? 'COVERED'
    : 'UNPAID';
}

function stateOfRequestPeriod(
  reqExists: boolean,
  held: readonly { expectedEndDate: BusinessDate | null; validUntil: BusinessDate | null }[] | undefined,
  invoiced: ReadonlySet<string>,
  paymentDate: BusinessDate,
): InvoicePeriodState {
  if (!reqExists) return 'NOT_OWED';
  if (held && held.length > 0) {
    const lastDay = lastDayOfSeats(held);
    if (lastDay !== null && paymentDate > lastDay) return 'NOT_OWED';
  }

  return invoiced.has(paymentDate.slice(0, 7)) ? 'COVERED' : 'UNPAID';
}

const toMissingInvoicePeriod = (row: RichUnpaidPeriod & { dueDate: BusinessDate }): MissingInvoicePeriod => ({
  link: row.link,
  planId: row.planId,
  departmentId: row.departmentId,
  label: row.label,
  periodIndex: row.periodIndex,
  periodCount: row.periodCount,
  serviceMonth: row.serviceMonth,
  paymentDate: row.paymentDate,
  dueDate: row.dueDate,
});

/**
 * The periods of a right paid by the month or the year that have no invoice past the fifth working day after their payment day (`PI-2`, `QĐ-111x`,
 * `R-30`): the months of a `K1` right a request granted while a seat of it is still held, and the payments of a subscription by the cycle of its plan. An invoice that was returned does not count; one that was submitted or signed does, whatever it says. The mark is
 * read, never kept, so it goes the day an invoice is submitted. Finance reads every period; an IT Admin those of the requests of the departments they work (`D8`) and of the subscriptions they answer for.
 * The periods are derived from the rights that are still held, a set the grants and subscriptions bound, so they are cut into pages after the
 * count; the number of statements does not grow with them.
 */
@Injectable()
export class PurchaseInvoiceMissingPeriodsQueryService {
  @Inject(InvoiceTaskRecipientService)
  private readonly lotRecipients!: InvoiceTaskRecipientService;

  constructor(
    private readonly invoices: PurchaseInvoiceRepo,
    private readonly coverage: PurchaseInvoiceCoverageService,
    private readonly catalog: CatalogApi,
    private readonly subscriptions: SubscriptionPeriodApi,
    private readonly grants: LicensingOpenGrantsApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly parameters: OperatingParametersApi,
  ) {}

  /** All unpaid K2/K1 periods across every scope with `paymentDate <= today`, overdue or not (HD-1). */
  async unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]> {
    const { periods } = await this.collectUnpaid({ kind: 'ALL' }, tx);

    return periods.map((row) => ({
      kind: row.link.kind,
      subjectId: row.link.kind === 'REQUEST' ? row.link.requestId : row.link.subscriptionId,
      paymentDate: row.paymentDate,
      planId: row.planId,
      departmentId: row.departmentId,
      serviceMonth: row.serviceMonth,
      months: row.months,
      dueDate: row.dueDate,
    }));
  }

  /** State (`COVERED` | `UNPAID` | `NOT_OWED`) for each period key, keyed by `${kind}:${subjectId}:${paymentDate}` (HD-1). */
  async periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>> {
    const states = new Map<string, InvoicePeriodState>();
    if (keys.length === 0) return states;

    const subKeys = keys.filter((k) => k.kind === 'SUBSCRIPTION');
    const reqKeys = keys.filter((k) => k.kind === 'REQUEST');
    const lotKeys = keys.filter((k) => k.kind === 'LICENSE_LOT');

    if (subKeys.length > 0) await this.evaluateSubscriptionStates(subKeys, states, tx);
    if (reqKeys.length > 0) await this.evaluateRequestStates(reqKeys, states, tx);
    if (lotKeys.length > 0) await this.evaluateLotStates(lotKeys, states, tx);

    return states;
  }

  /** One page of the periods without an invoice the caller may read, the oldest due day first. */
  async pageFor(
    actor: AuthenticatedPrincipal,
    query: { page: number; pageSize: number },
  ): Promise<Page<PurchaseInvoiceMissingPeriodWire>> {
    const periods = await this.missing(await this.scopeOf(actor));
    const items = await this.named(periods.slice((query.page - 1) * query.pageSize, query.page * query.pageSize));

    return pageOf(items, periods.length, query.page, query.pageSize);
  }

  /** How many periods have no invoice in the scope: the number the list answers as its total. */
  async countOf(scope: MissingInvoiceScope): Promise<number> {
    return (await this.missing(scope)).length;
  }

  /** Earliest unpaid service month (YYYY-MM) for one request or subscription (SPEC §3.5 Q-9 C). */
  async earliestDuePeriodForTarget(
    target: { kind: 'REQUEST'; requestId: string } | { kind: 'SUBSCRIPTION'; subscriptionId: string },
  ): Promise<string | null> {
    const periods = await this.missing({ kind: 'ALL' });
    const match = periods.find((p) =>
      target.kind === 'REQUEST'
        ? p.link.kind === 'REQUEST' && p.link.requestId === target.requestId
        : p.link.kind === 'SUBSCRIPTION' && p.link.subscriptionId === target.subscriptionId,
    );
    return match ? match.serviceMonth.slice(0, 7) : null;
  }

  private async scopeOf(actor: AuthenticatedPrincipal): Promise<MissingInvoiceScope> {
    if (actor.roles.includes('FINANCE')) return { kind: 'ALL' };

    return {
      kind: 'DEPARTMENTS',
      departmentIds: await this.organizationReads.getItAdminScope(actor.employeeId, (ids) =>
        this.identity.findUsableItAdminEmployeeIds(ids),
      ),
      responsibleItAdminEmployeeId: actor.employeeId,
    };
  }

  private async missing(scope: MissingInvoiceScope): Promise<MissingInvoicePeriod[]> {
    const { today, periods } = await this.collectUnpaid(scope);
    if (today === null) return [];
    const overdueLots = await this.overdueLotsOf(scope, today);

    return [...periods.filter((row) => today > row.dueDate).map(toMissingInvoicePeriod), ...overdueLots].sort(byDueDay);
  }

  private async overdueLotsOf(scope: MissingInvoiceScope, today: BusinessDate): Promise<MissingInvoicePeriod[]> {
    const overdue = (await this.coverage.unpaidLots(today)).filter((lot) => today > lot.dueOn);
    if (overdue.length === 0) return [];
    let visible = overdue;
    if (scope.kind === 'DEPARTMENTS') {
      const recipients = await this.lotRecipients.recipientsOfLots(overdue.map((lot) => lot.lotId));
      visible = overdue.filter((lot) => recipients.get(lot.lotId) === scope.responsibleItAdminEmployeeId);
    }

    return visible.map((lot) => ({
      link: { kind: 'LICENSE_LOT', licenseLotId: lot.lotId },
      planId: lot.planId,
      departmentId: null,
      label: 'NEW_PURCHASE',
      periodIndex: null,
      periodCount: null,
      serviceMonth: firstOfMonth(lot.purchasedOn),
      paymentDate: lot.purchasedOn,
      dueDate: lot.dueOn,
    }));
  }

  private async collectUnpaid(
    scope: MissingInvoiceScope,
    tx?: DbTx,
  ): Promise<{ today: BusinessDate | null; periods: Array<RichUnpaidPeriod & { dueDate: BusinessDate }> }> {
    const organization = tx
      ? await this.organizationReads.getOrganization(tx)
      : await this.organizationReads.getOrganization();
    if (!organization) return { today: null, periods: [] };
    const today = tx
      ? await this.organizationReads.businessToday(new Date(), tx)
      : await this.organizationReads.businessToday();
    const departmentIds = scope.kind === 'ALL' ? null : scope.departmentIds;
    const running = await this.runningGrants(departmentIds, today, organization.timeZone, tx);
    const allSchedules = tx
      ? await this.subscriptions.listPaymentSchedules(tx)
      : await this.subscriptions.listPaymentSchedules();
    const schedules = allSchedules.filter(
      (schedule) =>
        scope.kind === 'ALL' || schedule.responsibleItAdminEmployeeId === scope.responsibleItAdminEmployeeId,
    );
    const requestIds = running.map((grant) => grant.id);
    const subscriptionIds = schedules.map((schedule) => schedule.subscriptionId);
    const months =
      requestIds.length > 0
        ? await this.invoices.openServiceMonths({ requestIds, subscriptionIds: [] }, tx)
        : { byRequest: new Map<string, Set<string>>(), bySubscription: new Map<string, Set<string>>() };
    const subInvoices =
      subscriptionIds.length > 0
        ? await this.coverage.subscriptionPeriodInvoices(subscriptionIds, tx)
        : new Map<string, SubscriptionPeriodInvoiceFact[]>();
    const linesBySub =
      subscriptionIds.length > 0
        ? await this.subscriptions.linesOfSubscriptions(subscriptionIds, tx)
        : new Map<string, PeriodLine[]>();
    const unpaid: RichUnpaidPeriod[] = [
      ...running.flatMap((grant) => this.unpaidOfGrant(grant, months, organization.timeZone, today)),
      ...schedules.flatMap((schedule) =>
        this.unpaidOfSubscription(
          schedule,
          subInvoices.get(schedule.subscriptionId) ?? [],
          linesBySub.get(schedule.subscriptionId) ?? [],
          businessDateAt(schedule.recordedAt, organization.timeZone),
          today,
        ),
      ),
    ];
    if (unpaid.length === 0) return { today, periods: [] };

    return { today, periods: await this.attachDueDates(unpaid, today, tx) };
  }

  private async attachDueDates(
    unpaid: readonly RichUnpaidPeriod[],
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<Array<RichUnpaidPeriod & { dueDate: BusinessDate }>> {
    const lateInvoiceDays = Number(await this.parameters.getValue('SEAT_PURCHASE_LATE_INVOICE_DAYS', tx));
    const earliest = unpaid.reduce((day, row) => (row.paymentDate < day ? row.paymentDate : day), today);
    const nonWorking = await this.parameters.getNonWorkingDates(
      earliest,
      nonWorkingLookaheadEnd(today, lateInvoiceDays),
    );

    return unpaid.map((row) => ({
      ...row,
      dueDate: periodDueDate({
        paymentDate: row.paymentDate,
        nextPaymentDate: row.nextPaymentDate,
        billingCycle: row.billingCycle,
        invoicedLater: row.invoicedLater,
        lateInvoiceDays,
        nonWorkingDates: nonWorking,
      }),
    }));
  }

  private async evaluateSubscriptionStates(
    keys: readonly InvoicePeriodKey[],
    states: Map<string, InvoicePeriodState>,
    tx?: DbTx,
  ): Promise<void> {
    const subIds = [...new Set(keys.map((k) => k.subjectId))];
    const factsList = await this.subscriptions.getPurchaseFacts(subIds, tx);
    const linesBySub = await this.subscriptions.linesOfSubscriptions(subIds, tx);
    const invoicesBySub = await this.coverage.subscriptionPeriodInvoices(subIds, tx);
    const factsById = new Map(factsList.map((f) => [f.subscriptionId, f]));
    for (const key of keys) {
      states.set(
        invoicePeriodKeyOf(key),
        stateOfSubscriptionPeriod(
          factsById.get(key.subjectId),
          linesBySub.get(key.subjectId) ?? [],
          invoicesBySub.get(key.subjectId) ?? [],
          key.paymentDate,
        ),
      );
    }
  }

  private async evaluateRequestStates(
    keys: readonly InvoicePeriodKey[],
    states: Map<string, InvoicePeriodState>,
    tx?: DbTx,
  ): Promise<void> {
    const reqIds = [...new Set(keys.map((k) => k.subjectId))];
    const reqMap = await this.coverage.requestFactsByIds(reqIds, tx);
    const existingIds = [...reqMap.keys()];
    const today =
      existingIds.length > 0
        ? tx
          ? await this.organizationReads.businessToday(new Date(), tx)
          : await this.organizationReads.businessToday()
        : null;
    const heldSeats =
      existingIds.length > 0 && today !== null
        ? tx
          ? await this.grants.listHeldSeatsOfRequests({ grantRequestIds: existingIds, namedRoots: [] }, today, tx)
          : await this.grants.listHeldSeatsOfRequests({ grantRequestIds: existingIds, namedRoots: [] }, today)
        : [];
    const months =
      existingIds.length > 0
        ? await this.invoices.openServiceMonths({ requestIds: existingIds, subscriptionIds: [] }, tx)
        : { byRequest: new Map<string, Set<string>>(), bySubscription: new Map<string, Set<string>>() };
    const seatsOf = new Map<string, typeof heldSeats>();
    for (const seat of heldSeats) seatsOf.set(seat.requestId, [...(seatsOf.get(seat.requestId) ?? []), seat]);
    for (const key of keys) {
      states.set(
        invoicePeriodKeyOf(key),
        stateOfRequestPeriod(
          reqMap.has(key.subjectId),
          seatsOf.get(key.subjectId),
          months.byRequest.get(key.subjectId) ?? new Set<string>(),
          key.paymentDate,
        ),
      );
    }
  }

  private async evaluateLotStates(
    keys: readonly InvoicePeriodKey[],
    states: Map<string, InvoicePeriodState>,
    tx?: DbTx,
  ): Promise<void> {
    const lotIds = [...new Set(keys.map((k) => k.subjectId))];
    const { existingIds, coveredIds, lots } = await this.coverage.lotCoverage(lotIds, tx);
    for (const key of keys) {
      const lot = lots?.get(key.subjectId) ?? (existingIds.has(key.subjectId) ? { unitPriceMinor: 1n } : undefined);
      states.set(invoicePeriodKeyOf(key), lotInvoiceStateOf(lot, coveredIds.has(key.subjectId)));
    }
  }

  /** The `K1` grants of the scope that were completed in the last months of use and whose seat is still held: the rights that are paying. */
  private async runningGrants(
    departmentIds: readonly string[] | null,
    today: BusinessDate,
    timeZone: string,
    tx?: DbTx,
  ): Promise<Array<TermGrantFacts & { lastDay: BusinessDate | null }>> {
    const query = {
      departmentIds,
      maxTermMonths: K1_TERM_LIMIT_MONTHS,
      since: instantAtWallClock({ date: addMonths(today, -K1_TERM_LIMIT_MONTHS), msOfDay: 0 }, timeZone),
    };
    const completed = tx
      ? await this.invoices.completedTermGrants(query, tx)
      : await this.invoices.completedTermGrants(query);
    if (completed.length === 0) return [];
    const planIds = [...new Set(completed.map((grant) => grant.planId))];
    const targets = tx
      ? await this.catalog.findPlanSeatTargets(planIds, tx)
      : await this.catalog.findPlanSeatTargets(planIds);
    const k1Plans = new Set(
      targets
        .filter((target) => target.provisioningType === 'K1' && target.referenceCommitmentMonths !== 12)
        .map((target) => target.planId),
    );
    const k1 = completed.filter((grant) => k1Plans.has(grant.planId));
    if (k1.length === 0) return [];
    const seatRoots = { grantRequestIds: k1.map((grant) => grant.id), namedRoots: [] };
    const seats = tx
      ? await this.grants.listHeldSeatsOfRequests(seatRoots, today, tx)
      : await this.grants.listHeldSeatsOfRequests(seatRoots, today);
    const seatsOf = new Map<string, typeof seats>();
    for (const seat of seats) seatsOf.set(seat.requestId, [...(seatsOf.get(seat.requestId) ?? []), seat]);

    return k1.flatMap((grant) => {
      const held = seatsOf.get(grant.id);

      return held ? [{ ...grant, lastDay: lastDayOfSeats(held) }] : [];
    });
  }

  private unpaidOfGrant(
    grant: TermGrantFacts & { lastDay: BusinessDate | null },
    months: OpenServiceMonths,
    timeZone: string,
    today: BusinessDate,
  ): RichUnpaidPeriod[] {
    const grantDay = businessDateAt(grant.grantCompletedAt, timeZone);
    const invoiced = months.byRequest.get(grant.id) ?? new Set<string>();

    return requestPaymentPeriods({ grantDay, termMonths: grant.termMonths, lastDay: grant.lastDay })
      .filter((period) => period.paymentDate <= today && !isInvoiced(period, invoiced))
      .map((period) => {
        const label = labelOfPurchaseInvoice({
          link: 'REQUEST',
          continuation: false,
          hasEarlierInvoice: invoiced.size > 0,
          serviceMonth: period.serviceMonth,
          startMonth: firstOfMonth(grantDay),
          termMonths: grant.termMonths,
        });

        return {
          link: { kind: 'REQUEST', requestId: grant.id },
          planId: grant.planId,
          departmentId: grant.departmentId,
          label: label.label,
          periodIndex: label.periodIndex,
          periodCount: label.periodCount,
          serviceMonth: period.serviceMonth,
          paymentDate: period.paymentDate,
          months: period.months,
        };
      });
  }

  private unpaidOfSubscription(
    schedule: Awaited<ReturnType<SubscriptionPeriodApi['listPaymentSchedules']>>[number],
    invoices: SubscriptionPeriodInvoiceFact[],
    lines: readonly PeriodLine[],
    knownOn: BusinessDate,
    today: BusinessDate,
  ): RichUnpaidPeriod[] {
    return subscriptionPaymentPeriods({ ...schedule, notBefore: owedFromOf(schedule, knownOn), until: today })
      .filter(
        (period) =>
          !periodCoverage({
            months: coveredMonthsOf(period),
            invoices,
            liveLineIds: liveLineIdsOn(lines, period.paymentDate),
          }),
      )
      .map((period) => ({
        link: { kind: 'SUBSCRIPTION', subscriptionId: schedule.subscriptionId },
        planId: schedule.planId,
        departmentId: null,
        label: 'RENEWAL',
        periodIndex: null,
        periodCount: null,
        serviceMonth: period.serviceMonth,
        paymentDate: period.paymentDate,
        nextPaymentDate: period.nextPaymentDate,
        months: period.months,
        billingCycle: schedule.billingCycle,
        invoicedLater: schedule.invoicedLater,
      }));
  }

  /** The names of the plan and the department of each row of the page, in one read each whatever the page. */
  private async named(rows: readonly MissingInvoicePeriod[]): Promise<PurchaseInvoiceMissingPeriodWire[]> {
    if (rows.length === 0) return [];
    const plans = new Map(
      (await this.catalog.getPlanSummariesWithLogo([...new Set(rows.map((row) => row.planId))])).map((plan) => [
        plan.planId,
        plan,
      ]),
    );
    const departmentIds = new Set(rows.flatMap((row) => (row.departmentId === null ? [] : [row.departmentId])));
    const departments = new Map(
      (departmentIds.size === 0 ? [] : await this.organizationReads.getDepartmentBriefs([...departmentIds])).map(
        (department) => [department.id, department],
      ),
    );

    return rows.map((row) => {
      const plan = plans.get(row.planId);

      return toMissingPeriod(row, {
        plan: {
          planId: row.planId,
          planName: plan?.planName ?? '',
          applicationName: plan?.applicationName ?? '',
          logoUrl: plan?.applicationLogoUrl ?? null,
        },
        department:
          row.departmentId === null
            ? null
            : { id: row.departmentId, name: departments.get(row.departmentId)?.name ?? '' },
      });
    });
  }
}

/** An invoice that was not returned names one of the months the payment pays for. */
const isInvoiced = (period: PaymentPeriod, invoiced: ReadonlySet<string>): boolean =>
  coveredMonthsOf(period).some((month) => invoiced.has(month));

const linkIdOf = (row: MissingInvoicePeriod): string =>
  row.link.kind === 'REQUEST'
    ? row.link.requestId
    : row.link.kind === 'SUBSCRIPTION'
      ? row.link.subscriptionId
      : row.link.licenseLotId;

/** The oldest due day first, then the link and the month: no two periods share all three. */
const byDueDay = (a: MissingInvoicePeriod, b: MissingInvoicePeriod): number =>
  a.dueDate.localeCompare(b.dueDate) ||
  linkIdOf(a).localeCompare(linkIdOf(b)) ||
  a.serviceMonth.localeCompare(b.serviceMonth);
