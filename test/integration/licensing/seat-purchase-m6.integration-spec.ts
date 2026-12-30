import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import { SharedPoolService } from '../../../src/modules/licensing/shared-pool/shared-pool.service';
import type {
  PurchaseInvoiceDetailWire,
  PurchaseInvoicePreviewWire,
} from '../../../src/modules/requests/purchase-invoice/purchase-invoice.dto';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { insertPendingEvidence } from '../../support/evidence-file';
import { GroupHarness } from '../../support/group-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { signPurchaseInvoice } from '../../support/purchase-invoice-signing';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new GroupHarness();
const OCT_01 = `${h.year}-10-01`;
const OCT_17 = `${h.year}-10-17`;
const NOV_01 = `${h.year}-11-01`;
const NOV_02 = `${h.year}-11-02`;
const NOV_16 = `${h.year}-11-16`;
const NOV_18 = `${h.year}-11-18`;
const NOV_19 = `${h.year}-11-19`;
const DEC_01 = `${h.year}-12-01`;
const DEC_02 = `${h.year}-12-02`;
const DEC_17 = `${h.year}-12-17`;
const DEC_31 = `${h.year}-12-31`;
const MONTH_11 = `${h.year}-11`;
const MONTH_12 = `${h.year}-12`;

interface UpgradeWire {
  id: string;
  code: string;
  quantity: number;
  purchasedOn: string;
  expectedAmount: { amount: string; currency: string };
  changes: Array<{
    id: string;
    effectiveOn: string;
    delta: number;
    reason: string;
    requestId: string | null;
    beneficiaryEmployeeId: string | null;
  }>;
  tasks: Array<{ requestId: string; beneficiaryEmployeeId: string; taskId: string; warnings: string[] }>;
}

interface SubLines {
  subscriptionId: string;
  standardPlanId: string;
  premiumPlanId: string;
  starterPlanId?: string;
  standardLineId: string;
  premiumLineId: string;
  starterLineId?: string;
}

/**
 * SPEC-D6-M6 (`VD-M6a`..`VD-M6m` except concurrency `VD-M6k`, covering `MUT-M6a`..`MUT-M6i`):
 * mid-term seat upgrade in a single transaction, delta invoice expectation & ceiling, late recording, and guards.
 */
