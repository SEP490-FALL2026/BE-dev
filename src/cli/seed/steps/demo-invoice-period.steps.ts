import { addDays, as, listAll, tag } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import {
  INVOICE_PERIOD_SEEDS,
  invoicePeriodNumber,
  type InvoicePeriodSeedSpec,
  type InvoicePeriodTarget,
} from '../fixture/shared-demo-v5/invoice-period';
import { subscriptionMonthlyPriceOf, subscriptionPrimaryPlan } from './catalog.steps';
import { seatsInMonth, subscriptionExchangeFor } from './seat-history.policy';
import type { InvoiceRow } from './demo-documents.steps';
import { uploadDocument } from './file-kit';
import { financePerson, money } from './finance-kit';
import { invoicePdf } from './pdf-builders';

export interface MissingPeriodRow {
  linkKind: 'REQUEST' | 'SUBSCRIPTION';
  subscriptionId: string | null;
  servicePeriodMonth: string;
  paymentDate: string;
  dueDate: string;
}

export interface SelectedSeedSlot {
  servicePeriodMonth: string;
  missing: MissingPeriodRow | null;
}

function existingSeedRowsByMonth(
  appCode: string,
  rows: readonly InvoiceRow[],
): Array<{ month: string; row: InvoiceRow }> {
  const pattern = new RegExp(`^W9-INV-${appCode}-(\\d{4})(\\d{2})$`);
  const found: Array<{ month: string; row: InvoiceRow }> = [];
  for (const row of rows) {
    const match = pattern.exec(row.vendorInvoiceNumber);
    if (match) found.push({ month: `${match[1]}-${match[2]}`, row });
  }
  return found.sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * Picks P3 (oldest) and P2 (second oldest) periods of `subscriptionId` outside D0's calendar month (SPEC S7.3, F-10):
 * prefers months already seeded via `W9-INV-<APP>-YYYYMM`, filling only missing roles from `GET /purchase-invoices/missing-periods`.
 */
export function selectSeedPeriods(
  rows: readonly MissingPeriodRow[],
  subscriptionId: string,
  today: string,
  existingMonths: readonly string[] = [],
  requireP2 = true,
): { p3: SelectedSeedSlot; p2: SelectedSeedSlot | null } | null {
  const currentMonth = today.slice(0, 7);
  const candidates = rows
    .filter(
      (row) =>
        row.linkKind === 'SUBSCRIPTION' &&
        row.subscriptionId === subscriptionId &&
        row.servicePeriodMonth !== currentMonth,
    )
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  const prior = [...new Set(existingMonths.filter((m) => m !== currentMonth))].sort();
  const findMissing = (month: string) => candidates.find((c) => c.servicePeriodMonth === month) ?? null;

  let p3: SelectedSeedSlot | null = null;
  if (prior[0]) {
    p3 = { servicePeriodMonth: prior[0], missing: findMissing(prior[0]) };
  } else if (candidates[0]) {
    p3 = { servicePeriodMonth: candidates[0].servicePeriodMonth, missing: candidates[0] };
  }
  if (!p3) return null;

  let p2: SelectedSeedSlot | null = null;
  if (prior[1]) {
    p2 = { servicePeriodMonth: prior[1], missing: findMissing(prior[1]) };
  } else {
    const next = candidates.find((c) => c.servicePeriodMonth > p3.servicePeriodMonth);
    if (next) p2 = { servicePeriodMonth: next.servicePeriodMonth, missing: next };
  }
  if (requireP2 && !p2) return null;

  return { p3, p2 };
}

function isAlreadyBackdated(createdAt: string, today: string, days: number): boolean {
  return createdAt.slice(0, 10) <= addDays(today, -days);
}

function specInvoicesSatisfied(spec: InvoicePeriodSeedSpec, rows: readonly InvoiceRow[]): boolean {
  const existing = existingSeedRowsByMonth(spec.appCode, rows);
  if (existing.length === 0 || existing[0].row.state !== spec.p3Target) return false;
  if (spec.p2Target) {
    return existing.length >= 2 && existing[1].row.state === spec.p2Target;
  }
  return true;
}

function subscriptionFacts(ctx: DemoRunContext, subscriptionKey: string, servicePeriodMonth: string) {
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subscriptionKey);
  if (!sub) throw new Error(`The fixture has no subscription ${subscriptionKey}`);
  const planKey = subscriptionPrimaryPlan(sub);
  const app = ctx.fixture.applications.find((candidate) => candidate.plans.some((plan) => plan.key === planKey));
  const plan = app?.plans.find((candidate) => candidate.key === planKey);
  const vendorName = app?.vendorName ?? subscriptionKey;
  const productName = app && plan ? `${app.name} — ${plan.name}` : vendorName;
  const quantity = seatsInMonth(ctx, subscriptionKey, planKey, servicePeriodMonth);
  const unitPrice = BigInt(sub.unitPrice?.amount ?? subscriptionMonthlyPriceOf(sub, undefined));
  const exchange = subscriptionExchangeFor(sub, quantity, ctx.today);
  return { responsible: sub.responsible, vendorName, productName, quantity, unitPrice, exchange };
}

