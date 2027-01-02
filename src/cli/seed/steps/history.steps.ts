import { DEMO_SEAT_HISTORY_NOTE } from '../../../modules/catalog/public/local-demo/local-demo-seat-history.api';
import { DemoApiError } from '../demo-api-client';
import { dayOffset } from '../demo-dates';
import { as, listAll, person, summarize } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoInvoice, DemoSubscription } from '../fixture/demo-fixture.types';
import { roundUpTo } from './budget-targets';
import { createInvoiceRow, invoiceMove, responsibleOfInvoice, type InvoiceRow } from './demo-documents.steps';
import { financePerson } from './finance-kit';
import { HIRE_DAYS_AGO } from './organization.steps';
import { idleCostOf } from './pool-reserve.policy';
import {
  departmentSpendOf,
  historicalInvoiceSpecs,
  invoiceMonthOf,
  nextMonthOf,
  seatHistoryOf,
  subscriptionExchangeFor,
  subscriptionMonthQuantities,
} from './seat-history.policy';
import { subscriptionPrimaryPlan, subscriptionStartDate } from './subscription-facts.policy';

type Result = { status: StepOutcome['status']; label: string };
type SeedCtx = Pick<DemoRunContext, 'fixture' | 'today'>;

const monthOffsetFrom = (today: string, month: string): number =>
  (Number(month.slice(0, 4)) - Number(today.slice(0, 4))) * 12 +
  (Number(month.slice(5, 7)) - Number(today.slice(5, 7)));

