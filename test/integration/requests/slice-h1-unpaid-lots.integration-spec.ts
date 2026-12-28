import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { InvoiceTaskRecipientService } from '../../../src/modules/requests/invoice-task/invoice-task-recipient.service';
import { InvoiceTaskSweepService } from '../../../src/modules/requests/invoice-task/invoice-task-sweep.service';
import {
  INVOICE_PERIOD_SOURCE,
  type InvoicePeriodSource,
} from '../../../src/modules/requests/invoice-task/invoice-period-source.types';
import type { ApiAccount } from '../../support/api-accounts';
import { GroupHarness } from '../../support/group-harness';
import { PgRelay } from '../../support/pg-relay';
import { pretendBusinessToday } from '../../support/pretend-today';
import { dataStatements, QueryCounter } from '../../support/query-count';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';

const h = new GroupHarness();
const M = 1_000_000;

interface MissingWire {
  linkKind: string;
  requestId: string | null;
  subscriptionId: string | null;
  licenseLotId: string | null;
  label: string;
  servicePeriodMonth: string;
  periodIndex: number | null;
  periodCount: number | null;
  paymentDate: string;
  dueDate: string;
}

describe('Slice H1 & H5 #12: unpaid K4 lots, 0->paid reopen, and batched recipients (integration)', () => {
  let relay: PgRelay;
  let counter: QueryCounter;
  let k4PlanId: string;
  let it2: ApiAccount;
  let serial = 0;

  beforeAll(async () => {
    await h.start({
      appDatabaseUrl: async (directUrl) => {
        const url = new URL(directUrl);
        relay = await PgRelay.start(url.hostname, Number(url.port || 5432));
        url.port = String(relay.port);
        return url.toString();
      },
    });
    counter = QueryCounter.on(relay);
    await h.withApprover();
    it2 = await handOthersToSecondItAdmin(h);
    k4PlanId = await h.plan('K4');
  }, 240000);

  afterAll(async () => {
    await h.stop();
    await relay?.stop();
  });

  afterEach(() => jest.restoreAllMocks());

  const day = (date: string) => pretendBusinessToday(h.ctx.app, date);
  const missingOf = async (account: ApiAccount) =>
    h.dataOf<{ items: MissingWire[]; pagination: { totalItems: number } }>(
      await request(h.server())
        .get('/api/v1/purchase-invoices/missing-periods')
        .query({ pageSize: 100 })
        .set(h.as(account))
        .expect(200),
    );
  const lotRowsOf = async (account: ApiAccount, lotId: string) =>
    (await missingOf(account)).items.filter((row) => row.licenseLotId === lotId);
  const insertLot = async (opts: {
    purchasedOn: string;
    unitPriceMinor: bigint;
    purpose: 'STOCK' | 'REQUEST';
    requestId?: string | null;
    responsibleItAdminEmployeeId: string | null;
  }) => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_lots
         (id, organization_id, plan_id, purchased_on, license_count, unit_price_minor, purpose, request_id, responsible_it_admin_employee_id)
       VALUES ($1, $2, $3, $4::date, 10, $5, $6, $7, $8)`,
      [
        id,
        h.seed.organizationId,
        k4PlanId,
        opts.purchasedOn,
        opts.unitPriceMinor.toString(),
        opts.purpose,
        opts.requestId ?? null,
        opts.responsibleItAdminEmployeeId,
      ],
    );
    return id;
  };
  const purchaseDoc = async (account: ApiAccount) => {
    const id = randomUUID();
    serial += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments
         (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key, final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT', 'PENDING_ATTACH', 'lot-inv.pdf', 'application/pdf', 1000, $3, $4, $5)`,
      [id, h.seed.organizationId, `h1/${serial}/${id}`, `h1/kept/${serial}/${id}`, account.appUserId],
    );
    return id;
  };

  it('VD-H1, H1b, H1c, H1e: overdue STOCK lot visibility, submission clearing, dashboard count, and idempotent sweep', async () => {
    const lotId = await insertLot({
      purchasedOn: '2026-11-02',
      unitPriceMinor: 1_000_000n,
      purpose: 'STOCK',
      responsibleItAdminEmployeeId: h.it1.employeeId,
    });

    // VD-H1: on due date 2026-11-06 not overdue; on 2026-11-09 overdue and counted in IT overview.
    day('2026-11-06');
    expect(await lotRowsOf(h.it1, lotId)).toEqual([]);

    day('2026-11-09');
    const onNov9 = await lotRowsOf(h.it1, lotId);
    expect(onNov9).toMatchObject([
      {
        linkKind: 'LICENSE_LOT',
        requestId: null,
        subscriptionId: null,
        licenseLotId: lotId,
        label: 'NEW_PURCHASE',
        servicePeriodMonth: '2026-11',
        periodIndex: null,
        periodCount: null,
        paymentDate: '2026-11-02',
        dueDate: '2026-11-06',
      },
    ]);
    const totalIt1 = (await missingOf(h.it1)).pagination.totalItems;
    const overview = h.dataOf<{ sections: { missingInvoicePeriods: { count: number } } }>(
      await request(h.server()).get('/api/v1/dashboards/it-admin').set(h.as(h.it1)).expect(200),
    );
    expect(overview.sections.missingInvoicePeriods.count).toBe(totalIt1);

    // VD-H1c: non-responsible IT Admin sees 0; Finance sees 1.
    expect(await lotRowsOf(it2, lotId)).toEqual([]);
    expect(await lotRowsOf(h.finance, lotId)).toHaveLength(1);

    // VD-H1e: unpaidPeriods() yields no lots; sweep twice creates 1 task with dueOn = 2026-11-06.
    const source = h.ctx.app.get<InvoicePeriodSource>(INVOICE_PERIOD_SOURCE);
    const periods = await source.unpaidPeriods();
    expect(periods.every((p) => p.kind === 'SUBSCRIPTION' || p.kind === 'REQUEST')).toBe(true);

    const sweeper = h.ctx.app.get(InvoiceTaskSweepService);
    await sweeper.sweep(new Date('2026-11-06T03:00:00Z'));
    await sweeper.sweep(new Date('2026-11-06T04:00:00Z'));
    const tasks = await h.ctx.sql.query<{ id: string; due_on: string }>(
      `SELECT id, due_on::text FROM invoice_tasks WHERE subject_kind = 'LICENSE_LOT' AND subject_id = $1`,
      [lotId],
    );
    expect(tasks.rows).toEqual([{ id: expect.any(String) as string, due_on: '2026-11-06' }]);

    // VD-H1b: submitting an invoice removes it from missing-periods.
    await request(h.server())
      .post('/api/v1/purchase-invoices/license-lot')
      .set(h.as(h.it1))
      .send({
        licenseLotId: lotId,
        vendorInvoiceNumber: `LOT-H1-${lotId.slice(0, 8)}`,
        issuedOn: '2026-11-09',
        servicePeriodMonth: '2026-11',
        quantity: 10,
        unitPriceOriginal: { amount: '1000000', currency: 'VND' },
        netAmount: { amount: '10000000' },
        paymentSource: 'COMPANY_CARD',
        documentIds: [await purchaseDoc(h.it1)],
      })
      .expect(201);
    expect(await lotRowsOf(h.it1, lotId)).toEqual([]);
  });

  it('VD-H1d & VD-H1g: excludes 0-price lot (closes ENDED), then reopens ENDED task when price edits 0 -> 1M', async () => {
    const freeLotId = await insertLot({
      purchasedOn: '2026-11-02',
      unitPriceMinor: 0n,
      purpose: 'STOCK',
      responsibleItAdminEmployeeId: h.it1.employeeId,
    });
    const freeTaskId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO invoice_tasks (id, organization_id, subject_kind, subject_id, payment_date, due_on, state, created_at, updated_at)
       VALUES ($1, $2, 'LICENSE_LOT', $3, '2026-11-02', '2026-11-06', 'OPEN', now(), now())`,
      [freeTaskId, h.seed.organizationId, freeLotId],
    );

    day('2026-11-09');
    expect(await lotRowsOf(h.it1, freeLotId)).toEqual([]);

    const sweeper = h.ctx.app.get(InvoiceTaskSweepService);
    await sweeper.sweep(new Date('2026-11-09T03:00:00Z'));
    await sweeper.sweep(new Date('2026-11-09T04:00:00Z'));
    const freeTask = await h.ctx.sql.query<{ state: string; closed_reason: string | null }>(
      `SELECT state::text, closed_reason::text FROM invoice_tasks WHERE id = $1`,
      [freeTaskId],
    );
    expect(freeTask.rows[0]).toEqual({ state: 'DONE', closed_reason: 'ENDED' });

    // VD-H1g: paid lot -> open task -> edit 0 -> close ENDED -> edit 1M -> reopen same task.
    const lotG = await insertLot({
      purchasedOn: '2026-11-02',
      unitPriceMinor: 1_000_000n,
      purpose: 'STOCK',
      responsibleItAdminEmployeeId: h.it1.employeeId,
    });
    await sweeper.sweep(new Date('2026-11-09T05:00:00Z'));
    await h.ctx.sql.query(`UPDATE license_lots SET unit_price_minor = 0 WHERE id = $1`, [lotG]);
    await sweeper.sweep(new Date('2026-11-09T06:00:00Z'));
    const afterZero = await h.ctx.sql.query<{ id: string; state: string; closed_reason: string | null }>(
      `SELECT id, state::text, closed_reason::text FROM invoice_tasks WHERE subject_kind = 'LICENSE_LOT' AND subject_id = $1`,
      [lotG],
    );
    expect(afterZero.rows).toEqual([{ id: expect.any(String) as string, state: 'DONE', closed_reason: 'ENDED' }]);

    await h.ctx.sql.query(`UPDATE license_lots SET unit_price_minor = 1000000 WHERE id = $1`, [lotG]);
    await sweeper.sweep(new Date('2026-11-09T07:00:00Z'));
    const afterPaid = await h.ctx.sql.query<{ id: string; state: string; closed_reason: string | null }>(
      `SELECT id, state::text, closed_reason::text FROM invoice_tasks WHERE subject_kind = 'LICENSE_LOT' AND subject_id = $1`,
      [lotG],
    );
    expect(afterPaid.rows).toEqual([{ id: afterZero.rows[0].id, state: 'OPEN', closed_reason: null }]);
    const reopenAudit = await h.ctx.sql.query<{ before: { closedReason?: string } }>(
      `SELECT before FROM audit_events WHERE action = 'INVOICE_TASK.REOPENED' AND resource_id = $1 ORDER BY occurred_at DESC LIMIT 1`,
      [afterZero.rows[0].id],
    );
    expect(reopenAudit.rows[0]?.before.closedReason).toBe('ENDED');
    expect(await lotRowsOf(h.it1, lotG)).toHaveLength(1);
  });

  it('VD-H1f: routes REQUEST-purpose lot to acting IT Admin of the request department, not lot.responsibleItAdminEmployeeId', async () => {
    serial += 1;
    const kd = await h.departmentWithHead(`P-KD-${serial}`);
    await h.setItAdminInCharge(kd.department, { employeeId: it2.employeeId, account: it2 });
    await h.budgetFor(kd, { total: 50 * M });
    const reqId = await h.waitingForApprover(kd, await h.plan('K1'), { amount: 5 * M });

    const reqLotId = await insertLot({
      purchasedOn: '2026-11-02',
      unitPriceMinor: 1_000_000n,
      purpose: 'REQUEST',
      requestId: reqId,
      responsibleItAdminEmployeeId: h.it1.employeeId,
    });

    day('2026-11-09');
    await h.ctx.app.get(InvoiceTaskSweepService).sweep(new Date('2026-11-09T03:00:00Z'));
    expect(await lotRowsOf(it2, reqLotId)).toHaveLength(1);
    expect(await lotRowsOf(h.it1, reqLotId)).toEqual([]);

    const taskRow = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT id FROM invoice_tasks WHERE subject_kind = 'LICENSE_LOT' AND subject_id = $1`,
        [reqLotId],
      )
    ).rows[0];
    await request(h.server()).get(`/api/v1/invoice-tasks/${taskRow.id}`).set(h.as(it2)).expect(200);
    await request(h.server()).get(`/api/v1/invoice-tasks/${taskRow.id}`).set(h.as(h.it1)).expect(404);
  });

  it('H5 #12: InvoiceTaskRecipientService.recipientsOf keeps O(1) SQL statement count for 1 vs 50 subscriptions', async () => {
    const svc = h.ctx.app.get(InvoiceTaskRecipientService);
    const makeSubs = async (count: number) => {
      const rows = [];
      for (let i = 0; i < count; i += 1) {
        const subId = await h.subscription(5, 'K2');
        rows.push({
          id: randomUUID(),
          organizationId: h.seed.organizationId,
          subjectKind: 'SUBSCRIPTION' as const,
          subjectId: subId,
          paymentDate: '2026-12-01',
          dueOn: '2026-12-08',
          state: 'OPEN' as const,
          closedReason: null,
          closedAt: null,
          createdAt: new Date(),
        });
      }
      return rows;
    };
    const one = await makeSubs(1);
    const fifty = await makeSubs(50);

    const count1 = dataStatements((await counter.run(() => svc.recipientsOf(one))).statements).length;
    const count50 = dataStatements((await counter.run(() => svc.recipientsOf(fifty))).statements).length;
    expect(count50).toBe(count1);
  }, 120000);
});
