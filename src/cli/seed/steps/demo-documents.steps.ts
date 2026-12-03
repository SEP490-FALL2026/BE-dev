import { as, listAll, summarize, tag } from '../demo-step-kit';
import { dayOffset } from '../demo-dates';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoContract, DemoInvoice } from '../fixture/demo-fixture.types';
import { subscriptionMonthlyPriceOf, subscriptionPrimaryPlan } from './catalog.steps';
import { readPageOf } from './invoice-reading-kit';
import { contractPdf, invoicePdf } from './pdf-builders';
import { uploadDocument } from './file-kit';
import { financePerson, money } from './finance-kit';

type Result = { status: StepOutcome['status']; label: string };

export interface InvoiceRow {
  id: string;
  state: string;
  vendorInvoiceNumber: string;
}

const subscriptionOf = (ctx: DemoRunContext, key: string) => {
  const found = ctx.fixture.subscriptions.find((subscription) => subscription.key === key);
  if (!found) throw new Error(`The fixture has no subscription ${key}`);
  return found;
};
const lotOf = (ctx: DemoRunContext, key: string) => {
  const found = ctx.fixture.lots.find((lot) => lot.key === key);
  if (!found) throw new Error(`The fixture has no lot ${key}`);
  return found;
};
const planOf = (ctx: DemoRunContext, planKey: string) =>
  ctx.fixture.applications.flatMap((application) => application.plans).find((plan) => plan.key === planKey);
const vendorNameOf = (ctx: DemoRunContext, applicationKey: string) =>
  ctx.fixture.applications.find((application) => application.key === applicationKey)?.vendorName ?? applicationKey;
const vendorOfPlan = (ctx: DemoRunContext, planKey: string) =>
  ctx.fixture.applications.find((application) => application.plans.some((plan) => plan.key === planKey))?.vendorName ??
  planKey;

export function contractBody(ctx: DemoRunContext, spec: DemoContract) {
  return {
    name: spec.name,
    number: spec.number,
    vendorId: ctx.ids.vendors.get(spec.application),
    effectiveFrom: dayOffset(ctx.today, -200),
    ...(spec.openEnded ? {} : { effectiveTo: dayOffset(ctx.today, 165) }),
    note: `${tag(ctx, 'CONTRACT')} Hợp đồng mô phỏng, gia hạn theo thuê bao.`,
  };
}

/** The IT Admin who makes the contract: the one who answers for its first subscription, else for its first lot. */
function contractAdminOf(ctx: DemoRunContext, spec: DemoContract): string {
  const [subscription] = spec.subscriptions;
  if (subscription) return subscriptionOf(ctx, subscription).responsible;
  const lot = ctx.fixture.lots.find((candidate) => candidate.key === spec.lots?.[0]);
  if (!lot) throw new Error(`The contract ${spec.number} rests on nothing the fixture declares`);

  return lot.responsible;
}

/** A lot rests on a contract by naming it, written by the IT Admin who answers for the lot on the version they read. */
async function linkLot(ctx: DemoRunContext, key: string, contractId: string): Promise<void> {
  const lot = lotOf(ctx, key);
  const lotId = ctx.ids.lots.get(key);
  if (!lotId) throw new Error(`The fixture has no lot ${key}`);
  const owner = await as(ctx, lot.responsible);
  const current = await ctx.api.call<{ updatedAt: string }>(owner, 'GET', `/license-lots/${lotId}`);
  await ctx.api.call(owner, 'PATCH', `/license-lots/${lotId}`, { contractId, expectedUpdatedAt: current.updatedAt });
}

async function oneContract(ctx: DemoRunContext, spec: DemoContract): Promise<Result> {
  const admin = await as(ctx, contractAdminOf(ctx, spec));
  const existing = await listAll<{ id: string; number: string | null }>(ctx, admin, '/contracts');
  if (existing.some((row) => row.number === spec.number)) return { status: 'present', label: spec.number };
  if (ctx.mode === 'plan') return { status: 'planned', label: spec.number };
  const body = contractBody(ctx, spec);
  const { contract } = await ctx.api.call<{ contract: { id: string } }>(admin, 'POST', '/contracts', body);
  for (const key of spec.subscriptions)
    await ctx.api.call(admin, 'POST', `/contracts/${contract.id}/subscriptions`, {
      subscriptionId: ctx.ids.subscriptions.get(key),
    });
  for (const key of spec.lots ?? []) await linkLot(ctx, key, contract.id);
  const pdf = await contractPdf({
    number: spec.number,
    name: spec.name,
    vendor: vendorNameOf(ctx, spec.application),
    effectiveFrom: body.effectiveFrom,
    effectiveTo: body.effectiveTo ?? 'Không thời hạn',
  });
  const documentId = await uploadDocument(ctx, admin, 'CONTRACT_ATTACHMENT', pdf);
  await ctx.api.call(admin, 'POST', `/documents/${documentId}/attach`, { contractId: contract.id });
  return { status: 'done', label: spec.number };
}

