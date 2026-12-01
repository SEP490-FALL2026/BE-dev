import request from 'supertest';
import { declareSubscription } from '../../support/builders/catalog.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SpendHarness, type Unit } from '../../support/spend-harness';

const h = new SpendHarness();
const M = 1_000_000;
/** The day the requests of this suite are approved and granted on: the same whatever day it runs, in the year the harness runs in. */
const DAY = `${h.year}-07-14`;

/**
 * `BR-MF1-09c` / R-E06 / `QĐ-106e` / `QĐ-116as` / `QĐ-120e`(2) / `QĐ-108d`, real PostgreSQL, through the real gate of the module of requests (D-38): the cost a grant
 * from the pool avoided is recorded once, when the task of a request that went through the approvals is completed. A K2 grant records the commitment of the year of
 * the grant divided by the people of the request; a K4 grant the amount of the request divided by them; a grant with a purchase records nothing. The fake gate of
 * `ProvisioningHarness` never reports an outcome, so these cases cannot stand on it (`pool-grant-avoided-cost.integration-spec.ts` keeps the ones that can).
 */
describe('the cost a grant from the pool avoided, on requests that went through the real approvals (integration, real PostgreSQL)', () => {
  /** What a request of one person costs for the year, said by the test (the harness writes it over the request the routes made). */
  const AMOUNT = 8_400_000;
  const units: Unit[] = [];
  let batch = 0;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    // Departments with a budget and an IT Admin in charge, made once: a case takes the next one, so no case spends its own time on them. They are made
    // on the day of the cases: a person who starts after the day a request is sent on is refused (`EMPLOYEE.NOT_STARTED`).
    await onBusinessDay(DAY, async () => {
      for (let i = 0; i < 8; i += 1) {
        const u = await h.departmentWithHead(`P-AVR${i + 1}`);
        await h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 });
        await h.budgetFor(u, { total: 500 * M });
        units.push(u);
      }
    });
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  const nextUnit = (): Unit => units.shift() as Unit;
  /**
   * Runs `make` on the business day `day`, said to the application and to the harness, and restores both when it is over. The commitment of a K2 request holds
   * the months of the year it is approved in and the avoided cost reads the commitment of the year of the grant, so a case that counts on a year says the day.
   */
  const onBusinessDay = async <T>(day: string, make: () => Promise<T>): Promise<T> => {
    const clockSpy = pretendBusinessToday(h.ctx.app, day);
    const todaySpy = jest.spyOn(h, 'today').mockReturnValue(day);
    try {
      return await make();
    } finally {
      todaySpy.mockRestore();
      clockSpy.mockRestore();
    }
  };
  /** A request of the member of the next department for the plan, priced at `amount` and approved for spending: it holds its commitment. */
  const approved = async (planId: string, amount: number): Promise<string> => {
    const id = await h.waitingForApprover(nextUnit(), planId, { amount });
    await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);

    return id;
  };
  const taskOf = async (requestId: string, body: object = {}): Promise<string> =>
    h.dataOf<{ task: { id: string } }>(await h.grant({ requestId, ...body }).expect(201)).task.id;
  /** The task taken and completed through the routes. */
  const completed = async (taskId: string, body: object = { evidence: 'Added to the workspace' }) => {
    await h.claim(taskId).expect(200);
    await h.complete(taskId, body).expect(200);
  };
  const avoided = async (taskId: string) =>
    (
      await h.ctx.sql.query<{
        provisioning_type: string;
        months: number | null;
        unit_minor: string;
        amount_minor: string;
        currency: string;
      }>(
        `SELECT provisioning_type, months, unit_minor::text, amount_minor::text, currency
           FROM pool_grant_avoided_costs WHERE provisioning_task_id = $1`,
        [taskId],
      )
    ).rows;
  const commitmentsOfRequest = async (requestId: string) =>
    (
      await h.ctx.sql.query<{ year: number; amount_minor: string }>(
        `SELECT year, amount_minor::text FROM budget_commitments WHERE request_id = $1 ORDER BY year`,
        [requestId],
      )
    ).rows;
  const k2Pool = async (seats: number) => {
    const subscriptionId = await h.subscription(seats, 'K2');

    return { subscriptionId, planId: await h.planOf(subscriptionId) };
  };

  it('K2 from the stock of the pool (QĐ-116as): the grant of 14/07 records the commitment of that year for the one person, once, with no month and no new commitment', async () => {
    const { subscriptionId, planId } = await k2Pool(3);
    const id = await onBusinessDay(DAY, () => approved(planId, AMOUNT));
    const held = await commitmentsOfRequest(id);
    const commitmentsBefore = await h.count('budget_commitments');

    const task = await onBusinessDay(DAY, async () => {
      const taskId = await taskOf(id, { subscriptionId });
      await completed(taskId);

      return taskId;
    });

    // The commitment of the year of the grant, read from the table, and the amount the test gave the request: the two are the one figure.
    expect(held).toEqual([{ year: h.year, amount_minor: String(AMOUNT) }]);
    expect(await avoided(task)).toEqual([
      {
        provisioning_type: 'K2',
        months: null,
        unit_minor: held[0].amount_minor,
        amount_minor: held[0].amount_minor,
        currency: 'VND',
      },
    ]);
    expect((await avoided(task))[0].amount_minor).toBe(String(AMOUNT));
    expect(await h.count('budget_commitments')).toBe(commitmentsBefore);
  });

  it('K2 (QĐ-116as, D-39): a grant completed in a year with no commitment of the request records nothing', async () => {
    const { subscriptionId, planId } = await k2Pool(3);
    const id = await onBusinessDay(DAY, () => approved(planId, AMOUNT));

    // The request holds the commitment of `h.year` only; the grant is completed on a day of the year after it.
    const task = await onBusinessDay(`${h.year + 1}-01-12`, async () => {
      const taskId = await taskOf(id, { subscriptionId });
      await completed(taskId);

      return taskId;
    });

    expect((await commitmentsOfRequest(id)).map((row) => row.year)).toEqual([h.year]);
    expect(await avoided(task)).toEqual([]);
  });

  it('K2 (R-E06): the grant taken from the stock records once, even when completed again; the grant that buys its seat records nothing', async () => {
    const { subscriptionId, planId } = await k2Pool(1);
    const [first, second] = await onBusinessDay(DAY, async () => [
      await approved(planId, AMOUNT),
      await approved(planId, AMOUNT),
    ]);

    const { stock, bought } = await onBusinessDay(DAY, async () => {
      const stockTask = await taskOf(first, { subscriptionId });
      // The one seat of the subscription is taken: the second grant buys the seat it takes.
      const boughtTask = h.dataOf<{ task: { id: string; purchase: { kind: string } | null } }>(
        await h.grant({ requestId: second, subscriptionId, purchase: {} }).expect(201),
      ).task;
      await completed(stockTask);
      await completed(boughtTask.id);
      await h.complete(stockTask, { evidence: 'again' });

      return { stock: stockTask, bought: boughtTask };
    });

    expect(bought.purchase).toMatchObject({ kind: 'POOL_TOP_UP' });
    expect(await avoided(stock)).toEqual([
      {
        provisioning_type: 'K2',
        months: null,
        unit_minor: String(AMOUNT),
        amount_minor: String(AMOUNT),
        currency: 'VND',
      },
    ]);
    expect(await avoided(bought.id)).toEqual([]);
  });

  describe('K4', () => {
    /** A K4 lot priced at 5 000 000 a license, bought for 2 licenses, with `keys` keys in its store; the vendor has a tax profile as the requests of the plan ask. */
    const k4Pool = async (keys: number) => {
      const planId = await h.plan('K4');
      const subscriptionId = await declareSubscription(h.ctx, h.it1.accessToken, {
        planId,
        kind: 'PERPETUAL',
        purchasedQuantity: 2,
        unitPrice: { amount: '5000000', currency: 'VND' },
        startDate: '2026-01-05',
      });
      await h
        .declareTaxProfile((await h.vendorOf(planId)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
        .expect(200);
      if (keys > 0) await importKeys(subscriptionId, keys);

      return { subscriptionId, planId };
    };
    const importKeys = async (subscriptionId: string, count: number) => {
      batch += 1;
      const keys = Array.from(
        { length: count },
        (_, i) => `AVR-${batch}-${String(i + 1).padStart(3, '0')}-ABCDE-12345`,
      );
      await request(h.server())
        .post('/api/v1/license-keys/imports')
        .set(h.as(h.it1))
        .send({ subscriptionId, keys })
        .expect(201);
    };
    const freeKey = async (subscriptionId: string): Promise<string> =>
      (
        await h.ctx.sql.query<{ id: string }>(
          `SELECT id FROM license_keys WHERE subscription_id = $1 AND status = 'IN_STORE' AND withdrawn_at IS NULL
            ORDER BY imported_at, id LIMIT 1`,
          [subscriptionId],
        )
      ).rows[0].id;

    it('BR-MF1-09c (QĐ-116as): a K4 key given from the stock of a lot that is not the request’s own records the amount of the request, once', async () => {
      const { subscriptionId, planId } = await k4Pool(1);
      const id = await onBusinessDay(DAY, () => approved(planId, 5 * M));
      const key = await freeKey(subscriptionId);

      const task = await onBusinessDay(DAY, async () => {
        const taskId = await taskOf(id, { subscriptionId });
        await completed(taskId, { evidence: 'Key activated', licenseKeyId: key });

        return taskId;
      });

      expect(await avoided(task)).toEqual([
        { provisioning_type: 'K4', months: null, unit_minor: '5000000', amount_minor: '5000000', currency: 'VND' },
      ]);
    });

    it('BR-MF1-09c: a K4 key the grant bought for the request itself records nothing', async () => {
      const { subscriptionId, planId } = await k4Pool(1);
      const [first, second] = await onBusinessDay(DAY, async () => [
        await approved(planId, 5 * M),
        await approved(planId, 5 * M),
      ]);

      const { stock, bought } = await onBusinessDay(DAY, async () => {
        const stockTask = await taskOf(first, { subscriptionId });
        await completed(stockTask, { evidence: 'Key activated', licenseKeyId: await freeKey(subscriptionId) });
        // The store is empty now: the second request buys its key, imports it and gives it.
        const boughtTask = await taskOf(second, { subscriptionId, purchase: { reason: 'Pool empty' } });
        await importKeys(subscriptionId, 1);
        await completed(boughtTask, { evidence: 'Bought and activated', licenseKeyId: await freeKey(subscriptionId) });

        return { stock: stockTask, bought: boughtTask };
      });

      expect(await avoided(stock)).toHaveLength(1);
      expect(await avoided(bought)).toEqual([]);
    });
  });
});
