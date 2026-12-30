import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { Prisma } from '../../../src/generated/prisma/client';
import { SeatPurchaseInvoiceDueService } from '../../../src/modules/licensing/shared-pool/seat-purchase-invoice-due.service';
import { PurchaseInvoiceRepo } from '../../../src/modules/requests/purchase-invoice/purchase-invoice.repo';
import { PurchaseInvoiceSubmissionService } from '../../../src/modules/requests/purchase-invoice/purchase-invoice-submission.service';
import { createActivatedAccount, type ApiAccount } from '../../support/api-accounts';
import { InvoiceHarness } from '../../support/invoice-harness';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';

const h = new InvoiceHarness();
let recorder: ApiAccount;
let successor: ApiAccount;
let outsider: ApiAccount;
let purchaseNumber = 9000;
const api = (method: 'post' | 'get', suffix: string, account: ApiAccount) =>
  request(h.server())[method](`/api/v1/purchase-invoices${suffix}`).set(h.as(account));
const errorOf = (response: request.Response | undefined): unknown =>
  (response?.body as { error?: unknown } | undefined)?.error;
const invoiceOf = (response: request.Response) => h.dataOf<{ id: string }>(response);

beforeAll(async () => {
  await h.start();
  recorder = await handOthersToSecondItAdmin(h);
  const makeIt = (code: string) =>
    createActivatedAccount(h.ctx, h.seed, {
      code,
      email: `${code.toLowerCase()}@acme.vn`,
      role: 'IT_ADMIN',
      admin: h.admin,
    });
  successor = await makeIt('D3-R13-IT3');
  outsider = await makeIt('D3-R13-IT4');
}, 240_000);

afterAll(async () => h.stop());

async function purchase(by: ApiAccount = recorder, subscriptionId?: string) {
  const subscription = subscriptionId ?? (await h.subscription(10, 'K2'));
  await h.ctx.sql.query(
    `UPDATE subscriptions SET original_unit_price_minor = 1500, original_currency = 'USD' WHERE id = $1`,
    [subscription],
  );
  const { rows } = await h.ctx.sql.query<{ line_id: string; purchase_id: string }>(
    `INSERT INTO seat_purchases (id, organization_id, subscription_line_id, code, kind, purchased_on, quantity,
          invoice_obligation, invoice_due_on, recorded_by_employee_id)
     SELECT gen_random_uuid(), $1, id, $2, 'TOP_UP', $3::date, 2, 'WORKING_DAYS', $3::date + 9, $4
       FROM subscription_lines WHERE subscription_id = $5
     RETURNING subscription_line_id AS line_id, id AS purchase_id`,
    [
      h.seed.organizationId,
      `MUA-${String(++purchaseNumber).padStart(6, '0')}`,
      `${h.year}-09-01`,
      by.employeeId,
      subscription,
    ],
  );
  expect(rows).toHaveLength(1);
  return { link: { subscriptionId: subscription, seatPurchaseId: rows[0].purchase_id }, lineId: rows[0].line_id };
}

function form() {
  return {
    vendorInvoiceNumber: `D3-${randomUUID()}`,
    issuedOn: h.today(),
    servicePeriodMonth: `${h.year}-09`,
    quantity: 2,
    unitPriceOriginal: { amount: '15', currency: 'USD' },
    netAmount: { amount: '1000000' },
    paymentSource: 'COMPANY_CARD',
  };
}

async function document(account: ApiAccount) {
  const id = randomUUID();
  await h.ctx.sql.query(
    `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes,
        object_key, final_object_key, uploaded_by_app_user_id)
     VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'invoice.pdf', 'application/pdf', 1000, $3, $4, $5)`,
    [id, h.seed.organizationId, `documents/d3/${id}`, `documents/d3/kept-${id}`, account.appUserId],
  );
  return id;
}

const submitBody = async (account: ApiAccount) => ({ ...form(), documentIds: [await document(account)] });
const submitPath = (link: object) => ('seatPurchaseId' in link ? '/seat-purchase' : '/subscription');
const submit = async (account: ApiAccount, link: object, status = 201) =>
  api('post', submitPath(link), account)
    .send({ ...(await submitBody(account)), ...link })
    .expect(status);
const resend = async (invoiceId: string, account: ApiAccount, status = 201) =>
  api('post', `/${invoiceId}/resubmission`, account)
    .send(await submitBody(account))
    .expect(status);
