import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { GroupHarness } from '../../support/group-harness';
import { k1Checklist } from '../../support/k1-checklist';
import { PgRelay } from '../../support/pg-relay';
import { pretendBusinessToday } from '../../support/pretend-today';
import { dataStatements, QueryCounter } from '../../support/query-count';
import { handOthersToSecondItAdmin } from '../../support/second-it-admin';
import { takeOwnerOff } from '../../support/shared-pool-subscription';
import type { Unit } from '../../support/spend-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new GroupHarness();
const M = 1_000_000;

interface MissingWire {
  linkKind: string;
  requestId: string | null;
  subscriptionId: string | null;
  label: string;
  servicePeriodMonth: string;
  periodIndex: number | null;
  periodCount: number | null;
  paymentDate: string;
  dueDate: string;
  plan: { planId: string; planName: string; applicationName: string; logoUrl: string | null };
  department: { id: string; name: string } | null;
}
interface Page {
  items: MissingWire[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
}

/**
 * The periods of a right paid by the month or the year that have no invoice (`PI-2`, `QĐ-111x`, `R-30`, T-PI): a `K1` right that a request
 * granted on Tuesday 10/11/2026 pays on the 10th, its invoice is due the fifth working day after (Tuesday 17/11) and the period carries the mark
 * from 18/11, not on 17/11; an invoice that was returned does not count; a subscription is paid by its cycle and shown to the IT Admin who answers for it. On real
 * PostgreSQL, through the route, with the day the organization is on pretended.
 */
describe('the periods that have no invoice over PostgreSQL (PI-2, T-PI)', () => {
  let relay: PgRelay;
  let counter: QueryCounter;
  let k1Subscription: string;
  let k1: string;
  let it2: ApiAccount;
  let serial = 0;
  let numbers = 0;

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
    k1Subscription = await h.subscription(20, 'K1');
    k1 = await h.planOf(k1Subscription);
  }, 240000);

  afterAll(async () => {
    await h.stop();
    await relay?.stop();
  });

  afterEach(() => jest.restoreAllMocks());

  const day = (date: string) => pretendBusinessToday(h.ctx.app, date);
  const missing = (account: ApiAccount, query: Record<string, string | number> = {}) =>
    request(h.server()).get('/api/v1/purchase-invoices/missing-periods').query(query).set(h.as(account));
  const periods = async (account: ApiAccount, query: Record<string, string | number> = {}) =>
    h.dataOf<Page>(await missing(account, query).expect(200));
  const ofRequest = async (account: ApiAccount, requestId: string) =>
    (await periods(account, { pageSize: 100 })).items.filter((row) => row.requestId === requestId);
  const ofSubscription = async (account: ApiAccount, subscriptionId: string) =>
    (await periods(account, { pageSize: 100 })).items.filter((row) => row.subscriptionId === subscriptionId);