async function contracts(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of ctx.fixture.contracts) results.push(await oneContract(ctx, spec));
  return summarize(results);
}

/** What to do with an invoice, from the rows Finance reads: write it, bring it to its state, leave it, or a state it cannot leave (a conflict). */
export function invoiceMove(
  spec: DemoInvoice,
  rows: readonly InvoiceRow[],
): 'create' | 'confirm' | 'return' | 'present' | 'conflict' {
  const row = rows.find((candidate) => candidate.vendorInvoiceNumber === spec.number);
  if (!row) return 'create';
  if (row.state === spec.target) return 'present';
  if (row.state !== 'SUBMITTED') return 'conflict';
  return spec.target === 'CONFIRMED' ? 'confirm' : 'return';
}

/** The key of the plan an invoice pays for. */
function planKeyOfInvoice(ctx: DemoRunContext, spec: DemoInvoice): string {
  if (spec.subscription) return subscriptionPrimaryPlan(subscriptionOf(ctx, spec.subscription));
  if (spec.lot) return lotOf(ctx, spec.lot).plan;
  const planKey = ctx.fixture.requests.find((scenario) => scenario.key === spec.request)?.plan;
  if (!planKey) throw new Error(`Invoice ${spec.number} names neither a subscription, a lot nor a Request with a plan`);

  return planKey;
}

function unitPriceOfInvoice(ctx: DemoRunContext, spec: DemoInvoice): bigint {
  if (spec.subscription) {
    const sub = subscriptionOf(ctx, spec.subscription);

    return BigInt(sub.unitPrice?.amount ?? subscriptionMonthlyPriceOf(sub, undefined));
  }
  if (spec.lot) return BigInt(lotOf(ctx, spec.lot).unitPrice.amount);
  const planKey = planKeyOfInvoice(ctx, spec);
  const plan = planOf(ctx, planKey);
  if (!plan?.referencePrice) throw new Error(`Plan ${planKey} has no referencePrice for invoice ${spec.number}`);

  return BigInt(plan.referencePrice);
}

/** The IT Admin who sends the invoice: named, or the one who answers for the subscription or the lot, or the one in charge of the department of the Request. */
function responsibleOfInvoice(ctx: DemoRunContext, spec: DemoInvoice): string {
  if (spec.responsible) return spec.responsible;
  if (spec.subscription) return subscriptionOf(ctx, spec.subscription).responsible;
  if (spec.lot) return lotOf(ctx, spec.lot).responsible;
  const requester = ctx.fixture.requests.find((scenario) => scenario.key === spec.request)?.requester;
  const department = ctx.fixture.people.find((person) => person.code === requester)?.department;
  const itAdmin = ctx.fixture.departments.find((candidate) => candidate.code === department)?.itAdmin;
  if (!itAdmin) throw new Error(`Invoice ${spec.number} has no IT Admin to send it`);

  return itAdmin;
}

function invoiceLink(ctx: DemoRunContext, spec: DemoInvoice) {
  if (spec.lot) return { licenseLotId: ctx.ids.lots.get(spec.lot) };
  if (spec.request) return { requestId: ctx.ids.requests.get(spec.request) };

  return { subscriptionId: ctx.ids.subscriptions.get(spec.subscription!) };
}

/**
 * Every invoice is for the month of the seed. An invoice of a request for a month before its grant carries the flag `OUTSIDE_TERM` (the plan of
 * the request starts the month it was granted), and the people of the dataset are placed from the day of the seed (D-9), so a past month has
 * no service to bill.
 */
const invoiceMonth = (ctx: DemoRunContext): string => ctx.today.slice(0, 7);

function invoiceFields(ctx: DemoRunContext, spec: DemoInvoice, documentId: string) {
  if (spec.exchange) {
    const netVnd = Math.round(Number(spec.exchange.netOriginalAmount) * Number(spec.exchange.rate));
    return {
      vendorInvoiceNumber: spec.number,
      issuedOn: ctx.today,
      servicePeriodMonth: invoiceMonth(ctx),
      quantity: spec.quantity,
      unitPriceOriginal: { amount: spec.exchange.unitPriceAmount, currency: spec.exchange.currency },
      netAmount: money(String(netVnd)),
      ...(spec.nonDeductibleTaxAmount ? { nonDeductibleTax: money(spec.nonDeductibleTaxAmount) } : {}),
      paymentSource: 'COMPANY_CARD',
      exchange: {
        currency: spec.exchange.currency,
        rate: spec.exchange.rate,
        rateDate: dayOffset(ctx.today, -1),
        source: 'RATE_TABLE' as const,
        netOriginal: { amount: spec.exchange.netOriginalAmount },
        cardFeeBp: 0,
      },
      documentIds: [documentId],
    };
  }
  const price = unitPriceOfInvoice(ctx, spec);

  return {
    vendorInvoiceNumber: spec.number,
    issuedOn: ctx.today,
    servicePeriodMonth: invoiceMonth(ctx),
    quantity: spec.quantity,
    unitPriceOriginal: { amount: price.toString(), currency: 'VND' },
    netAmount: money((price * BigInt(spec.quantity)).toString()),
    ...(spec.nonDeductibleTaxAmount ? { nonDeductibleTax: money(spec.nonDeductibleTaxAmount) } : {}),
    paymentSource: 'COMPANY_CARD',
    documentIds: [documentId],
  };
}