async function submitPeriodInvoice(
  ctx: DemoRunContext,
  subscriptionKey: string,
  subscriptionId: string,
  servicePeriodMonth: string,
  number: string,
): Promise<InvoiceRow> {
  const facts = subscriptionFacts(ctx, subscriptionKey, servicePeriodMonth);
  const admin = await as(ctx, facts.responsible);
  const netAmount = (facts.unitPrice * BigInt(facts.quantity)).toString();
  const ex = facts.exchange;
  const pdf = await invoicePdf({
    vendorInvoiceNumber: number,
    vendorName: facts.vendorName,
    productName: facts.productName,
    issuedOn: ctx.today,
    servicePeriodMonth,
    quantity: facts.quantity,
    unitPrice: ex ? ex.unitPriceAmount : facts.unitPrice.toString(),
    netAmount: ex ? ex.netOriginalAmount : netAmount,
    ...(ex ? { currency: ex.currency } : {}),
  });
  const documentId = await uploadDocument(ctx, admin, 'PURCHASE_DOCUMENT', pdf);
  const exchange = ex
    ? {
        currency: ex.currency,
        rate: ex.rate,
        rateDate: ex.rateDate ?? ctx.today,
        source: ex.source ?? 'MANUAL',
        netOriginal: { amount: ex.netOriginalAmount },
        cardFeeBp: 0,
      }
    : undefined;
  return ctx.api.call<InvoiceRow>(admin, 'POST', '/purchase-invoices/subscription', {
    subscriptionId,
    vendorInvoiceNumber: number,
    issuedOn: ctx.today,
    servicePeriodMonth,
    quantity: facts.quantity,
    unitPriceOriginal: ex
      ? { amount: ex.unitPriceAmount, currency: ex.currency }
      : { amount: facts.unitPrice.toString(), currency: 'VND' },
    netAmount: money(netAmount),
    paymentSource: 'COMPANY_CARD',
    ...(exchange ? { exchange } : {}),
    documentIds: [documentId],
  });
}

async function submitAndTransitionPeriodInvoice(
  ctx: DemoRunContext,
  finance: string,
  spec: InvoicePeriodSeedSpec,
  subscriptionId: string,
  slot: SelectedSeedSlot,
  target: InvoicePeriodTarget,
  existingRows: InvoiceRow[],
): Promise<boolean> {
  const number = invoicePeriodNumber(spec.appCode, slot.servicePeriodMonth);
  let row = existingRows.find((candidate) => candidate.vendorInvoiceNumber === number);
  if (row && row.state === target) return false;

  if (slot.missing) {
    // `openInvoiceTask` returning `false` means the API sweep already opened the task (N-5): continue without conflict.
    await ctx.accounts.openInvoiceTask!({
      subjectKind: 'SUBSCRIPTION',
      subjectId: subscriptionId,
      paymentDate: slot.missing.paymentDate,
      dueOn: slot.missing.dueDate,
    });
  }

  if (!row) {
    row = await submitPeriodInvoice(ctx, spec.subscriptionKey, subscriptionId, slot.servicePeriodMonth, number);
    existingRows.push(row);
  }

  if (target === 'RETURNED' && row.state === 'SUBMITTED') {
    await ctx.api.call(finance, 'POST', `/purchase-invoices/${row.id}/return`, {
      reason: `${tag(ctx, number)} Hóa đơn kỳ cũ cần đối chiếu lại số lượng; nộp lại bản đúng.`,
    });
  }

  return true;
}