  /** A department the IT Admin `it1` works, with a budget. */
  const unit = async (): Promise<Unit> => {
    serial += 1;
    const made = await h.departmentWithHead(`P-MP${serial}`);
    await h.setItAdminInCharge(made.department, { employeeId: h.it1.employeeId, account: h.it1 });
    await h.budgetFor(made, { total: 100 * M });

    return made;
  };
  /**
   * A request for a `K1` right of `months` months of use that the IT Admin granted to one person and completed: the grant is real, then the day
   * it was completed is put on `grantedAt`. The seat ends after the months of use counted from the day the suite runs, never before 2026-11-15, so
   * a day the suite pretends within `months` months of 2026-11-15 finds the seat held.
   */
  const granted = async (u: Unit, months: number, grantedAt: string): Promise<string> => {
    const id = await h.waitingForApprover(u, k1, { amount: months * M });
    await h.ctx.sql.query(`UPDATE access_requests SET term_months = $2, expected_end_date = NULL WHERE id = $1`, [
      id,
      months,
    ]);
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
    const task = h.dataOf<{ task: { id: string } }>(
      await h.grantLine({ requestId: id, subscriptionId: k1Subscription }, h.it1).expect(201),
    ).task;
    await h.claim(task.id).expect(200);
    await h
      .complete(task.id, { evidence: 'Registered on the work email', k1Checklist: k1Checklist('GRANT') })
      .expect(200);
    await h.ctx.sql.query(`UPDATE access_requests SET grant_completed_at = $2 WHERE id = $1`, [id, grantedAt]);

    return id;
  };
  /** A finished upload of a purchase document by `it1`. */
  const document = async (): Promise<string> => {
    const id = randomUUID();
    numbers += 1;
    await h.ctx.sql.query(
      `INSERT INTO document_attachments (id, organization_id, purpose, status, file_name, content_type, size_bytes, object_key,
         final_object_key, uploaded_by_app_user_id)
       VALUES ($1, $2, 'PURCHASE_DOCUMENT'::"DocumentPurpose", 'PENDING_ATTACH', 'hoa-don.pdf', 'application/pdf', 1000, $3, $4, $5)`,
      [
        id,
        h.seed.organizationId,
        `documents/mp/${numbers}-${id}`,
        `documents/mp/kept-${numbers}-${id}`,
        h.it1.appUserId,
      ],
    );

    return id;
  };
  /** The invoice of one month that `it1` submits for a request or a subscription. */
  const submitted = async (link: { requestId: string } | { subscriptionId: string }, month: string) => {
    numbers += 1;
    const path = 'requestId' in link ? '/request' : '/subscription';
    const response = await request(h.server())
      .post(`/api/v1/purchase-invoices${path}`)
      .set(h.as(h.it1))
      .send({
        ...link,
        vendorInvoiceNumber: `MP-${numbers}`,
        issuedOn: `${month}-11`,
        servicePeriodMonth: month,
        quantity: 1,
        unitPriceOriginal: { amount: '1000000', currency: 'VND' },
        netAmount: { amount: '1000000' },
        paymentSource: 'COMPANY_CARD',
        documentIds: [await document()],
      })
      .expect(201);

    return h.dataOf<{ id: string }>(response).id;
  };
  const returned = (id: string) =>
    h.ctx.sql.query(
      `UPDATE purchase_invoices SET state = 'RETURNED', decided_by_employee_id = $2, decided_at = now(), return_reason = 'Thiếu thuế' WHERE id = $1`,
      [id, h.finance.employeeId],
    );

