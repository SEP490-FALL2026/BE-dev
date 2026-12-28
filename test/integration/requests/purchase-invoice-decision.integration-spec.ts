import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { BudgetsApi } from '../../../src/modules/budgets/public/budgets.api';
import type { ApiAccount } from '../../support/api-accounts';
import { InvoiceHarness } from '../../support/invoice-harness';
import { issueSigningChallenge, signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import { pretendBusinessToday } from '../../support/pretend-today';
import { takeOwnerOff } from '../../support/shared-pool-subscription';
import type { Unit } from '../../support/spend-harness';
import { liftWithdrawalAfterDecisionRefusal } from '../../support/withdrawal-after-decision';

const h = new InvoiceHarness();
const M = 1_000_000;

interface Wire {
  id: string;
  state: string;
  matchResult: string;
  invoiceId: string | null;
  returnReason: string | null;
  decidedBy: { employeeId: string } | null;
}
interface InvoiceRow {
  commitment_id: string | null;
  cost_center_id: string | null;
  unallocated_reason: string | null;
  department_id: string | null;
  service_month: string;
  applied_minor: string;
  actual_cost_minor: string;
  match_result: string;
  recorded_by_employee_id: string;
}

/**
 * What Finance decides on a purchase invoice (`PI-1.6`, `QĐ-111u`, `QĐ-111v`): signing the money out writes the one invoice, booked to the month
 * and the year of the period, never by the person who submitted it, and returning it needs a reason and writes nothing. On real PostgreSQL.
 */
afterEach(() => jest.restoreAllMocks());

describe('Finance signs or returns a purchase invoice over PostgreSQL (integration; PI-1.6, T-PI)', () => {
  /** The plan of the requests whose invoices go into their commitment: a `K1` (a personal account), whose cost follows the person who holds it. */
  let plan: string;
  let subscriptionId: string;
  /** A plan of the shared pool (`K2`): its invoices are lines of the pool, whatever they are linked to (`QĐ-104c`(3), B3B-01). */
  let poolPlan: string;
  let poolSubscriptionId: string;
  let counter = 0;
  let numbers = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    subscriptionId = await h.subscription(20, 'K1');
    plan = await h.planOf(subscriptionId);
    poolSubscriptionId = await takeOwnerOff(h, await h.subscription(20, 'K2'));
    poolPlan = await h.planOf(poolSubscriptionId);
    await h.ctx.sql.query(
      `UPDATE subscriptions SET original_unit_price_minor = 1500, original_currency = 'USD' WHERE id = ANY($1::uuid[])`,
      [[subscriptionId, poolSubscriptionId]],
    );
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const api = (method: 'get' | 'post', path: string, account: ApiAccount) =>
    request(h.server())[method](`/api/v1/purchase-invoices${path}`).set(h.as(account));
  const approved = async (
    planId: string = plan,
    amount: number = 20 * M,
  ): Promise<{ unit: Unit; requestId: string }> => {
    counter += 1;
    const unit = await h.departmentWithHead(`P-PD${counter}`);
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(unit, { total: 100 * M });
    const requestId = await h.waitingForApprover(unit, planId, { amount });
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return { unit, requestId };
  };
  const document = async (): Promise<string> => {
    const id = randomUUID();
    numbers += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key,
         final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'hoa-don.pdf', 'application/pdf', 1000, $3, $4, $5)`,
      [
        id,
        h.seed.organizationId,
        `documents/pd/${numbers}-${id}`,
        `documents/pd/kept-${numbers}-${id}`,
        h.it1.appUserId,
      ],
    );

    return id;
  };
  /** An invoice the IT Admin submitted for the request: 3.840.000 đ, one seat at 15 USD, for month 11 of the year of the commitments. */
  const submitted = async (requestId: string, over: Record<string, unknown> = {}): Promise<Wire> => {
    numbers += 1;
    const response = await api('post', '/request', h.it1)
      .send({
        requestId,
        vendorInvoiceNumber: `PD-${numbers}`,
        issuedOn: h.today(),
        servicePeriodMonth: `${h.year}-11`,
        quantity: 1,
        unitPriceOriginal: { amount: '15', currency: 'USD' },
        netAmount: { amount: '3840000' },
        paymentSource: 'COMPANY_CARD',
        documentIds: [await document()],
        ...over,
      })
      .expect(201);

    return h.dataOf<Wire>(response);
  };
  const dummyConfirm = () => ({
    challengeId: randomUUID(),
    code: '000000',
    statementVersion: 'PI-SIGN-1',
    statementAccepted: true,
  });
  const confirmRaw = (id: string, account: ApiAccount = h.finance) => api('post', `/${id}/confirmation`, account);
  const confirm = (id: string, account: ApiAccount = h.finance) => ({
    expect: async (status: number) => {
      const res = await signPurchaseInvoice(h, id, account);
      expect(res.status).toBe(status);
      return res;
    },
  });
  const giveBack = (id: string, body: object = { reason: 'Thiếu hóa đơn thuế' }, account: ApiAccount = h.finance) =>
    api('post', `/${id}/return`, account).send(body);
  const invoiceOf = async (purchaseId: string) =>
    (
      await h.ctx.sql.query<InvoiceRow>(
        `SELECT commitment_id, cost_center_id, unallocated_reason, department_id,
                to_char(service_month, 'YYYY-MM-DD') AS service_month, applied_minor::text,
                actual_cost_minor::text, match_result::text, recorded_by_employee_id
           FROM invoices WHERE purchase_invoice_id = $1`,
        [purchaseId],
      )
    ).rows;
  const commitmentOf = async (requestId: string) =>
    (
      await h.ctx.sql.query<{ applied_minor: string; state: string }>(
        `SELECT applied_minor::text, state::text FROM budget_commitments WHERE request_id = $1`,
        [requestId],
      )
    ).rows[0];
  const code = (response: request.Response) => (response.body as { error: { code: string } }).error.code;
  const notices = async (purchaseId: string, kind: string, to: string) =>
    (
      await h.ctx.sql.query(
        `SELECT 1 FROM in_app_notifications WHERE code = $1 AND subject_id = $2 AND recipient_employee_id = $3`,
        [kind, purchaseId, to],
      )
    ).rowCount;

  it('signs the money out: one invoice booked to the month of the period and into the commitment, the signer and the time kept, the IT Admin told', async () => {
    const { unit, requestId } = await approved();
    const purchase = await submitted(requestId);

    const signed = h.dataOf<Wire>(await confirm(purchase.id).expect(201));

    expect(signed).toMatchObject({
      state: 'CONFIRMED',
      decidedBy: { employeeId: h.finance.employeeId },
    });
    expect(signed.invoiceId).not.toBeNull();
    const [invoice, ...rest] = await invoiceOf(purchase.id);
    expect(rest).toEqual([]);
    expect(invoice).toMatchObject({
      service_month: `${h.year}-11-01`,
      applied_minor: '3840000',
      actual_cost_minor: '3840000',
      match_result: 'MATCHED',
      recorded_by_employee_id: h.finance.employeeId,
      cost_center_id: null,
    });
    expect(invoice.commitment_id).not.toBeNull();
    expect(await commitmentOf(requestId)).toMatchObject({ applied_minor: '3840000', state: 'HELD' });
    expect(
      (await h.ctx.app.get(BudgetsApi, { strict: false }).yearFacts(unit.department.unitId, [h.year])).get(h.year),
    ).toMatchObject({ spentMinor: 3_840_000n });
    expect(await notices(purchase.id, 'PURCHASE_INVOICE_CONFIRMED', h.it1.employeeId)).toBe(1);
    expect(
      (
        await h.ctx.sql.query(
          `SELECT 1 FROM audit_events WHERE action = 'PURCHASE_INVOICE.CONFIRMED' AND resource_id = $1`,
          [purchase.id],
        )
      ).rowCount,
    ).toBe(1);
  });

  it('shows each signed invoice on the invoices of its commitment with the month it pays for, its label and how it was paid (PI-1.7)', async () => {
    const { requestId } = await approved();
    const first = await submitted(requestId);
    const second = await submitted(requestId, { servicePeriodMonth: `${h.year}-12`, paymentSource: 'IT_ADVANCE' });
    await confirm(first.id).expect(201);
    await confirm(second.id).expect(201);
    const commitmentId = h.dataOf<{ items: Array<{ id: string }> }>(
      await h.commitmentList(h.finance, { requestId }).expect(200),
    ).items[0].id;

    const listed = h.dataOf<{
      items: Array<{
        id: string;
        servicePeriodMonth: string | null;
        label: string | null;
        paymentSource: string | null;
      }>;
    }>(await h.invoicesOf(commitmentId).expect(200)).items;

    const stored = await h.ctx.sql.query<{ invoice_id: string; label: string; payment_source: string }>(
      `SELECT invoice_id, label::text, payment_source::text FROM purchase_invoices WHERE id = ANY($1::uuid[])`,
      [[first.id, second.id]],
    );
    expect(listed).toHaveLength(2);
    expect(stored.rows.map((row) => row.payment_source).sort()).toEqual(['COMPANY_CARD', 'IT_ADVANCE']);
    for (const row of stored.rows) {
      expect(listed.find((item) => item.id === row.invoice_id)).toMatchObject({
        label: row.label,
        paymentSource: row.payment_source,
      });
    }
    expect(listed.map((item) => item.servicePeriodMonth).sort()).toEqual([`${h.year}-11`, `${h.year}-12`]);
  });

  it('books the invoice of December paid in January to the year of December (T-PI)', async () => {
    const { unit, requestId } = await approved();
    const daySpy = pretendBusinessToday(h.ctx.app, `${h.year + 1}-01-02`);
    let purchase: Wire;
    try {
      purchase = await submitted(requestId, {
        issuedOn: `${h.year + 1}-01-02`,
        servicePeriodMonth: `${h.year}-12`,
      });
    } finally {
      daySpy.mockRestore();
    }

    await confirm(purchase.id).expect(201);

    const [invoice] = await invoiceOf(purchase.id);
    expect(invoice.service_month).toBe(`${h.year}-12-01`);
    expect(
      (await h.ctx.app.get(BudgetsApi, { strict: false }).yearFacts(unit.department.unitId, [h.year])).get(h.year),
    ).toMatchObject({ spentMinor: 3_840_000n });
  });

  it('books an expense of the department that bears the period, with no commitment, when it is not the department of the commitment (R-51)', async () => {
    const { requestId } = await approved();
    const other = await h.departmentWithHead(`P-PD-OTHER${counter}`);
    const purchase = await submitted(requestId);
    // The right moved: the commitment still stands in the old Cost Center, the purchase was read against the new one.
    // (A test of the database owner: the table refuses this change from everyone else.)
    await h.ctx.sql.query(`ALTER TABLE budget_commitments DISABLE TRIGGER USER`);
    await h.ctx.sql.query(`UPDATE budget_commitments SET cost_center_id = $2 WHERE request_id = $1`, [
      requestId,
      other.department.unitId,
    ]);
    await h.ctx.sql.query(`ALTER TABLE budget_commitments ENABLE TRIGGER USER`);

    await confirm(purchase.id).expect(201);

    const [invoice] = await invoiceOf(purchase.id);
    expect(invoice.commitment_id).toBeNull();
    expect(invoice.cost_center_id).not.toBeNull();
    expect(invoice.applied_minor).toBe('0');
    expect(await commitmentOf(requestId)).toMatchObject({ applied_minor: '0', state: 'HELD' });
  });

  it('books the invoice of a K2 request as a line of the pool, not into the commitment or the spend of the department: a commitment of 800.000 đ and an invoice of 4.800.000 đ leave both as they were (B3B-01, QĐ-104c(3), MG-03)', async () => {
    const { unit, requestId } = await approved(poolPlan, 800_000);
    const purchaseId = await h.storeLegacyRequestInvoice({
      requestId,
      planId: poolPlan,
      number: `PD-${++numbers}`,
      netMinor: 4_800_000,
    });

    await confirm(purchaseId).expect(201);

    const rows = await h.ctx.sql.query<{
      commitment_id: string | null;
      cost_center_id: string | null;
      subscription_id: string | null;
      applied_minor: string;
      actual_cost_minor: string;
    }>(
      `SELECT commitment_id, cost_center_id, subscription_id, applied_minor::text, actual_cost_minor::text
         FROM invoices WHERE purchase_invoice_id = $1`,
      [purchaseId],
    );
    expect(rows.rows).toEqual([
      {
        commitment_id: null,
        cost_center_id: null,
        subscription_id: poolSubscriptionId,
        applied_minor: '0',
        actual_cost_minor: '4800000',
      },
    ]);
    expect(await commitmentOf(requestId)).toMatchObject({ applied_minor: '0', state: 'HELD' });
    expect(
      (await h.ctx.app.get(BudgetsApi, { strict: false }).yearFacts(unit.department.unitId, [h.year])).get(h.year),
    ).toMatchObject({ spentMinor: 0n, heldMinor: 800_000n });
    expect(
      (await h.ctx.sql.query(`SELECT charged_cost_center_id FROM purchase_invoices WHERE id = $1`, [purchaseId]))
        .rows[0],
    ).toEqual({ charged_cost_center_id: null });
  });

  it('does not make a difference of the dong that the exchange rate and the card fee added: 10 seats at 15 USD, 3.750.000 đ held, 3.840.000 đ paid is MATCHED and leaves no discrepancy on the commitment (B3B-02, QĐ-111an, T-PI)', async () => {
    const { unit, requestId } = await approved(plan, 3_750_000);
    const purchase = await submitted(requestId);
    expect(purchase.matchResult).toBe('MATCHED');

    await confirm(purchase.id).expect(201);

    const [invoice] = await invoiceOf(purchase.id);
    expect(invoice).toMatchObject({ match_result: 'MATCHED', applied_minor: '3750000', actual_cost_minor: '3840000' });
    expect(await commitmentOf(requestId)).toMatchObject({ applied_minor: '3750000', state: 'EXPENSED' });
    expect(
      h.dataOf<{ items: Array<{ hasDiscrepancy: boolean }> }>(
        await h.commitmentList(h.finance, { requestId }).expect(200),
      ).items,
    ).toMatchObject([{ hasDiscrepancy: false }]);
    expect(
      (await h.ctx.app.get(BudgetsApi, { strict: false }).yearFacts(unit.department.unitId, [h.year])).get(h.year),
    ).toMatchObject({ spentMinor: 3_840_000n });
  });

  /** A request of a `K1` whose grant failed after the IT Admin bought: the department of the user, the request and the invoice of 300.000 đ Finance signed. */
  const failedPurchase = async (state: 'FAILED' | 'AWAITING_IT_CLOSE') => {
    const { unit, requestId } = await approved();
    const granted = h.dataOf<{ task: { id: string } }>(await h.grant({ requestId, subscriptionId }).expect(201));
    await h.claim(granted.task.id).expect(200);
    await h.fail(granted.task.id, { reason: 'The portal refused the account' }).expect(200);
    if (state === 'FAILED') {
      await h.closeFailed(granted.task.id, { reason: 'The portal cannot hold the account' }).expect(200);
    } else {
      // QĐ-113d: the requester withdraws after a decision, which only the system or the IT Admin can still do over HTTP.
      liftWithdrawalAfterDecisionRefusal();
      await h.withdrawRequest(requestId, { reason: 'Not needed any more' }, unit.member.account).expect(200);
    }
    expect(await h.state(requestId)).toBe(state);
    const purchase = await submitted(requestId, { netAmount: { amount: '300000' } });
    await confirm(purchase.id).expect(201);

    return { unit, requestId, invoice: (await invoiceOf(purchase.id))[0] };
  };
  const spentOfDepartment = async (unit: Unit): Promise<bigint> =>
    (await h.ctx.app.get(BudgetsApi, { strict: false }).yearFacts(unit.department.unitId, [h.year])).get(h.year)
      ?.spentMinor ?? 0n;

  it('books the invoice of a K1 the IT Admin bought for a request whose grant then failed to the line of the Cost Center not allocated, with the department of the user: it is no expense of the department, the commitment stays released (FX3-01, QĐ-104k(4), US-12-17 AC-11, US-12-12 AC-15)', async () => {
    const { unit, requestId, invoice } = await failedPurchase('FAILED');

    expect(invoice).toMatchObject({
      commitment_id: null,
      cost_center_id: null,
      unallocated_reason: 'K1_GRANT_FAILED',
      department_id: unit.department.id,
      applied_minor: '0',
      actual_cost_minor: '300000',
    });
    expect(await commitmentOf(requestId)).toMatchObject({ applied_minor: '0', state: 'RELEASED' });
    expect(await spentOfDepartment(unit)).toBe(0n);
  });

  it('does the same for a request withdrawn after its grant failed, whose task still waits for the IT Admin to close it (AWAITING_IT_CLOSE): the commitment is not taken down by an invoice that is no expense of the department', async () => {
    const { unit, requestId, invoice } = await failedPurchase('AWAITING_IT_CLOSE');

    expect(invoice).toMatchObject({
      commitment_id: null,
      cost_center_id: null,
      unallocated_reason: 'K1_GRANT_FAILED',
      department_id: unit.department.id,
      applied_minor: '0',
    });
    expect(await commitmentOf(requestId)).toMatchObject({ applied_minor: '0' });
    expect(await spentOfDepartment(unit)).toBe(0n);
  });

  it('keeps the exception of a purchase invoice whose count or price differs on the invoice it writes, and never refuses it', async () => {
    const { requestId } = await approved();
    const purchase = await submitted(requestId, { quantity: 2 });
    expect(purchase.matchResult).toBe('PRICE_QUANTITY_EXCEPTION');

    await confirm(purchase.id).expect(201);

    expect((await invoiceOf(purchase.id))[0].match_result).toBe('PRICE_QUANTITY_EXCEPTION');
  });

  it('flags in the audit that Finance signed an invoice for a request they are themselves the beneficiary of, and signs it all the same; a request of another person carries no flag (B3B-03, QĐ-104h)', async () => {
    const own = await approved();
    await h.ctx.sql.query(`UPDATE access_request_beneficiaries SET employee_id = $2 WHERE request_id = $1`, [
      own.requestId,
      h.finance.employeeId,
    ]);
    const other = await approved();
    const ownInvoice = await submitted(own.requestId);
    const otherInvoice = await submitted(other.requestId);

    await confirm(ownInvoice.id).expect(201);
    await confirm(otherInvoice.id).expect(201);

    const afterOf = async (id: string) =>
      (
        await h.ctx.sql.query<{ after: Record<string, unknown> }>(
          `SELECT after FROM audit_events WHERE action = 'PURCHASE_INVOICE.CONFIRMED' AND resource_id = $1`,
          [id],
        )
      ).rows[0].after;
    expect(await afterOf(ownInvoice.id)).toMatchObject({ state: 'CONFIRMED', selfBeneficiary: true });
    expect(await afterOf(otherInvoice.id)).not.toHaveProperty('selfBeneficiary');
  });

  it('is never signed by the person who submitted it, and the refusal writes nothing', async () => {
    const { requestId } = await approved();
    const purchase = await submitted(requestId);
    // The same person holds both roles: the submission is copied under the Finance account.
    numbers += 1;
    const own = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO purchase_invoices (id, organization_id, link_kind, request_id, vendor_id, number, issued_on, service_month, label,
         quantity, unit_price_original_minor, unit_price_original_currency, net_minor, match_result, payment_source,
         charged_cost_center_id, submitted_by_employee_id, submitted_at)
       SELECT $1, organization_id, link_kind, request_id, vendor_id, $2, issued_on, service_month, label, quantity,
              unit_price_original_minor, unit_price_original_currency, net_minor, match_result, payment_source,
              charged_cost_center_id, $3, submitted_at
         FROM purchase_invoices WHERE id = $4`,
      [own, `OWN-${numbers}`, h.finance.employeeId, purchase.id],
    );

    expect(code(await confirmRaw(own).send(dummyConfirm()).expect(409))).toBe('PURCHASE_INVOICE.SAME_PERSON');
    expect(await invoiceOf(own)).toEqual([]);
    expect((await h.ctx.sql.query(`SELECT state::text FROM purchase_invoices WHERE id = $1`, [own])).rows[0]).toEqual({
      state: 'SUBMITTED',
    });
  });

  it('decides an invoice once: a second signature or a return after it is refused, and one invoice is written when two sign at once', async () => {
    const { requestId } = await approved();
    const purchase = await submitted(requestId);

    const issued = await issueSigningChallenge(h, purchase.id, h.finance);
    const payload = {
      challengeId: issued.challengeId,
      code: issued.code,
      statementVersion: issued.statement.version,
      statementAccepted: true,
    };
    const answers = await Promise.all([confirmRaw(purchase.id).send(payload), confirmRaw(purchase.id).send(payload)]);

    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 422]);
    expect(code(answers.find((answer) => answer.status === 422) as request.Response)).toBe(
      'PURCHASE_INVOICE.SIGNING_CODE_EXPIRED',
    );
    expect(await invoiceOf(purchase.id)).toHaveLength(1);
    expect(code(await giveBack(purchase.id).expect(409))).toBe('PURCHASE_INVOICE.NOT_SUBMITTED');
    expect((await commitmentOf(requestId)).applied_minor).toBe('3840000');
  });

  it('returns an invoice with a reason, writes nothing, tells the IT Admin and lets them submit it again', async () => {
    const { requestId } = await approved();
    const purchase = await submitted(requestId);

    const returned = h.dataOf<Wire>(await giveBack(purchase.id, { reason: '  Thiếu hóa đơn thuế  ' }).expect(201));

    expect(returned).toMatchObject({
      state: 'RETURNED',
      returnReason: 'Thiếu hóa đơn thuế',
      invoiceId: null,
      decidedBy: { employeeId: h.finance.employeeId },
    });
    expect(await invoiceOf(purchase.id)).toEqual([]);
    expect((await commitmentOf(requestId)).applied_minor).toBe('0');
    expect(await notices(purchase.id, 'PURCHASE_INVOICE_RETURNED', h.it1.employeeId)).toBe(1);
    expect(code(await confirmRaw(purchase.id).send(dummyConfirm()).expect(409))).toBe('PURCHASE_INVOICE.NOT_SUBMITTED');
    expect(code(await giveBack(purchase.id).expect(409))).toBe('PURCHASE_INVOICE.NOT_SUBMITTED');
    await api('post', `/${purchase.id}/resubmission`, h.it1)
      .send({
        vendorInvoiceNumber: 'AGAIN-1',
        issuedOn: h.today(),
        servicePeriodMonth: `${h.year}-11`,
        quantity: 1,
        unitPriceOriginal: { amount: '15', currency: 'USD' },
        netAmount: { amount: '3840000' },
        paymentSource: 'COMPANY_CARD',
        documentIds: [await document()],
      })
      .expect(201);
  });

  it('refuses a return with no reason, and what Finance may not do, and an invoice that is not there', async () => {
    const { requestId } = await approved();
    const purchase = await submitted(requestId);

    await giveBack(purchase.id, { reason: '   ' }).expect(422);
    await giveBack(purchase.id, {}).expect(422);
    await confirmRaw(purchase.id, h.it1).expect(403);
    await giveBack(purchase.id, { reason: 'x' }, h.it1).expect(403);
    expect(code(await confirmRaw(randomUUID()).send(dummyConfirm()).expect(404))).toBe('PURCHASE_INVOICE.NOT_FOUND');
    expect(code(await giveBack(randomUUID()).expect(404))).toBe('PURCHASE_INVOICE.NOT_FOUND');
    expect(
      (await h.ctx.sql.query(`SELECT state::text FROM purchase_invoices WHERE id = $1`, [purchase.id])).rows[0],
    ).toEqual({
      state: 'SUBMITTED',
    });
  });

  it('writes the one invoice of a subscription as a line of the subscription, with no commitment', async () => {
    const unit = await h.departmentWithHead(`P-PDS${counter++}`);
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    const owned = await h.subscription(10, 'K2');
    await h.ctx.sql.query(
      `UPDATE subscriptions SET original_unit_price_minor = 1500, original_currency = 'USD' WHERE id = $1`,
      [owned],
    );
    numbers += 1;
    const purchase = h.dataOf<Wire>(
      await api('post', '/subscription', h.it1)
        .send({
          subscriptionId: owned,
          vendorInvoiceNumber: `PDS-${numbers}`,
          issuedOn: h.today(),
          servicePeriodMonth: `${h.year}-11`,
          quantity: 10,
          unitPriceOriginal: { amount: '15', currency: 'USD' },
          netAmount: { amount: '3840000' },
          paymentSource: 'IT_ADVANCE',
          documentIds: [await document()],
        })
        .expect(201),
    );

    await confirm(purchase.id).expect(201);

    const rows = await h.ctx.sql.query<{
      commitment_id: string | null;
      cost_center_id: string | null;
      subscription_id: string;
    }>(`SELECT commitment_id, cost_center_id, subscription_id FROM invoices WHERE purchase_invoice_id = $1`, [
      purchase.id,
    ]);
    expect(rows.rows).toEqual([{ commitment_id: null, cost_center_id: null, subscription_id: owned }]);
  });
  it('writes the one invoice of a subscription of the shared pool as a line of the subscription too, with no department to bear it (PI-1c)', async () => {
    const pool = await takeOwnerOff(h, await h.subscription(10, 'K2'));
    await h.ctx.sql.query(
      `UPDATE subscriptions SET original_unit_price_minor = 1500, original_currency = 'USD' WHERE id = $1`,
      [pool],
    );
    numbers += 1;
    const purchase = h.dataOf<Wire>(
      await api('post', '/subscription', h.it1)
        .send({
          subscriptionId: pool,
          vendorInvoiceNumber: `PDP-${numbers}`,
          issuedOn: h.today(),
          servicePeriodMonth: `${h.year}-11`,
          quantity: 10,
          unitPriceOriginal: { amount: '15', currency: 'USD' },
          netAmount: { amount: '3840000' },
          paymentSource: 'COMPANY_CARD',
          documentIds: [await document()],
        })
        .expect(201),
    );

    await confirm(purchase.id).expect(201);

    const rows = await h.ctx.sql.query<{
      commitment_id: string | null;
      cost_center_id: string | null;
      subscription_id: string;
    }>(`SELECT commitment_id, cost_center_id, subscription_id FROM invoices WHERE purchase_invoice_id = $1`, [
      purchase.id,
    ]);
    expect(rows.rows).toEqual([{ commitment_id: null, cost_center_id: null, subscription_id: pool }]);
  });
});
