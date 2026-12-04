import { addDays, as, listAll, tag } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import {
  INVOICE_PERIOD_BACKDATE_DAYS,
  INVOICE_PERIOD_SEEDS,
  invoicePeriodNumber,
  type InvoicePeriodSeedSpec,
  type InvoicePeriodTarget,
} from '../fixture/shared-demo-v5/invoice-period';
import { subscriptionMonthlyPriceOf, subscriptionPrimaryPlan } from './catalog.steps';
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

/**
 * Picks P3 (oldest) and P2 (second oldest) unpaid periods of `subscriptionId` outside D0's calendar month
 * from the API's `GET /purchase-invoices/missing-periods` list (SPEC S7.3).
 */
export function selectSeedPeriods(
  rows: readonly MissingPeriodRow[],
  subscriptionId: string,
  today: string,
): { p3: MissingPeriodRow; p2: MissingPeriodRow } | null {
  const currentMonth = today.slice(0, 7);
  const candidates = rows
    .filter(
      (row) =>
        row.linkKind === 'SUBSCRIPTION' &&
        row.subscriptionId === subscriptionId &&
        row.servicePeriodMonth !== currentMonth,
    )
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  if (candidates.length < 2) return null;
  return { p3: candidates[0], p2: candidates[1] };
}

function isAlreadyBackdated(createdAt: string, today: string): boolean {
  return createdAt.slice(0, 10) <= addDays(today, -INVOICE_PERIOD_BACKDATE_DAYS);
}

function specInvoicesSatisfied(spec: InvoicePeriodSeedSpec, rows: readonly InvoiceRow[]): boolean {
  const prefix = `W9-INV-${spec.appCode}-`;
  const matching = rows.filter((row) => row.vendorInvoiceNumber.startsWith(prefix));
  const targets: InvoicePeriodTarget[] = [spec.p3Target, ...(spec.p2Target ? [spec.p2Target] : [])];
  const wantSubmitted = targets.filter((t) => t === 'SUBMITTED').length;
  const wantReturned = targets.filter((t) => t === 'RETURNED').length;
  const haveSubmitted = matching.filter((r) => r.state === 'SUBMITTED').length;
  const haveReturned = matching.filter((r) => r.state === 'RETURNED').length;
  return haveSubmitted >= wantSubmitted && haveReturned >= wantReturned;
}

function subscriptionFacts(ctx: DemoRunContext, subscriptionKey: string) {
  const sub = ctx.fixture.subscriptions.find((candidate) => candidate.key === subscriptionKey);
  if (!sub) throw new Error(`The fixture has no subscription ${subscriptionKey}`);
  const planKey = subscriptionPrimaryPlan(sub);
  const vendorName =
    ctx.fixture.applications.find((app) => app.plans.some((plan) => plan.key === planKey))?.vendorName ??
    subscriptionKey;
  const quantity = sub.quantity ?? sub.lines?.[0]?.quantity ?? 1;
  const unitPrice = BigInt(sub.unitPrice?.amount ?? subscriptionMonthlyPriceOf(sub, undefined));
  return { responsible: sub.responsible, vendorName, quantity, unitPrice };
}