async function readBackdateNeeded(
  ctx: DemoRunContext,
  finance: string,
): Promise<{ subIds: Map<string, string>; needBackdate: { subId: string; days: number }[] } | { conflict: string }> {
  const subIds = new Map<string, string>();
  const needBackdate: { subId: string; days: number }[] = [];
  for (const spec of INVOICE_PERIOD_SEEDS) {
    const subId = ctx.ids.subscriptions.get(spec.subscriptionKey);
    if (!subId) return { conflict: `thiếu thuê bao ${spec.subscriptionKey}` };
    subIds.set(spec.subscriptionKey, subId);
    const detail = await ctx.api.call<{ createdAt: string }>(finance, 'GET', `/subscriptions/${subId}`);
    if (!isAlreadyBackdated(detail.createdAt, ctx.today, spec.backdateDays)) {
      needBackdate.push({ subId, days: spec.backdateDays });
    }
  }
  return { subIds, needBackdate };
}

async function applySpecs(
  ctx: DemoRunContext,
  finance: string,
  subIds: Map<string, string>,
  rows: InvoiceRow[],
  missing: readonly MissingPeriodRow[],
): Promise<{ wrote: boolean; partialApps: string[] }> {
  let wrote = false;
  const partialApps: string[] = [];
  for (const spec of INVOICE_PERIOD_SEEDS) {
    if (specInvoicesSatisfied(spec, rows)) continue;
    const subId = subIds.get(spec.subscriptionKey)!;
    const priorMonths = existingSeedRowsByMonth(spec.appCode, rows).map((e) => e.month);
    const picked = selectSeedPeriods(missing, subId, ctx.today, priorMonths, Boolean(spec.p2Target));
    if (!picked) {
      partialApps.push(spec.appCode);
      continue;
    }
    if (await submitAndTransitionPeriodInvoice(ctx, finance, spec, subId, picked.p3, spec.p3Target, rows)) wrote = true;
    if (
      spec.p2Target &&
      picked.p2 &&
      (await submitAndTransitionPeriodInvoice(ctx, finance, spec, subId, picked.p2, spec.p2Target, rows))
    ) {
      wrote = true;
    }
  }
  return { wrote, partialApps };
}

async function invoicePeriodTasks(ctx: DemoRunContext): Promise<StepOutcome> {
  if (!ctx.accounts.openInvoiceTask) {
    return { status: 'conflict', detail: 'lệnh seed chưa nối writer mở tác vụ hóa đơn kỳ (LocalDemoInvoiceTaskApi)' };
  }
  const finance = await as(ctx, financePerson(ctx));
  const rows = await listAll<InvoiceRow>(ctx, finance, '/purchase-invoices');
  const checked = await readBackdateNeeded(ctx, finance);
  if ('conflict' in checked) return { status: 'conflict', detail: checked.conflict };

  const allInvoicesPresent = INVOICE_PERIOD_SEEDS.every((spec) => specInvoicesSatisfied(spec, rows));
  if (checked.needBackdate.length === 0 && allInvoicesPresent) {
    return { status: 'present', detail: '2 thuê bao đã lùi ngày, 3 hóa đơn kỳ (2 SUBMITTED, 1 RETURNED) đã sẵn sàng' };
  }
  if (ctx.mode === 'plan') {
    return {
      status: 'planned',
      detail: 'Lùi ngày tạo GitHub 120 ngày, Jira 80 ngày và tạo 3 hóa đơn kỳ P2/P3',
    };
  }
  if (!ctx.accounts.backdateSubscription) {
    return { status: 'conflict', detail: 'lệnh seed không lùi được ngày tạo thuê bao' };
  }

  let wrote = false;
  for (const { subId, days } of checked.needBackdate) {
    await ctx.accounts.backdateSubscription(subId, days);
    wrote = true;
  }

  const missing = await listAll<MissingPeriodRow>(ctx, finance, '/purchase-invoices/missing-periods');
  const applied = await applySpecs(ctx, finance, checked.subIds, rows, missing);
  wrote = wrote || applied.wrote;

  if (applied.partialApps.length > 0) {
    return {
      status: wrote ? 'done' : 'present',
      detail: `partial: thiếu kỳ P2/P3 cho ${applied.partialApps.join(', ')}`,
    };
  }

  return {
    status: wrote ? 'done' : 'present',
    detail: 'Đã lùi GitHub 120 ngày, Jira 80 ngày, mở 3 tác vụ và nộp 3 hóa đơn kỳ (2 SUBMITTED, 1 RETURNED)',
  };
}

export const DEMO_INVOICE_PERIOD_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.invoice-period-tasks',
    title: 'Lùi ngày 2 thuê bao (GitHub, Jira) và tạo 3 hóa đơn kỳ P2/P3 (IT Admin, Finance)',
    needs: ['catalog.subscriptions', 'org.accounts', 'demo.purchase-invoices', 'history.invoices'],
    run: invoicePeriodTasks,
  },
];