export function invoiceBody(ctx: DemoRunContext, spec: DemoInvoice, documentId: string) {
  return { link: invoiceLink(ctx, spec), ...invoiceFields(ctx, spec, documentId) };
}

/** The PDF of the invoice: the figures IT enters, or the page the simulated reader reads, with the marker of what it finds. */
async function invoiceDocument(ctx: DemoRunContext, admin: string, spec: DemoInvoice): Promise<string> {
  const fields = invoiceFields(ctx, spec, '');
  const planKey = planKeyOfInvoice(ctx, spec);
  const vendorName = vendorOfPlan(ctx, planKey);
  const page = spec.reading
    ? readPageOf(spec.reading, {
        number: spec.number,
        vendor: vendorName,
        plan: planOf(ctx, planKey)?.name ?? planKey,
        today: ctx.today,
      })
    : null;
  const pdf = await invoicePdf({
    vendorInvoiceNumber: spec.number,
    vendorName,
    issuedOn: fields.issuedOn,
    servicePeriodMonth: fields.servicePeriodMonth,
    quantity: spec.quantity,
    unitPrice: fields.unitPriceOriginal.amount,
    netAmount: fields.netAmount.amount,
    ...(page ? { marker: page.marker, pageRows: page.rows } : {}),
  });

  return uploadDocument(ctx, admin, 'PURCHASE_DOCUMENT', pdf);
}

/** The state a reading ends in, by what the marker of its PDF says. */
const READING_END = { OK: 'COMPLETED', UNAVAILABLE: 'FAILED', UNREADABLE: 'NOT_READABLE' } as const;
const READING_WAIT_MS = 180_000;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Asks the simulated reader for the invoice before it is sent, as the IT Admin does (`POST /purchase-invoice-readings`), and waits for the reading to
 * end: the worker of the analyses takes it on its next turn. The reading that ends in `COMPLETED` is what Finance's reconciliation (F5) reads and what
 * the confirmation of the invoice keeps as its snapshot.
 */
async function readInvoice(
  ctx: DemoRunContext,
  admin: string,
  spec: DemoInvoice,
  documentId: string,
): Promise<string | null> {
  if (!spec.reading) return null;
  const subscriptionId = spec.subscription ? ctx.ids.subscriptions.get(spec.subscription) : undefined;
  const kind = spec.lot ? 'LICENSE_LOT' : spec.request ? 'REQUEST' : 'SUBSCRIPTION';
  const accepted = await ctx.api.call<{ readingId: string }>(admin, 'POST', '/purchase-invoice-readings', {
    documentId,
    kind,
    ...(subscriptionId ? { subscriptionId } : {}),
  });
  const expected = READING_END[spec.reading.outcome];
  const deadline = Date.now() + READING_WAIT_MS;
  let status = 'PENDING';
  while (Date.now() < deadline) {
    const { reading } = await ctx.api.call<{ reading: { status: string } }>(
      admin,
      'GET',
      `/purchase-invoice-readings/${accepted.readingId}`,
    );
    status = reading.status;
    if (status === expected) return status;
    if (!['PENDING', 'RUNNING'].includes(status)) break;
    await sleep(2000);
  }
  throw new Error(`The reading of ${spec.number} ended ${status}, not ${expected}`);
}