async function submitAndTransitionPeriodInvoice(
  ctx: DemoRunContext,
  finance: string,
  spec: InvoicePeriodSeedSpec,
  subscriptionId: string,
  period: MissingPeriodRow,
  target: InvoicePeriodTarget,
  existingRows: InvoiceRow[],
): Promise<boolean> {
  const number = invoicePeriodNumber(spec.appCode, period.servicePeriodMonth);
  let row = existingRows.find((candidate) => candidate.vendorInvoiceNumber === number);
  if (row && row.state === target) return false;

  // `openInvoiceTask` returning `false` means the API sweep already opened the task (N-5): continue without conflict.
  await ctx.accounts.openInvoiceTask!({
    subjectKind: 'SUBSCRIPTION',
    subjectId: subscriptionId,
    paymentDate: period.paymentDate,
    dueOn: period.dueDate,
  });

  if (!row) {
    const facts = subscriptionFacts(ctx, spec.subscriptionKey);
    const admin = await as(ctx, facts.responsible);
    const netAmount = (facts.unitPrice * BigInt(facts.quantity)).toString();
    const pdf = await invoicePdf({
      vendorInvoiceNumber: number,
      vendorName: facts.vendorName,
      issuedOn: ctx.today,
      servicePeriodMonth: period.servicePeriodMonth,
      quantity: facts.quantity,
      unitPrice: facts.unitPrice.toString(),
      netAmount,
    });
    const documentId = await uploadDocument(ctx, admin, 'PURCHASE_DOCUMENT', pdf);
    row = await ctx.api.call<InvoiceRow>(admin, 'POST', '/purchase-invoices', {
      link: { subscriptionId },
      vendorInvoiceNumber: number,
      issuedOn: ctx.today,
      servicePeriodMonth: period.servicePeriodMonth,
      quantity: facts.quantity,
      unitPriceOriginal: { amount: facts.unitPrice.toString(), currency: 'VND' },
      netAmount: money(netAmount),
      paymentSource: 'COMPANY_CARD',
      documentIds: [documentId],
    });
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
): Promise<{ subIds: Map<string, string>; needBackdate: string[] } | { conflict: string }> {
  const subIds = new Map<string, string>();
  const needBackdate: string[] = [];
  for (const spec of INVOICE_PERIOD_SEEDS) {
    const subId = ctx.ids.subscriptions.get(spec.subscriptionKey);
    if (!subId) return { conflict: `thiếu thuê bao ${spec.subscriptionKey}` };
    subIds.set(spec.subscriptionKey, subId);
    const detail = await ctx.api.call<{ createdAt: string }>(finance, 'GET', `/subscriptions/${subId}`);
    if (!isAlreadyBackdated(detail.createdAt, ctx.today)) needBackdate.push(subId);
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
    const picked = selectSeedPeriods(missing, subId, ctx.today);
    if (!picked) {
      partialApps.push(spec.appCode);
      continue;
    }
    if (await submitAndTransitionPeriodInvoice(ctx, finance, spec, subId, picked.p3, spec.p3Target, rows)) wrote = true;
    if (
      spec.p2Target &&
      (await submitAndTransitionPeriodInvoice(ctx, finance, spec, subId, picked.p2, spec.p2Target, rows))
    ) {
      wrote = true;
    }
  }
  return { wrote, partialApps };
}

async function invoicePeriodTasks(ctx: DemoRunContext): Promise<StepOutcome> {
  if (!ctx.accounts.openInvoiceTask) {
    return { status: 'present', detail: 'invoiceTasks writer chưa nối (chờ T5B.3)' };
  }
  const finance = await as(ctx, financePerson(ctx));
  const rows = await listAll<InvoiceRow>(ctx, finance, '/purchase-invoices');
  const checked = await readBackdateNeeded(ctx, finance);
  if ('conflict' in checked) return { status: 'conflict', detail: checked.conflict };

  const allInvoicesPresent = INVOICE_PERIOD_SEEDS.every((spec) => specInvoicesSatisfied(spec, rows));
  if (checked.needBackdate.length === 0 && allInvoicesPresent) {
    return { status: 'present', detail: '3 thuê bao đã lùi ngày, 4 hóa đơn kỳ (2 SUBMITTED, 2 RETURNED) đã sẵn sàng' };
  }
  if (ctx.mode === 'plan') {
    return {
      status: 'planned',
      detail: 'Lùi ngày tạo 3 thuê bao (Canva, Adobe, Jira) 80 ngày và tạo 4 hóa đơn kỳ P2/P3',
    };
  }
  if (!ctx.accounts.backdateSubscription) {
    return { status: 'conflict', detail: 'lệnh seed không lùi được ngày tạo thuê bao' };
  }

  let wrote = false;
  for (const subId of checked.needBackdate) {
    await ctx.accounts.backdateSubscription(subId, INVOICE_PERIOD_BACKDATE_DAYS);
    wrote = true;
  }

  const missing = await listAll<MissingPeriodRow>(ctx, finance, '/purchase-invoices/missing-periods');
  const applied = await applySpecs(ctx, finance, checked.subIds, rows, missing);
  wrote = wrote || applied.wrote;

  if (applied.partialApps.length > 0) {
    return {
      status: wrote ? 'done' : 'present',
      detail: `partial: thiếu kỳ P2/P3 cho ${applied.partialApps.join(', ')} (thuê bao seed bắt đầu 01/01)`,
    };
  }

  return {
    status: wrote ? 'done' : 'present',
    detail: 'Đã lùi 3 thuê bao 80 ngày, mở 4 tác vụ và nộp 4 hóa đơn kỳ (2 SUBMITTED, 2 RETURNED)',
  };
}

export const DEMO_INVOICE_PERIOD_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.invoice-period-tasks',
    title: 'Lùi ngày 3 thuê bao (Canva, Adobe, Jira) và tạo 4 hóa đơn kỳ P2/P3 (IT Admin, Finance)',
    needs: ['catalog.subscriptions', 'org.accounts', 'demo.purchase-invoices'],
    run: invoicePeriodTasks,
  },
];