const giveBack = (id: string) =>
  api('post', `/${id}/return`, h.finance).send({ reason: 'Cần bổ sung chứng từ' }).expect(201);
const changeResponsible = (id: string, to: ApiAccount) =>
  request(h.server())
    .post(`/api/v1/subscriptions/${id}/responsible-it-admin`)
    .set('Authorization', `Bearer ${h.admin}`)
    .send({ employeeId: to.employeeId, reason: 'Bàn giao phụ trách' })
    .expect(200);

async function auditOf(id: string) {
  const { rows } = await h.ctx.sql.query<{ after: Record<string, unknown> }>(
    `SELECT "after" FROM audit_events WHERE action = 'PURCHASE_INVOICE.SUBMITTED' AND resource_id = $1`,
    [id],
  );
  expect(rows).toHaveLength(1);
  return rows[0].after;
}

async function notices(id: string, eventKey: string) {
  const { rows } = await h.ctx.sql.query<{ recipient_employee_id: string }>(
    'SELECT recipient_employee_id FROM in_app_notifications WHERE subject_id = $1 AND event_key = $2',
    [id, eventKey],
  );
  return rows.map((row) => row.recipient_employee_id).sort();
}

async function checkRead(id: string, account: ApiAccount, status: number) {
  await api('get', `/${id}`, account).expect(status);
  const { items } = h.dataOf<{ items: Array<{ id: string }> }>(await api('get', '', account).expect(200));
  expect(items.some((item) => item.id === id)).toBe(status === 200);
}

it('VD-12b, VD-58 lets the purchase recorder preview, submit and read their own invoice', async () => {
  const { link } = await purchase();
  await api('post', '/seat-purchase/preview', recorder)
    .send({ ...form(), ...link })
    .expect(200);
  const invoice = invoiceOf(await submit(recorder, link));
  expect(await auditOf(invoice.id)).toMatchObject({
    seatPurchaseId: link.seatPurchaseId,
    submitterCapacity: 'PURCHASE_RECORDER',
  });
  await checkRead(invoice.id, recorder, 200);
});

it('VD-59 prefers the responsible capacity and keeps that invoice hidden from a recorder who did not submit it', async () => {
  for (const by of [recorder, h.it1]) {
    const { link } = await purchase(by);
    const invoice = invoiceOf(await submit(h.it1, link));
    expect(await auditOf(invoice.id)).toMatchObject({
      seatPurchaseId: link.seatPurchaseId,
      submitterCapacity: 'SUBSCRIPTION_RESPONSIBLE',
    });
    await checkRead(invoice.id, recorder, 404);
  }
});