const lastDayOfMonth = (month: string): string => {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${month}-${String(last).padStart(2, '0')}`;
};

/** Closed-year budget base per department (SPEC A3): ENG Y-1 uses `spent / 1.05` rounded up to 100k; others `spent * 1.15` rounded up to 1M. */
export function pastBaseOf(department: string, yearsAgo: 1 | 2, spent: number): number {
  if (department === 'ENG' && yearsAgo === 1) return roundUpTo(Math.ceil(spent / 1.05), 100_000);
  return roundUpTo(Math.ceil(spent * 1.15), 1_000_000);
}

function excludedHistoryMonths(ctx: SeedCtx, subscriptionKey: string): Set<string> {
  const excluded = new Set<string>();
  for (const inv of ctx.fixture.invoices) {
    if (inv.subscription === subscriptionKey && inv.target === 'CONFIRMED') {
      excluded.add(invoiceMonthOf(ctx, inv.serviceMonthOffset ?? 0));
    }
  }
  for (const inv of historicalInvoiceSpecs(ctx)) {
    if (inv.subscription === subscriptionKey) excluded.add(invoiceMonthOf(ctx, inv.serviceMonthOffset ?? 0));
  }
  if (subscriptionKey === 'github' || subscriptionKey === 'jira') {
    excluded.add(invoiceMonthOf(ctx, -3));
    excluded.add(invoiceMonthOf(ctx, -2));
  }
  return excluded;
}

/**
 * Historical invoice months (`HIST-<APP>-<YYYYMM>`) to generate for `subscriptionKey` (SPEC A3, Task 9): every month from
 * start through month -1, minus confirmed fixture invoices, `historicalInvoiceSpecs`, and GitHub/Jira months -3 & -2.
 */
export function historyInvoiceMonths(ctx: SeedCtx, subscriptionKey: string): string[] {
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subscriptionKey);
  if (!sub || !sub.history || sub.history === 'SEED_MONTH') return [];

  const startMonth = subscriptionStartDate(ctx, sub).slice(0, 7);
  const endMonth = invoiceMonthOf(ctx, -1);
  if (startMonth > endMonth) return [];

  const excluded = excludedHistoryMonths(ctx, subscriptionKey);
  const out: string[] = [];
  for (let month = startMonth; month <= endMonth; month = nextMonthOf(month)) {
    if (!excluded.has(month)) out.push(month);
  }
  return out;
}

function historySubscriptionsOf(fixture: DemoRunContext['fixture']): DemoSubscription[] {
  return fixture.subscriptions.filter((sub) => Boolean(sub.history && sub.history !== 'SEED_MONTH'));
}

async function oneSeatLine(
  ctx: DemoRunContext,
  admin: string,
  sub: DemoSubscription,
  line: { id: string; plan: { id: string } },
  planKey: string,
): Promise<Result> {
  const label = `${sub.key}/${planKey}`;
  const { steps } = seatHistoryOf(ctx, sub.key, planKey);
  if (steps.length === 0) return { status: 'present', label };

  if (ctx.mode === 'plan') {
    const existing = await listAll<{ note: string | null }>(ctx, admin, `/subscription-lines/${line.id}/seat-changes`);
    return {
      status: existing.some((row) => row.note === DEMO_SEAT_HISTORY_NOTE) ? 'present' : 'planned',
      label,
    };
  }
  if (!ctx.accounts.recordSeatHistory) {
    throw new Error('DemoAccountsPort.recordSeatHistory is required to seed historical seat counts.');
  }
  const recordedByEmployeeId = ctx.ids.employees.get(sub.responsible);
  if (!recordedByEmployeeId) throw new Error(`Missing employee id for ${sub.responsible}`);
  const written = await ctx.accounts.recordSeatHistory({
    subscriptionLineId: line.id,
    steps,
    recordedByEmployeeId,
  });
  return { status: written > 0 ? 'done' : 'present', label };
}

async function historySeats(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const sub of historySubscriptionsOf(ctx.fixture)) {
    const subId = ctx.ids.subscriptions.get(sub.key);
    if (!subId) return { status: 'conflict', detail: `${sub.key}: chưa có id thuê bao` };
    const admin = await as(ctx, sub.responsible);
    const detail = await ctx.api.call<{
      startDate?: string | null;
      lines?: Array<{ id: string; plan: { id: string } }>;
    }>(admin, 'GET', `/subscriptions/${subId}`);
    if (detail.startDate && detail.startDate > subscriptionStartDate(ctx, sub)) {
      return { status: 'conflict', detail: 'Database này nạp bằng bản chưa có lịch sử; phải xóa và nạp lại' };
    }
    const planKeys = sub.lines ? sub.lines.map((l) => l.plan) : [subscriptionPrimaryPlan(sub)];
    for (const planKey of planKeys) {
      const planId = ctx.ids.plans.get(planKey);
      const line = detail.lines?.find((candidate) => candidate.plan.id === planId);
      if (!line) return { status: 'conflict', detail: `${sub.key}/${planKey}: không thấy dòng thuê bao` };
      results.push(await oneSeatLine(ctx, admin, sub, line, planKey));
    }
  }
  return summarize(results);
}

async function cycleExists(ctx: DemoRunContext, finance: string, year: number): Promise<boolean> {
  try {
    await ctx.api.call(finance, 'GET', `/budget-cycles/${year}`);
    return true;
  } catch (error) {
    if (error instanceof DemoApiError && error.status === 404) return false;
    throw error;
  }
}

function hiredOnOf(ctx: DemoRunContext, code: string): string {
  const p = person(ctx, code);
  return dayOffset(ctx.today, -(p.hireDaysAgo ?? HIRE_DAYS_AGO));
}

function pastYearPeople(ctx: DemoRunContext, year: number) {
  const fin1Code = financePerson(ctx);
  const finHCode = ctx.fixture.departments.find((d) => d.code === 'FIN')?.head ?? fin1Code;
  const fin1Hired = hiredOnOf(ctx, fin1Code);
  const preparerCode = fin1Hired <= `${year - 1}-12-15` ? fin1Code : finHCode;
  const approverCode = ctx.fixture.approvalRoles.SPENDING_APPROVER;
  const preparerId = ctx.ids.employees.get(preparerCode);
  const approverId = ctx.ids.employees.get(approverCode);
  if (!preparerId || !approverId) throw new Error('Missing employee id for past budget preparer/approver.');
  return {
    preparer: { employeeId: preparerId, hiredOn: hiredOnOf(ctx, preparerCode) },
    approver: { employeeId: approverId, hiredOn: hiredOnOf(ctx, approverCode) },
  };
}

async function recordOnePastBudgetYear(ctx: DemoRunContext, year: number, yearsAgo: 1 | 2): Promise<Result> {
  const spend = departmentSpendOf(ctx, year);
  const versions = [...spend.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([dept, amount]) => {
      const costCenterId = ctx.ids.costCenters.get(dept);
      if (!costCenterId) throw new Error(`Missing costCenterId for ${dept}`);
      const base = pastBaseOf(dept, yearsAgo, amount);
      return { costCenterId, baseMinor: BigInt(base), reserveMinor: BigInt(Math.round(base * 0.1)) };
    });
  const poolIdle = idleCostOf(ctx, year, 12);
  const poolReserve = Math.max(1_000_000, roundUpTo(Math.ceil(poolIdle * 1.2), 1_000_000));
  const allocated = versions.reduce((sum, v) => sum + Number(v.baseMinor + v.reserveMinor), 0);
  const ceiling = roundUpTo(Math.ceil((allocated + poolReserve) * 1.15), 1_000_000);
  const outcome = await ctx.accounts.recordClosedBudgetYear!({
    year,
    ceilingMinor: BigInt(ceiling),
    poolReserveMinor: BigInt(poolReserve),
    versions,
    people: pastYearPeople(ctx, year),
  });
  return { status: outcome === 'RECORDED' ? 'done' : 'present', label: `ngân sách ${year}` };
}

async function historyBudgets(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const currentYear = Number(ctx.today.slice(0, 4));
  const years: readonly [number, number] = [currentYear - 2, currentYear - 1];
  const presentFlags = [await cycleExists(ctx, finance, years[0]), await cycleExists(ctx, finance, years[1])];
  if (presentFlags[0] && presentFlags[1]) return { status: 'present', detail: `kỳ ${years[0]}, ${years[1]} đã có` };
  if (ctx.mode === 'plan') return { status: 'planned', detail: `ghi kỳ ${years.join(', ')}` };
  if (!ctx.accounts.chargeClosedSeatMonths || !ctx.accounts.recordClosedBudgetYear) {
    throw new Error('DemoAccountsPort.chargeClosedSeatMonths and recordClosedBudgetYear are required.');
  }
  await ctx.accounts.chargeClosedSeatMonths(years[0], 12);
  await ctx.accounts.chargeClosedSeatMonths(years[1], 12);

  const results: Result[] = [];
  for (let i = 0; i < years.length; i++) {
    if (presentFlags[i]) results.push({ status: 'present', label: `ngân sách ${years[i]}` });
    else results.push(await recordOnePastBudgetYear(ctx, years[i], (currentYear - years[i]) as 1 | 2));
  }
  return summarize(results);
}

function buildHistoryInvoiceSpec(ctx: DemoRunContext, sub: DemoSubscription, month: string): DemoInvoice {
  const { quantity, lineQuantities } = subscriptionMonthQuantities(ctx, sub, month);
  const issuedOn = lastDayOfMonth(month);
  const exchange = subscriptionExchangeFor(sub, quantity, issuedOn);
  return {
    number: `HIST-${sub.key.toUpperCase()}-${month.replace('-', '')}`,
    subscription: sub.key,
    quantity,
    ...(lineQuantities ? { lineQuantities } : {}),
    ...(exchange ? { exchange } : {}),
    serviceMonthOffset: monthOffsetFrom(ctx.today, month),
    issuedOn,
    target: 'CONFIRMED',
  };
}

function shouldSkipHistoryInvoice(
  subId: string,
  month: string,
  specNumber: string,
  rows: readonly InvoiceRow[],
): boolean {
  const compact = month.replace('-', '');
  return rows.some((row) => {
    if (row.subscriptionId !== subId || row.servicePeriodMonth !== month) return false;
    if (row.vendorInvoiceNumber === specNumber) return false;
    if (row.state !== 'RETURNED') return true;
    return /^W9-INV-[A-Z0-9-]+-\d{6}$/.test(row.vendorInvoiceNumber) && row.vendorInvoiceNumber.endsWith(compact);
  });
}

async function confirmHistoryInvoiceQuietly(ctx: DemoRunContext, finance: string, invoiceId: string): Promise<void> {
  const finCode = financePerson(ctx);
  const employeeId = ctx.ids.employees.get(finCode);
  const appUserId = ctx.ids.appUsers.get(finCode);
  if (!employeeId || !appUserId || !ctx.accounts.issueQuietSigningCode) {
    throw new Error('Missing Finance ids or issueQuietSigningCode for historical invoice signing.');
  }
  const sentTo = `${person(ctx, finCode).email}@${ctx.fixture.emailDomain}`;
  const issued = await ctx.accounts.issueQuietSigningCode(invoiceId, { employeeId, appUserId, sentTo });
  await ctx.api.call(finance, 'POST', `/purchase-invoices/${invoiceId}/confirmation`, {
    challengeId: issued.challengeId,
    code: issued.code,
    statementAccepted: true,
    statementVersion: issued.statementVersion,
  });
}

async function markHistoryNotificationsRead(ctx: DemoRunContext, rows: readonly InvoiceRow[]): Promise<number> {
  const histIds = new Set(rows.filter((r) => r.vendorInvoiceNumber.startsWith('HIST-')).map((r) => r.id));
  if (histIds.size === 0) return 0;
  const actorCodes = [
    ...new Set([financePerson(ctx), ...historySubscriptionsOf(ctx.fixture).map((s) => s.responsible)]),
  ];
  let marked = 0;
  for (const code of actorCodes) {
    const actor = await as(ctx, code);
    const toMark: string[] = [];
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages) {
      const res = await ctx.api.call<{
        items: Array<{ id: string; params?: Record<string, unknown> }>;
        pagination: { totalPages: number };
      }>(actor, 'GET', `/notifications?page=${page}&pageSize=50&unreadOnly=true`);
      totalPages = res.pagination.totalPages;
      for (const item of res.items) {
        if (typeof item.params?.purchaseInvoiceId === 'string' && histIds.has(item.params.purchaseInvoiceId)) {
          toMark.push(item.id);
        }
      }
      page += 1;
    }
    for (const id of toMark) {
      await ctx.api.call(actor, 'POST', `/notifications/${id}/read`);
      marked += 1;
    }
  }
  return marked;
}

async function oneHistoryInvoice(
  ctx: DemoRunContext,
  finance: string,
  sub: DemoSubscription,
  subId: string,
  month: string,
  rows: InvoiceRow[],
): Promise<Result | null> {
  const spec = buildHistoryInvoiceSpec(ctx, sub, month);
  if (shouldSkipHistoryInvoice(subId, month, spec.number, rows)) return null;
  const move = invoiceMove(spec, rows);
  if (move === 'present' || move === 'conflict') return { status: move, label: spec.number };
  if (ctx.mode === 'plan') return { status: 'planned', label: spec.number };

  const admin = await as(ctx, responsibleOfInvoice(ctx, spec));
  const row = await createInvoiceRow(ctx, admin, spec, rows);
  await confirmHistoryInvoiceQuietly(ctx, finance, row.id);
  row.state = 'CONFIRMED';
  return { status: 'done', label: spec.number };
}

async function historyInvoices(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const rows = await listAll<InvoiceRow>(ctx, finance, '/purchase-invoices');
  const results: Result[] = [];
  for (const sub of historySubscriptionsOf(ctx.fixture)) {
    const subId = ctx.ids.subscriptions.get(sub.key);
    if (!subId) return { status: 'conflict', detail: `${sub.key}: chưa có id thuê bao` };
    for (const month of historyInvoiceMonths(ctx, sub.key)) {
      const outcome = await oneHistoryInvoice(ctx, finance, sub, subId, month, rows);
      if (outcome) results.push(outcome);
    }
  }
  const summary = summarize(results);
  if (ctx.mode === 'apply') {
    const marked = await markHistoryNotificationsRead(ctx, rows);
    if (marked > 0 && summary.status === 'present') {
      return { status: 'done', detail: `đã đánh dấu đọc ${marked} thông báo hóa đơn HIST-` };
    }
  }
  return summary;
}

export const HISTORY_SEATS_STEP: DemoStep = {
  key: 'history.seats',
  title: 'Sổ ghế lịch sử hai năm cũ theo từng thuê bao (IT Admin)',
  needs: ['catalog.subscriptions'],
  run: historySeats,
};

export const HISTORY_BUDGETS_STEP: DemoStep = {
  key: 'history.budgets',
  title: 'Seat-tháng và ngân sách đã đóng hai năm cũ (Finance)',
  needs: ['budget.year', 'finance.cost-centers', 'org.approval-roles'],
  run: historyBudgets,
};

export const HISTORY_INVOICES_STEP: DemoStep = {
  key: 'history.invoices',
  title: 'Hóa đơn lịch sử hai năm cũ (nộp và ký thật, không gửi thư)',
  needs: ['demo.purchase-invoices', 'history.seats'],
  run: historyInvoices,
};