describe('Mid-term seat upgrade (SPEC M6, real PostgreSQL)', () => {
  let uMain: Unit;
  let seq = 0;

  const nextNum = (prefix: string) => `${prefix}-${(seq += 1)}-${randomUUID().slice(0, 6)}`;

  const onDay = async <T>(day: string, run: () => Promise<T>): Promise<T> => {
    const clockSpy = pretendBusinessToday(h.ctx.app, day);
    const todaySpy = jest.spyOn(h, 'today').mockReturnValue(day);
    try {
      return await run();
    } finally {
      todaySpy.mockRestore();
      clockSpy.mockRestore();
    }
  };

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    await onDay(OCT_01, async () => {
      uMain = await h.departmentWithHead('P-M6A');
      await h.setItAdminInCharge(uMain.department, { employeeId: h.it1.employeeId, account: h.it1 });
      await h.roomFor(uMain);
    });
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  });

  const makePerson = async (prefix: string): Promise<Person> => {
    const person = await h.colleague(uMain, prefix);
    await h.ctx.sql.query(`UPDATE employees SET hire_date = $2::date WHERE id = $1`, [person.employeeId, OCT_01]);
    return person;
  };

  const purchaseDocId = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PURCHASE_DOCUMENT',
    });

  const seatDocId = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'SEAT_CHANGE_EVIDENCE',
    });

  const provDocId = () =>
    insertPendingEvidence(h.ctx.sql, {
      organizationId: h.seed.organizationId,
      appUserId: h.it1.appUserId,
      purpose: 'PROVISIONING_EVIDENCE',
    });

  const createSub = async (
    opts: {
      startDate?: string;
      renewalDate?: string;
      endDate?: string;
      standardQty?: number;
      premiumQty?: number;
      withStarter?: boolean;
      invoicedLater?: boolean;
    } = {},
  ): Promise<SubLines> => {
    const applicationId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('ClaudeM6'),
      kind: 'SAAS',
      vendorName: h.unique('AnthropicM6'),
      dataSensitivity: 'LOW',
      communication: { kind: 'NO_COMMUNICATION' },
    });
    const mkPlan = (name: string) =>
      declarePlan(h.ctx, h.it1.accessToken, {
        applicationId,
        name: h.unique(name),
        provisioningType: 'K2',
        pricingModel: 'PER_SEAT',
        controlLevel: 'FULL',
      });
    const standardPlanId = await mkPlan('Standard');
    const premiumPlanId = await mkPlan('Premium');
    const starterPlanId = opts.withStarter ? await mkPlan('Starter') : undefined;
    const startDate = opts.startDate ?? NOV_01;
    const standardQty = opts.standardQty ?? 5;
    const premiumQty = opts.premiumQty ?? 0;

    const lines = [
      { planId: standardPlanId, monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: standardQty },
      { planId: premiumPlanId, monthlyUnitPrice: { amount: '800000', currency: 'VND' }, quantity: premiumQty },
      ...(starterPlanId
        ? [{ planId: starterPlanId, monthlyUnitPrice: { amount: '400000', currency: 'VND' }, quantity: 1 }]
        : []),
    ];

    const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      commitmentTermMonths: 1,
      startDate,
      renewalDate: opts.renewalDate ?? DEC_01,
      endDate: opts.endDate ?? DEC_31,
      ...(opts.invoicedLater ? { invoicedLater: true } : {}),
      lines,
    });

    const { rows } = await h.ctx.sql.query<{ id: string; plan_id: string; ledger_opened_on: string | null }>(
      `SELECT id, plan_id, ledger_opened_on::text FROM subscription_lines WHERE subscription_id = $1`,
      [subscriptionId],
    );
    const byPlan = new Map(rows.map((r) => [r.plan_id, r]));
    const needOpen = rows
      .filter((r) => r.ledger_opened_on === null)
      .map((r) => ({
        lineId: r.id,
        quantity: r.plan_id === standardPlanId ? standardQty : r.plan_id === premiumPlanId ? premiumQty : 1,
        effectiveOn: startDate,
      }));
    if (needOpen.length > 0) {
      const ledger = h.ctx.app.get(SeatLedgerApi, { strict: false });
      await h.ctx.app.get(TransactionRunner).run((tx) => ledger.openLines(tx, { lines: needOpen }));
    }

    return {
      subscriptionId,
      standardPlanId,
      premiumPlanId,
      ...(starterPlanId ? { starterPlanId } : {}),
      standardLineId: byPlan.get(standardPlanId)!.id,
      premiumLineId: byPlan.get(premiumPlanId)!.id,
      ...(starterPlanId ? { starterLineId: byPlan.get(starterPlanId)!.id } : {}),
    };
  };

  const approvedRequest = async (
    person: Person,
    planId: string,
    opts: { termMonths?: number; amount?: number; switchFromAssignmentId?: string } = {},
  ): Promise<string> => {
    const sent = await h.sent(person, planId, {
      termMonths: opts.termMonths ?? 2,
      ...(opts.switchFromAssignmentId ? { switchFromAssignmentId: opts.switchFromAssignmentId } : {}),
    });
    await h.decide(sent.id, { decision: 'APPROVE' }, uMain.head.account).expect(200);
    await h.setPayments(sent.id, { amount: opts.amount ?? 1_000_000, year: h.year });
    await h.sendOn([sent.id], uMain.head.account).expect(201);
    await h.decideSpend(sent.id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    return sent.id;
  };

  const grantAndComplete = async (requestId: string, subscriptionId: string) => {
    const opened = h.dataOf<{ task: { id: string; assignmentId: string } }>(
      await h.grant({ requestId, subscriptionId }).expect(201),
    ).task;
    await h.claim(opened.id).expect(200);
    await h.complete(opened.id, { evidence: 'Provisioned', evidenceDocumentIds: [await provDocId()] }).expect(200);
    return opened;
  };

  /** Seeds 5 Standard seats occupied from 02/11 (index 0 is Lan) on the given subscription. */
  const seedFiveStandardHolders = async (
    sub: SubLines,
    prefix: string,
  ): Promise<{ lan: Person; lanStdReqId: string; lanStdAsgId: string }> => {
    let lan!: Person;
    let lanStdReqId = '';
    let lanStdAsgId = '';
    await onDay(NOV_02, async () => {
      for (let i = 0; i < 5; i += 1) {
        const person = await makePerson(`${prefix}${i}`);
        const reqId = await approvedRequest(person, sub.standardPlanId, { termMonths: 2, amount: 1_000_000 });
        const task = await grantAndComplete(reqId, sub.subscriptionId);
        if (i === 0) {
          lan = person;
          lanStdReqId = reqId;
          lanStdAsgId = task.assignmentId;
        }
      }
    });
    return { lan, lanStdReqId, lanStdAsgId };
  };

  const recordUpgrade = async (
    newLineId: string,
    oldLineId: string,
    item: { requestId: string; beneficiaryEmployeeId: string },
    opts: { purchasedOn?: string; expectStatus?: number } = {},
  ) => {
    const docId = await seatDocId();
    const req = request(h.server())
      .post(`/api/v1/subscription-lines/${newLineId}/purchases`)
      .set(h.as(h.it1))
      .send({
        purchasedOn: opts.purchasedOn ?? NOV_16,
        replacesFromLineId: oldLineId,
        items: [item],
        evidenceDocumentIds: [docId],
      });
    return opts.expectStatus !== undefined ? req.expect(opts.expectStatus) : req;
  };

  const ledgerDeltaOf = async (lineId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ total: string }>(
          `SELECT COALESCE(sum(delta), 0)::text AS total FROM seat_changes WHERE subscription_line_id = $1`,
          [lineId],
        )
      ).rows[0].total,
    );

  const freeOf = async (planId: string, subscriptionId: string, day: string): Promise<number> => {
    const pool = h.ctx.app.get(SharedPoolService, { strict: false });
    const stock = await h.ctx.app.get(TransactionRunner).run((tx) => pool.stockOf(tx, planId, day, 'K2'));
    return stock.freeBySubscription.get(subscriptionId) ?? 0;
  };

  const submitSeatPurchaseInvoice = async (body: Record<string, unknown>, issuedOn = NOV_16) =>
    request(h.server())
      .post('/api/v1/purchase-invoices/seat-purchase')
      .set(h.as(h.it1))
      .send({
        vendorInvoiceNumber: nextNum('M6SP'),
        issuedOn,
        paymentSource: 'COMPANY_CARD',
        documentIds: [await purchaseDocId()],
        ...body,
      })
      .expect(201);

  const submitSubInvoice = async (body: Record<string, unknown>, issuedOn = DEC_02) =>
    request(h.server())
      .post('/api/v1/purchase-invoices/subscription')
      .set(h.as(h.it1))
      .send({
        vendorInvoiceNumber: nextNum('M6SB'),
        issuedOn,
        paymentSource: 'COMPANY_CARD',
        documentIds: [await purchaseDocId()],
        ...body,
      })
      .expect(201);

  const invoiceDetailOf = async (purchaseInvoiceId: string): Promise<PurchaseInvoiceDetailWire> => {
    const res = await request(h.server())
      .get(`/api/v1/purchase-invoices/${purchaseInvoiceId}`)
      .set(h.as(h.finance))
      .expect(200);
    return (res.body as { data: PurchaseInvoiceDetailWire }).data;
  };

  const casesOf = async (purchaseInvoiceId: string) =>
    (
      await h.ctx.sql.query<{ id: string; mismatches: string[] }>(
        `SELECT id::text, mismatches FROM invoice_discrepancy_cases WHERE purchase_invoice_id = $1::uuid`,
        [purchaseInvoiceId],
      )
    ).rows;

  const releasedCommitmentOf = async (requestId: string): Promise<bigint> => {
    const { rows } = await h.ctx.sql.query<{ total: string }>(
      `SELECT COALESCE(sum(r.amount_minor), 0)::text AS total
         FROM budget_commitment_releases r
         JOIN budget_commitments c ON c.id = r.commitment_id
        WHERE c.request_id = $1`,
      [requestId],
    );
    return BigInt(rows[0].total);
  };

  it('VD-M6a, VD-M6b & VD-M6d: upgrades seat in one tx with same commitment release as Grant+Complete, matches delta invoice (150k) and Dec period invoice (5 seats, 2.8M)', async () => {
    const sub = await createSub();
    const { lan, lanStdReqId, lanStdAsgId } = await seedFiveStandardHolders(sub, 'M6A');

    // Control fixture: identical Standard holder upgraded on 16/11 via Grant + Complete (1 free Premium seat).
    const ctrlSub = await createSub({ standardQty: 1, premiumQty: 1 });
    let ctrlPerson!: Person;
    let ctrlStdReqId = '';
    let ctrlStdAsgId = '';
    await onDay(NOV_02, async () => {
      ctrlPerson = await makePerson('M6CTRL');
      ctrlStdReqId = await approvedRequest(ctrlPerson, ctrlSub.standardPlanId, { termMonths: 2, amount: 1_000_000 });
      ctrlStdAsgId = (await grantAndComplete(ctrlStdReqId, ctrlSub.subscriptionId)).assignmentId;
    });

    let purchaseId = '';
    let purchaseCode = '';
    let switchReqId = '';
    await onDay(NOV_16, async () => {
      switchReqId = await approvedRequest(lan, sub.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanStdAsgId,
      });
      const ctrlSwitchReqId = await approvedRequest(ctrlPerson, ctrlSub.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: ctrlStdAsgId,
      });
      await grantAndComplete(ctrlSwitchReqId, ctrlSub.subscriptionId);

      // VD-M6a: single-step upgrade with one file attached to seat purchase.
      const res = await recordUpgrade(
        sub.premiumLineId,
        sub.standardLineId,
        { requestId: switchReqId, beneficiaryEmployeeId: lan.employeeId },
        { purchasedOn: NOV_16, expectStatus: 201 },
      );
      const wire = h.dataOf<UpgradeWire>(res);
      purchaseId = wire.id;
      purchaseCode = wire.code;

      expect(wire.quantity).toBe(1);
      expect(wire.expectedAmount).toEqual({ amount: '150000', currency: 'VND' });
      expect(wire.changes).toHaveLength(2);
      expect(wire.changes.map((c) => c.delta)).toEqual([-1, 1]);
      expect(wire.tasks).toHaveLength(1);
      expect(wire.tasks[0]).toMatchObject({ requestId: switchReqId, beneficiaryEmployeeId: lan.employeeId });

      // Ledger counts & zero free seats on both lines (MUT-M6a).
      expect(await ledgerDeltaOf(sub.standardLineId)).toBe(4);
      expect(await ledgerDeltaOf(sub.premiumLineId)).toBe(1);
      expect(await freeOf(sub.standardPlanId, sub.subscriptionId, NOV_16)).toBe(0);
      expect(await freeOf(sub.premiumPlanId, sub.subscriptionId, NOV_16)).toBe(0);

      // Assignments: Lan holds Premium from 16/11, Standard ended 16/11.
      const stdRow = (
        await h.ctx.sql.query<{ valid_until: string | null }>(
          `SELECT valid_until::text FROM license_assignments WHERE id = $1`,
          [lanStdAsgId],
        )
      ).rows[0];
      expect(stdRow.valid_until).toBe(NOV_16);
      const prmRow = (
        await h.ctx.sql.query<{ valid_from: string; granted_on: string | null; valid_until: string | null }>(
          `SELECT valid_from::text, granted_on::text, valid_until::text
             FROM license_assignments WHERE employee_id = $1 AND plan_id = $2`,
          [lan.employeeId, sub.premiumPlanId],
        )
      ).rows[0];
      expect(prmRow).toEqual({ valid_from: NOV_16, granted_on: NOV_16, valid_until: null });

      // Task completed with upgrade note & no separate task evidence file; Request COMPLETED.
      const taskRow = (
        await h.ctx.sql.query<{ status: string; evidence: string | null; doc_count: number }>(
          `SELECT pt.status::text, pt.evidence,
                  (SELECT count(*) FROM document_attachments d WHERE d.provisioning_task_id = pt.id)::int AS doc_count
             FROM provisioning_tasks pt WHERE pt.id = $1`,
          [wire.tasks[0].taskId],
        )
      ).rows[0];
      expect(taskRow).toEqual({ status: 'COMPLETED', evidence: `Nâng ghế, lần mua ${purchaseCode}`, doc_count: 0 });
      const reqState = (
        await h.ctx.sql.query<{ state: string }>(`SELECT state::text FROM access_requests WHERE id = $1`, [switchReqId])
      ).rows[0].state;
      expect(reqState).toBe('COMPLETED');

      // Commitment release on old Standard plan matches Grant + Complete on the same day.
      const upgradeReleased = await releasedCommitmentOf(lanStdReqId);
      const ctrlReleased = await releasedCommitmentOf(ctrlStdReqId);
      expect(upgradeReleased).toBeGreaterThan(0n);
      expect(upgradeReleased).toBe(ctrlReleased);

      // VD-M6b: seat-purchase invoice (1 seat, unitPrice 800k, total 150k) -> expected 150k, MATCHED, no OVER_APPROVED (MUT-M6b).
      const prev = await request(h.server())
        .post('/api/v1/purchase-invoices/seat-purchase/preview')
        .set(h.as(h.it1))
        .send({
          subscriptionId: sub.subscriptionId,
          seatPurchaseId: purchaseId,
          vendorInvoiceNumber: nextNum('M6BP'),
          issuedOn: NOV_16,
          servicePeriodMonth: MONTH_11,
          quantity: 1,
          unitPriceOriginal: { amount: '800000', currency: 'VND' },
          netAmount: { amount: '150000' },
          paymentSource: 'COMPANY_CARD',
        })
        .expect(200);
      expect((prev.body as { data: PurchaseInvoicePreviewWire }).data).toMatchObject({
        matchResult: 'MATCHED',
        flags: [],
      });

      const spInv = await submitSeatPurchaseInvoice({
        subscriptionId: sub.subscriptionId,
        seatPurchaseId: purchaseId,
        servicePeriodMonth: MONTH_11,
        quantity: 1,
        unitPriceOriginal: { amount: '800000', currency: 'VND' },
        netAmount: { amount: '150000' },
      });
      const spData = (spInv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(spData.matchResult).toBe('MATCHED');
      expect(spData.flags).not.toContain('OVER_APPROVED');
      await signPurchaseInvoice(h, spData.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await invoiceDetailOf(spData.id)).poolExpected).toEqual({ amount: '150000', currency: 'VND' });
      expect(await casesOf(spData.id)).toEqual([]);
    });

    // VD-M6d: Dec period invoice (5 seats, 2.800.000, blank unitPriceOriginal) -> MATCHED, no discrepancy (MUT-M6a).
    await onDay(DEC_02, async () => {
      const decInv = await submitSubInvoice({
        subscriptionId: sub.subscriptionId,
        servicePeriodMonth: MONTH_12,
        quantity: 5,
        netAmount: { amount: '2800000' },
      });
      const decData = (decInv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(decData.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, decData.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await invoiceDetailOf(decData.id)).poolExpected).toEqual({ amount: '2800000', currency: 'VND' });
      expect(await casesOf(decData.id)).toEqual([]);
    });
  });

  it('VD-M6c: seat-purchase invoice billed at full 400k triggers OVER_APPROVED (ceiling 300k) and EXPECTED_AMOUNT discrepancy (MUT-M6g)', async () => {
    const sub = await createSub();
    const { lan, lanStdAsgId } = await seedFiveStandardHolders(sub, 'M6C');

    await onDay(NOV_16, async () => {
      const switchReqId = await approvedRequest(lan, sub.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanStdAsgId,
      });
      const wire = h.dataOf<UpgradeWire>(
        await recordUpgrade(
          sub.premiumLineId,
          sub.standardLineId,
          { requestId: switchReqId, beneficiaryEmployeeId: lan.employeeId },
          { purchasedOn: NOV_16, expectStatus: 201 },
        ),
      );

      const inv = await submitSeatPurchaseInvoice({
        subscriptionId: sub.subscriptionId,
        seatPurchaseId: wire.id,
        servicePeriodMonth: MONTH_11,
        quantity: 1,
        unitPriceOriginal: { amount: '800000', currency: 'VND' },
        netAmount: { amount: '400000' },
      });
      const data = (inv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(data.flags).toContain('OVER_APPROVED');
      await signPurchaseInvoice(h, data.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await invoiceDetailOf(data.id)).poolExpected).toEqual({ amount: '150000', currency: 'VND' });
      const cases = await casesOf(data.id);
      expect(cases).toHaveLength(1);
      expect(cases[0].mismatches).toContain('EXPECTED_AMOUNT');
    });
  });

  it('VD-M6e: invoicedLater folds delta 150k into Dec period invoice (5 seats, 2.950.000) -> MATCHED with OVER_APPROVED and no discrepancy (MUT-M6f)', async () => {
    const sub = await createSub({ invoicedLater: true });
    const { lan, lanStdAsgId } = await seedFiveStandardHolders(sub, 'M6E');

    await onDay(NOV_16, async () => {
      const switchReqId = await approvedRequest(lan, sub.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanStdAsgId,
      });
      await recordUpgrade(
        sub.premiumLineId,
        sub.standardLineId,
        { requestId: switchReqId, beneficiaryEmployeeId: lan.employeeId },
        { purchasedOn: NOV_16, expectStatus: 201 },
      );
    });

    await onDay(DEC_02, async () => {
      const decInv = await submitSubInvoice({
        subscriptionId: sub.subscriptionId,
        servicePeriodMonth: MONTH_12,
        quantity: 5,
        netAmount: { amount: '2950000' },
      });
      const data = (decInv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(data.matchResult).toBe('MATCHED');
      expect(data.flags).toContain('OVER_APPROVED');
      await signPurchaseInvoice(h, data.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await invoiceDetailOf(data.id)).poolExpected).toEqual({ amount: '2950000', currency: 'VND' });
      expect(await casesOf(data.id)).toEqual([]);
    });
  });

  it('VD-M6f, VD-M6g, VD-M6h, VD-M6i & VD-M6m: enforces upgrade guard order and atomic rollback (MUT-M6c, MUT-M6d, MUT-M6e, MUT-M6i)', async () => {
    // VD-M6f: third line 400k with 1 free seat named as replacesFromLineId -> 422 REPLACEMENT_NOT_MATCHING, writes nothing (MUT-M6c).
    const subF = await createSub({ withStarter: true });
    const { lan: lanF, lanStdAsgId: lanFStdAsg } = await seedFiveStandardHolders(subF, 'M6F');
    await onDay(NOV_16, async () => {
      const reqF = await approvedRequest(lanF, subF.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanFStdAsg,
      });
      const resF = await recordUpgrade(
        subF.premiumLineId,
        subF.starterLineId!,
        { requestId: reqF, beneficiaryEmployeeId: lanF.employeeId },
        { expectStatus: 422 },
      );
      expect(h.codeOf(resF)).toBe('SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING');
      expect(await ledgerDeltaOf(subF.premiumLineId)).toBe(0);
      expect(await ledgerDeltaOf(subF.starterLineId!)).toBe(1);

      // VD-M6i: Lan's Standard right has an open revocation -> 409 SWITCH_SOURCE_BUSY, zero purchase/ledger/task, request still AWAITING_EXECUTION (MUT-M6e).
      await request(h.server())
        .post('/api/v1/return-requests')
        .set(h.as(lanF.account))
        .send({ assignmentId: lanFStdAsg, reason: 'Returning standard' })
        .expect(201);
      const resI = await recordUpgrade(
        subF.premiumLineId,
        subF.standardLineId,
        { requestId: reqF, beneficiaryEmployeeId: lanF.employeeId },
        { expectStatus: 409 },
      );
      expect(h.codeOf(resI)).toBe('PROVISIONING.SWITCH_SOURCE_BUSY');
      expect(await ledgerDeltaOf(subF.premiumLineId)).toBe(0);
      expect(await ledgerDeltaOf(subF.standardLineId)).toBe(5);
      const stateI = (
        await h.ctx.sql.query<{ state: string; purchases: number; tasks: number }>(
          `SELECT ar.state::text,
                  (SELECT count(*) FROM seat_purchases sp WHERE sp.subscription_line_id = $2)::int AS purchases,
                  (SELECT count(*) FROM provisioning_tasks pt WHERE pt.request_id = ar.id)::int AS tasks
             FROM access_requests ar WHERE ar.id = $1`,
          [reqF, subF.premiumLineId],
        )
      ).rows[0];
      expect(stateI).toEqual({ state: 'AWAITING_EXECUTION', purchases: 0, tasks: 0 });
    });

    // VD-M6g: Minh holds Premium, approved to downgrade to Standard -> 422 REPLACEMENT_NOT_MATCHING (MUT-M6d).
    const subG = await createSub({ standardQty: 0, premiumQty: 1 });
    let minh!: Person;
    let minhPrmAsgId = '';
    await onDay(NOV_02, async () => {
      minh = await makePerson('M6G');
      const rPrm = await approvedRequest(minh, subG.premiumPlanId, { termMonths: 2, amount: 1_600_000 });
      minhPrmAsgId = (await grantAndComplete(rPrm, subG.subscriptionId)).assignmentId;
    });
    await onDay(NOV_16, async () => {
      const downgradeReq = await approvedRequest(minh, subG.standardPlanId, {
        termMonths: 2,
        amount: 1_000_000,
        switchFromAssignmentId: minhPrmAsgId,
      });
      const resG = await recordUpgrade(
        subG.standardLineId,
        subG.premiumLineId,
        { requestId: downgradeReq, beneficiaryEmployeeId: minh.employeeId },
        { expectStatus: 422 },
      );
      expect(h.codeOf(resG)).toBe('SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING');
    });

    // VD-M6h & VD-M6m: Premium has 1 free seat -> valid switch hits 409 STOCK_AVAILABLE; non-switch on an isolated subscription hits 422 REPLACEMENT_NOT_MATCHING first (MUT-M6i).
    const subHM = await createSub({ standardQty: 5, premiumQty: 1 });
    const subM = await createSub({ standardQty: 5, premiumQty: 1 });
    const { lan: lanH, lanStdAsgId: lanHStdAsg } = await seedFiveStandardHolders(subHM, 'M6H');
    await onDay(NOV_16, async () => {
      const reqH = await approvedRequest(lanH, subHM.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanHStdAsg,
      });
      const resH = await recordUpgrade(
        subHM.premiumLineId,
        subHM.standardLineId,
        { requestId: reqH, beneficiaryEmployeeId: lanH.employeeId },
        { expectStatus: 409 },
      );
      expect(h.codeOf(resH)).toBe('SEAT_PURCHASE.STOCK_AVAILABLE');

      const newcomer = await makePerson('M6M');
      const newReq = await approvedRequest(newcomer, subM.premiumPlanId, { termMonths: 2, amount: 1_600_000 });
      const resM = await recordUpgrade(
        subM.premiumLineId,
        subM.standardLineId,
        { requestId: newReq, beneficiaryEmployeeId: newcomer.employeeId },
        { expectStatus: 422 },
      );
      expect(h.codeOf(resM)).toBe('SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING');
    });
  });

  it('VD-M6j: recorded on 18/11 with purchasedOn 16/11 switches rights on 18/11 while expected amount stays 150.000', async () => {
    const sub = await createSub();
    const { lan, lanStdAsgId } = await seedFiveStandardHolders(sub, 'M6J');

    await onDay(NOV_18, async () => {
      const reqJ = await approvedRequest(lan, sub.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanStdAsgId,
      });
      const wire = h.dataOf<UpgradeWire>(
        await recordUpgrade(
          sub.premiumLineId,
          sub.standardLineId,
          { requestId: reqJ, beneficiaryEmployeeId: lan.employeeId },
          { purchasedOn: NOV_16, expectStatus: 201 },
        ),
      );
      expect(wire.expectedAmount).toEqual({ amount: '150000', currency: 'VND' });
      expect(wire.changes.find((c) => c.delta === -1)?.effectiveOn).toBe(NOV_18);
      expect(wire.changes.find((c) => c.delta === 1)?.effectiveOn).toBe(NOV_16);

      const stdUntil = (
        await h.ctx.sql.query<{ valid_until: string | null }>(
          `SELECT valid_until::text FROM license_assignments WHERE id = $1`,
          [lanStdAsgId],
        )
      ).rows[0].valid_until;
      const prmRow = (
        await h.ctx.sql.query<{ valid_from: string; granted_on: string | null }>(
          `SELECT valid_from::text, granted_on::text FROM license_assignments WHERE employee_id = $1 AND plan_id = $2`,
          [lan.employeeId, sub.premiumPlanId],
        )
      ).rows[0];
      expect(stdUntil).toBe(NOV_18);
      expect(prmRow).toEqual({ valid_from: NOV_18, granted_on: NOV_18 });

      const inv = await submitSeatPurchaseInvoice(
        {
          subscriptionId: sub.subscriptionId,
          seatPurchaseId: wire.id,
          servicePeriodMonth: MONTH_11,
          quantity: 1,
          unitPriceOriginal: { amount: '800000', currency: 'VND' },
          netAmount: { amount: '150000' },
        },
        NOV_18,
      );
      const invData = (inv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(invData.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, invData.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await invoiceDetailOf(invData.id)).poolExpected).toEqual({ amount: '150000', currency: 'VND' });
    });
  });

  it('VD-M6l: billing day 17 with upgrade on 16/11 recorded on 18/11 still matches Nov period invoice (5 seats, 2.800.000) on 19/11 (MUT-M6h)', async () => {
    const sub = await createSub({ startDate: OCT_17, renewalDate: DEC_17, endDate: DEC_31 });
    const { lan, lanStdAsgId } = await seedFiveStandardHolders(sub, 'M6L');

    await onDay(NOV_18, async () => {
      const reqL = await approvedRequest(lan, sub.premiumPlanId, {
        termMonths: 2,
        amount: 1_600_000,
        switchFromAssignmentId: lanStdAsgId,
      });
      await recordUpgrade(
        sub.premiumLineId,
        sub.standardLineId,
        { requestId: reqL, beneficiaryEmployeeId: lan.employeeId },
        { purchasedOn: NOV_16, expectStatus: 201 },
      );
    });

    await onDay(NOV_19, async () => {
      const inv = await submitSubInvoice(
        {
          subscriptionId: sub.subscriptionId,
          servicePeriodMonth: MONTH_11,
          quantity: 5,
          netAmount: { amount: '2800000' },
        },
        NOV_19,
      );
      const data = (inv.body as { data: PurchaseInvoiceDetailWire }).data;
      expect(data.matchResult).toBe('MATCHED');
      await signPurchaseInvoice(h, data.id, h.finance).then((r) => expect(r.status).toBe(201));
      expect((await invoiceDetailOf(data.id)).poolExpected).toEqual({ amount: '2800000', currency: 'VND' });
      expect(await casesOf(data.id)).toEqual([]);
    });
  });
});