it('VD-60 refuses outsiders and a recorder using their purchase against the wrong subscription', async () => {
  const { link } = await purchase();
  const { link: another } = await purchase();
  for (const [caller, candidate] of [
    [outsider, link],
    [outsider, { ...link, seatPurchaseId: randomUUID() }],
    [recorder, { ...link, seatPurchaseId: another.seatPurchaseId }],
  ] as const) {
    const preview = await api('post', '/seat-purchase/preview', caller)
      .send({ ...form(), ...candidate })
      .expect(403);
    expect(errorOf(preview)).toMatchObject({ code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE' });
    expect(errorOf(await submit(caller, candidate, 403))).toMatchObject({
      code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE',
    });
  }
  const { rowCount } = await h.ctx.sql.query(
    'SELECT 1 FROM purchase_invoices WHERE seat_purchase_id = ANY($1::uuid[])',
    [[link.seatPurchaseId, another.seatPurchaseId]],
  );
  expect(rowCount).toBe(0);
});

it('VD-12b, VD-61 still refuses period, line, and renewal invoices from a recorder', async () => {
  const { link, lineId } = await purchase();
  const subscriptionId = link.subscriptionId;
  for (const selection of [{ subscriptionId }, { subscriptionId, subscriptionLineIds: [lineId] }]) {
    expect(errorOf(await submit(recorder, selection, 403))).toMatchObject({
      code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE',
    });
  }
  await h.ctx.sql.query('UPDATE subscriptions SET renewal_date = $2::date WHERE id = $1', [
    subscriptionId,
    `${h.year}-11-05`,
  ]);
  const renewal = await api('post', '/subscription', recorder)
    .send({
      ...(await submitBody(recorder)),
      servicePeriodMonth: `${h.year}-11`,
      subscriptionId,
    })
    .expect(403);
  expect(errorOf(renewal)).toMatchObject({ code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE' });
});

it('VD-63 authorizes a returned invoice for its original submitter and the current responsible IT Admin', async () => {
  const { link } = await purchase();
  const invoice = invoiceOf(await submit(recorder, link));
  expect(errorOf(await resend(invoice.id, recorder, 403))).toMatchObject({
    code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE',
  });
  await giveBack(invoice.id);
  expect(await notices(invoice.id, `PURCHASE_INVOICE_RETURNED:${invoice.id}`)).toEqual(
    [recorder.employeeId, h.it1.employeeId].sort(),
  );
  expect(errorOf(await resend(invoice.id, outsider, 403))).toMatchObject({
    code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE',
  });
  const own = invoiceOf(await resend(invoice.id, recorder));
  expect(await auditOf(own.id)).toMatchObject({
    submitterCapacity: 'RETURNED_INVOICE_SUBMITTER',
    seatPurchaseId: link.seatPurchaseId,
  });

  for (const [caller, capacity] of [
    [h.it1, 'RETURNED_INVOICE_SUBMITTER'],
    [successor, 'SUBSCRIPTION_RESPONSIBLE'],
  ] as const) {
    const fixture = await purchase();
    const original = invoiceOf(await submit(h.it1, fixture.link));
    await changeResponsible(fixture.link.subscriptionId, successor);
    expect(errorOf(await resend(original.id, h.it1, 403))).toMatchObject({ code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE' });
    await giveBack(original.id);
    expect(errorOf(await resend(original.id, recorder, 403))).toMatchObject({
      code: 'PURCHASE_INVOICE.NOT_RESPONSIBLE',
    });
    const replacement = invoiceOf(await resend(original.id, caller));
    expect(await auditOf(replacement.id)).toMatchObject({
      submitterCapacity: capacity,
      seatPurchaseId: fixture.link.seatPurchaseId,
    });
  }
});

it('VD-64 reminds usable recorder and responsible IT once each, and skips a locked recorder', async () => {
  const { link } = await purchase();
  const service = h.ctx.app.get(SeatPurchaseInvoiceDueService);
  const sweep = () => service.remindOverdue(h.seed.organizationId, `${h.year}-09-11`);
  const recipients = (id: string) => notices(id, `SEAT_PURCHASE_INVOICE_OVERDUE:${id}`);
  await sweep();
  await sweep();
  expect(await recipients(link.seatPurchaseId)).toEqual([recorder.employeeId, h.it1.employeeId].sort());

  const locked = await purchase(outsider);
  await h.ctx.sql.query("UPDATE app_users SET status = 'LOCKED' WHERE id = $1", [outsider.appUserId]);
  await sweep();
  expect(await recipients(locked.link.seatPurchaseId)).toEqual([h.it1.employeeId]);
});

it('VD-65 returns the same nine preview fields for the recorder and the responsible IT Admin', async () => {
  const { link, lineId } = await purchase();
  await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 800000 WHERE id = $1', [lineId]);
  const input = { ...form(), ...link };
  const byRecorder = h.dataOf<object>(await api('post', '/seat-purchase/preview', recorder).send(input).expect(200));
  const byResponsible = h.dataOf<object>(await api('post', '/seat-purchase/preview', h.it1).send(input).expect(200));
  expect(byRecorder).toEqual(byResponsible);
  expect(Object.keys(byRecorder).sort()).toEqual([
    'chargedCostCenter',
    'commitment',
    'flags',
    'label',
    'matchResult',
    'periodCount',
    'periodIndex',
    'sellerName',
    'servicePeriodMonth',
  ]);
});

it('VD-66 notifies responsible IT and the submitter upon confirmation, without duplicates', async () => {
  for (const by of [recorder, h.it1]) {
    const { link } = await purchase();
    const invoice = invoiceOf(await submit(by, link));
    expect((await signPurchaseInvoice(h, invoice.id, h.finance)).status).toBe(201);
    expect(await notices(invoice.id, `PURCHASE_INVOICE_CONFIRMED:${invoice.id}`)).toEqual(
      [...new Set([by.employeeId, h.it1.employeeId])].sort(),
    );
  }
});

it('VD-67 leaves the seat purchase audit keys out of a regular period invoice', async () => {
  const { link } = await purchase();
  const invoice = invoiceOf(await submit(h.it1, { subscriptionId: link.subscriptionId }));
  const audit = await auditOf(invoice.id);
  expect(audit).not.toHaveProperty('seatPurchaseId');
  expect(audit).not.toHaveProperty('submitterCapacity');
});

it('VD-12c refuses a second invoice while the seat purchase already has a pending invoice', async () => {
  const { link } = await purchase();
  const first = invoiceOf(await submit(recorder, link));
  const second = await submit(recorder, link, 409);
  expect(errorOf(second)).toMatchObject({ code: 'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED' });
  const { rows } = await h.ctx.sql.query('SELECT id FROM purchase_invoices WHERE seat_purchase_id = $1', [
    link.seatPurchaseId,
  ]);
  expect(rows).toEqual([{ id: first.id }]);
});

it('VD-62 serializes competing invoices at the seat purchase unique constraint', async () => {
  const { link } = await purchase();
  const repo = h.ctx.app.get(PurchaseInvoiceRepo);
  const service = h.ctx.app.get(PurchaseInvoiceSubmissionService);
  const insert = repo.insert.bind(repo);
  const serve = service.submit.bind(service);
  const [first, second] = await Promise.all([submitBody(recorder), submitBody(h.it1)]);
  const clients: Array<Parameters<typeof insert>[0]> = [];
  const insertCalls: Array<ReturnType<typeof insert>> = [];
  const serverCalls: Array<ReturnType<typeof serve>> = [];
  let releaseGate!: () => void;
  let rejectGate!: (error: Error) => void;
  const gate = new Promise<void>((resolve, reject) => {
    releaseGate = resolve;
    rejectGate = reject;
  });
  const submitSpy = jest.spyOn(service, 'submit').mockImplementation((...args) => {
    const result = serve(...args);
    serverCalls.push(result);
    return result;
  });
  const insertSpy = jest.spyOn(repo, 'insert').mockImplementation(async (...args) => {
    clients.push(args[0]);
    if (clients.length === 2) releaseGate();
    await gate;
    const result = insert(...args);
    insertCalls.push(result);
    return result;
  });
  const gateTimer = setTimeout(() => rejectGate(new Error('VD-62 barrier timeout')), 5_000);
  let tookTooLong = false;
  const reportTimer = setTimeout(() => {
    tookTooLong = true;
    process.stderr.write('VD-62 requests did not finish within 15 s\n');
  }, 15_000);
  const httpCalls = [
    api('post', '/seat-purchase', recorder)
      .send({ ...first, ...link })
      .then((result) => result),
    api('post', '/seat-purchase', h.it1)
      .send({ ...second, ...link })
      .then((result) => result),
  ];
  try {
    const responses = Promise.all(httpCalls);
    await Promise.race([gate, responses]);
    const result = await responses;
    expect(result.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(errorOf(result.find((response) => response.status === 409))).toMatchObject({
      code: 'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED',
    });
    expect(clients).toHaveLength(2);
    expect(clients[0]).not.toBe(clients[1]);
    const dbResults = await Promise.allSettled(insertCalls);
    expect(dbResults.map((entry) => entry.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejected = dbResults.find((entry) => entry.status === 'rejected');
    expect(rejected?.reason).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(rejected?.reason).toMatchObject({ code: 'P2002' });
    expect(JSON.stringify((rejected?.reason as Prisma.PrismaClientKnownRequestError | undefined)?.meta)).toContain(
      'purchase_invoices_seat_purchase_open_key',
    );
    const stored = await h.ctx.sql.query(
      "SELECT 1 FROM purchase_invoices WHERE seat_purchase_id = $1 AND state <> 'RETURNED'",
      [link.seatPurchaseId],
    );
    expect(stored.rowCount).toBe(1);
  } finally {
    clearTimeout(gateTimer);
    clearTimeout(reportTimer);
    rejectGate(new Error('VD-62 cleaning up barrier'));
    await Promise.allSettled(httpCalls);
    await Promise.allSettled(serverCalls);
    await Promise.allSettled(insertCalls);
    insertSpy.mockRestore();
    submitSpy.mockRestore();
  }
  expect(tookTooLong).toBe(false);
}, 90_000);