async function oneInvoice(
  ctx: DemoRunContext,
  finance: string,
  spec: DemoInvoice,
  rows: InvoiceRow[],
): Promise<Result> {
  const label = `${spec.number} → ${spec.target}`;
  const move = invoiceMove(spec, rows);
  if (move === 'present' || move === 'conflict') return { status: move, label };
  if (ctx.mode === 'plan') return { status: 'planned', label };
  const admin = await as(ctx, responsibleOfInvoice(ctx, spec));
  let row = rows.find((candidate) => candidate.vendorInvoiceNumber === spec.number);
  if (!row) {
    const documentId = await invoiceDocument(ctx, admin, spec);
    await readInvoice(ctx, admin, spec, documentId);
    row = await ctx.api.call<InvoiceRow>(admin, 'POST', '/purchase-invoices', invoiceBody(ctx, spec, documentId));
    rows.push(row);
  }
  if (spec.target === 'CONFIRMED') {
    const challenge = await ctx.api.call<{ challengeId: string; statement: { version: string } }>(
      finance,
      'POST',
      `/purchase-invoices/${row.id}/confirmation-challenges`,
    );
    if (!ctx.accounts.readSigningCode) {
      throw new Error('DemoAccountsPort.readSigningCode is required to sign purchase invoices.');
    }
    const code = await ctx.accounts.readSigningCode(challenge.challengeId);
    await ctx.api.call(finance, 'POST', `/purchase-invoices/${row.id}/confirmation`, {
      challengeId: challenge.challengeId,
      code,
      statementAccepted: true,
      statementVersion: challenge.statement.version,
    });
  }
  if (spec.target === 'RETURNED' && row.state === 'SUBMITTED') {
    await ctx.api.call(finance, 'POST', `/purchase-invoices/${row.id}/return`, {
      reason: `${tag(ctx, spec.number)} Hóa đơn thiếu mã số thuế của nhà cung cấp; nộp lại bản đúng.`,
    });
  }
  return { status: 'done', label };
}

async function invoices(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const rows = await listAll<InvoiceRow>(ctx, finance, '/purchase-invoices');
  const results: Result[] = [];
  for (const spec of ctx.fixture.invoices) results.push(await oneInvoice(ctx, finance, spec, rows));
  return summarize(results);
}

const DEMO_MANUAL_RATES: readonly { currency: string; rate: string }[] = [
  { currency: 'USD', rate: '26350' },
  { currency: 'EUR', rate: '28100' },
  { currency: 'AUD', rate: '17200' },
  { currency: 'JPY', rate: '175' },
];

async function exchangeRates(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const existing = await ctx.api.call<{ items: Array<{ currency: string; rateDate: string; source: string }> }>(
    finance,
    'GET',
    `/exchange-rates?page=1&pageSize=100`,
  );
  const manualRows = existing.items.filter((r) => r.source === 'MANUAL');
  if (manualRows.length >= DEMO_MANUAL_RATES.length * 10) {
    return { status: 'present', detail: '40 tỷ giá MANUAL (10 ngày trước hôm nay)' };
  }
  const have = new Set(existing.items.map((r) => `${r.currency}:${r.rateDate}`));
  const missing: Array<{ currency: string; rateDate: string; rate: string }> = [];
  for (let offset = 10; offset >= 1; offset -= 1) {
    const rateDate = dayOffset(ctx.today, -offset);
    for (const item of DEMO_MANUAL_RATES) {
      if (!have.has(`${item.currency}:${rateDate}`)) {
        missing.push({ currency: item.currency, rateDate, rate: item.rate });
      }
    }
  }
  if (missing.length === 0) return { status: 'present', detail: '40 tỷ giá MANUAL (10 ngày trước hôm nay)' };
  if (ctx.mode === 'plan') return { status: 'planned', detail: `Ghi ${missing.length} dòng tỷ giá MANUAL` };
  if (!ctx.accounts.recordExchangeRates) {
    throw new Error('DemoAccountsPort.recordExchangeRates is required to seed MANUAL exchange rates.');
  }
  const inserted = await ctx.accounts.recordExchangeRates(missing);
  if (inserted === 0) return { status: 'present', detail: '40 tỷ giá MANUAL (10 ngày trước hôm nay)' };
  return { status: 'done', detail: `Đã ghi ${inserted} dòng tỷ giá MANUAL (USD/EUR/AUD/JPY, 10 ngày trước hôm nay)` };
}

export const DEMO_DOCUMENT_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.contracts',
    title: 'Năm hợp đồng nhà cung cấp với tệp PDF (IT Admin)',
    needs: ['catalog.subscriptions', 'catalog.lots'],
    run: contracts,
  },
  {
    key: 'demo.exchange-rates',
    title: 'Tỷ giá tham chiếu MANUAL (USD/EUR/AUD/JPY) cho 10 ngày trước hôm nay (Finance)',
    needs: ['org.accounts'],
    run: exchangeRates,
  },
  {
    key: 'demo.purchase-invoices',
    title: 'Mười hai hóa đơn mua W8-INV & W9-INV: ký OTP, GTGT 10%, ngoại tệ USD, chờ ký, bị trả (IT Admin, Finance)',
    needs: [
      'catalog.subscriptions',
      'catalog.lots',
      'requests.R39',
      'requests.R25',
      'org.accounts',
      'ai.switches',
      'demo.exchange-rates',
    ],
    run: invoices,
  },
];