  it('marks a payment of 10/11/2026 from 17/11, the day after its fifth working day (the payment day is the first), and not on 16/11 (T-PI, QĐ-104k(2))', async () => {
    const requestId = await granted(await unit(), 3, '2026-11-10T10:00:00Z');

    day('2026-11-16');
    expect(await ofRequest(h.it1, requestId)).toEqual([]);

    day('2026-11-17');
    const [row, ...rest] = await ofRequest(h.it1, requestId);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      linkKind: 'REQUEST',
      subscriptionId: null,
      label: 'NEW_PURCHASE',
      servicePeriodMonth: '2026-11',
      periodIndex: 1,
      periodCount: 3,
      paymentDate: '2026-11-10',
      dueDate: '2026-11-16',
      plan: { planId: k1 },
    });
    expect(row.plan.applicationName).toEqual(expect.any(String));
    expect(row.department?.name).toEqual(expect.any(String));
    expect(await ofRequest(h.finance, requestId)).toEqual([row]);
  });

  it('marks each month that has passed its due day with no invoice, the oldest first, and no month after the months of use', async () => {
    const requestId = await granted(await unit(), 2, '2026-11-10T10:00:00Z');

    // The payment of 10/01/2027 would be a third month of use: it is not one.
    day('2027-01-09');
    const rows = await ofRequest(h.it1, requestId);

    expect(
      rows.map((row) => [row.servicePeriodMonth, row.paymentDate, row.dueDate, row.label, row.periodIndex]),
    ).toEqual([
      ['2026-11', '2026-11-10', '2026-11-16', 'NEW_PURCHASE', 1],
      ['2026-12', '2026-12-10', '2026-12-16', 'NEW_PURCHASE', 2],
    ]);
  });

  it('takes the mark off when the invoice of the month is submitted, and puts it back when Finance returns it', async () => {
    const requestId = await granted(await unit(), 3, '2026-11-10T10:00:00Z');
    day('2026-12-20');
    expect((await ofRequest(h.it1, requestId)).map((row) => row.servicePeriodMonth)).toEqual(['2026-11', '2026-12']);

    const invoice = await submitted({ requestId }, '2026-11');
    expect((await ofRequest(h.it1, requestId)).map((row) => row.servicePeriodMonth)).toEqual(['2026-12']);

    await returned(invoice);
    expect((await ofRequest(h.it1, requestId)).map((row) => row.servicePeriodMonth)).toEqual(['2026-11', '2026-12']);
  });

  it('shows an IT Admin the periods of the departments they work and not the others, Finance every one, and counts them on the overview', async () => {
    const requestId = await granted(await unit(), 1, '2026-11-10T10:00:00Z');
    day('2026-11-20');

    expect(await ofRequest(h.it1, requestId)).toHaveLength(1);
    expect(await ofRequest(it2, requestId)).toEqual([]);
    expect(await ofRequest(h.finance, requestId)).toHaveLength(1);

    const total = (await periods(h.it1)).pagination.totalItems;
    const overview = h.dataOf<{
      sections: { missingInvoicePeriods: { state: string; count: number; sourceOperationId: string } };
    }>(await request(h.server()).get('/api/v1/dashboards/it-admin').set(h.as(h.it1)).expect(200));
    expect(overview.sections.missingInvoicePeriods).toEqual({
      state: 'COUNTED',
      count: total,
      sourceOperationId: 'purchaseInvoiceMissingPeriodList',
      reason: null,
    });
  });

  it('follows the cycle of a subscription from the day the system came to know it, and counts a submitted invoice of a month', async () => {
    const owned = await h.subscription(10, 'K2');
    // Known since 01/10/2026: the payments are the 5th of each month (start 05/01, by the month); the months before are not its to answer for.
    await h.ctx.sql.query(`UPDATE subscriptions SET created_at = '2026-10-01T03:00:00Z' WHERE id = $1`, [owned]);

    day('2026-12-14');
    expect(
      (await ofSubscription(h.it1, owned)).map((row) => [
        row.servicePeriodMonth,
        row.paymentDate,
        row.dueDate,
        row.label,
      ]),
    ).toEqual([
      ['2026-10', '2026-10-05', '2026-10-09', 'RENEWAL'],
      ['2026-11', '2026-11-05', '2026-11-11', 'RENEWAL'],
      ['2026-12', '2026-12-05', '2026-12-11', 'RENEWAL'],
    ]);

    await submitted({ subscriptionId: owned }, '2026-11');
    expect((await ofSubscription(h.it1, owned)).map((row) => row.servicePeriodMonth)).toEqual(['2026-10', '2026-12']);
    // The IT Admin of another subscription does not see them; Finance sees every subscription.
    expect(await ofSubscription(it2, owned)).toEqual([]);
    expect((await ofSubscription(h.finance, owned)).map((row) => row.servicePeriodMonth)).toEqual([
      '2026-10',
      '2026-12',
    ]);
  });

  it('gives the periods of a subscription to the IT Admin who answers for it and to Finance, with no department, and a submitted invoice takes the mark off', async () => {
    const pool = await takeOwnerOff(h, await h.subscription(10, 'K2'));
    await h.ctx.sql.query(`UPDATE subscriptions SET created_at = '2026-10-01T03:00:00Z' WHERE id = $1`, [pool]);

    day('2026-12-14');
    const seen = await ofSubscription(h.it1, pool);

    expect(seen.map((row) => [row.servicePeriodMonth, row.paymentDate, row.label])).toEqual([
      ['2026-10', '2026-10-05', 'RENEWAL'],
      ['2026-11', '2026-11-05', 'RENEWAL'],
      ['2026-12', '2026-12-05', 'RENEWAL'],
    ]);
    expect(seen.map((row) => row.department)).toEqual([null, null, null]);
    expect(await ofSubscription(it2, pool)).toEqual([]);
    expect(await ofSubscription(h.finance, pool)).toEqual(seen);

    await submitted({ subscriptionId: pool }, '2026-11');
    expect((await ofSubscription(h.it1, pool)).map((row) => row.servicePeriodMonth)).toEqual(['2026-10', '2026-12']);
  });

  it('pages the periods with a total that does not move and an order with no tie', async () => {
    day('2026-12-14');
    const all = (await periods(h.finance, { pageSize: 100 })).items;
    expect(all.length).toBeGreaterThan(2);

    const first = await periods(h.finance, { page: 1, pageSize: 2 });
    const second = await periods(h.finance, { page: 2, pageSize: 2 });

    expect(first.pagination).toMatchObject({ page: 1, pageSize: 2, totalItems: all.length });
    expect(first.items).toEqual(all.slice(0, 2));
    expect(second.items).toEqual(all.slice(2, 4));
    const keys = all.map((row) => `${row.dueDate}|${row.requestId ?? row.subscriptionId}|${row.servicePeriodMonth}`);
    expect(keys).toEqual([...keys].sort());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('runs the same number of statements whatever the number of periods', async () => {
    await granted(await unit(), 3, '2026-11-02T10:00:00Z');
    await granted(await unit(), 3, '2026-11-03T10:00:00Z');
    day('2026-12-14');
    const statementsOf = async () =>
      dataStatements((await counter.run(async () => missing(h.finance, { pageSize: 100 }).expect(200))).statements)
        .length;
    const before = await statementsOf();
    const rowsBefore = (await periods(h.finance, { pageSize: 100 })).items.length;

    // Three more requests and a subscription, made on the real day and read on the pretended one: more rows, the same statements.
    jest.restoreAllMocks();
    await granted(await unit(), 3, '2026-11-04T10:00:00Z');
    await granted(await unit(), 3, '2026-11-05T10:00:00Z');
    const last = await unit();
    await granted(last, 3, '2026-11-06T10:00:00Z');
    const more = await h.subscription(10, 'K2');
    await h.ctx.sql.query(`UPDATE subscriptions SET created_at = '2026-10-01T03:00:00Z' WHERE id = $1`, [more]);
    day('2026-12-14');
    const rowsAfter = (await periods(h.finance, { pageSize: 100 })).items.length;

    expect(rowsAfter).toBeGreaterThan(rowsBefore + 5);
    expect(await statementsOf()).toBe(before);
  });

  async function paidContinuation(kind: 'ANNUAL' | 'MONTHLY', recorded: string) {
    const start = '2026-12-01';
    const previousStart = kind === 'ANNUAL' ? '2025-12-01' : '2026-10-01';
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Figma payment schedules');
    const plan = await world.plan(vendorId, 'Figma monthly seats');
    const previousId = await world.period(plan, workspaceId, {
      startDate: previousStart,
      endDate: '2026-11-30',
      quantity: 1,
      autoRenew: true,
    });
    const previousLine = await world.line(previousId, workspaceId, plan, {
      ledgerOpenedOn: previousStart,
      closedOn: '2026-11-30',
      closedReason: 'RENEWED',
    });
    const nextId = await world.period(plan, workspaceId, {
      startDate: start,
      endDate: '2027-11-30',
      quantity: 1,
      renewedFromId: previousId,
      autoRenew: true,
    });
    const line = await world.line(nextId, workspaceId, plan, {
      ledgerOpenedOn: start,
      renewedFromLineId: previousLine,
    });
    await world.adjust(previousLine, previousStart, 1);
    await world.adjust(line, start, 1, 'RENEWAL');
    for (const [id, knownOn] of [
      [previousId, previousStart],
      [nextId, recorded],
    ]) {
      await h.ctx.sql.query(
        `UPDATE subscriptions SET billing_cycle = $2, commitment_term_months = $3,
           responsible_it_admin_employee_id = $4, created_at = $5::date + time '03:00', invoiced_later = false, renewal_date = $6
          WHERE id = $1`,
        [id, kind, kind === 'ANNUAL' ? 12 : 1, h.it1.employeeId, knownOn, id === previousId ? start : '2027-12-01'],
      );
    }

    return { previousId, nextId };
  }

  it('VD-F3 includes the December 1 annual payment when a renewal is recorded December 15', async () => {
    const { nextId } = await paidContinuation('ANNUAL', '2026-12-15');
    day('2026-12-16');
    expect((await ofSubscription(h.it1, nextId)).map((row) => row.paymentDate)).toEqual(['2026-12-01']);
  });

  it('VD-F3c keeps October and November on the unbilled previous subscription and December on its continuation', async () => {
    const { previousId, nextId } = await paidContinuation('MONTHLY', '2026-12-01');
    const asPair = ({ subscriptionId, paymentDate }: MissingWire) => [subscriptionId, paymentDate];
    day('2026-12-01');
    expect((await ofSubscription(h.it1, previousId)).map(asPair)).toEqual([
      [previousId, '2026-10-01'],
      [previousId, '2026-11-01'],
    ]);
    expect(await ofSubscription(h.it1, nextId)).toEqual([]);
    day('2026-12-10');
    expect((await ofSubscription(h.it1, previousId)).map(asPair)).toEqual([
      [previousId, '2026-10-01'],
      [previousId, '2026-11-01'],
    ]);
    expect((await ofSubscription(h.it1, nextId)).map(asPair)).toEqual([[nextId, '2026-12-01']]);
  });
});
