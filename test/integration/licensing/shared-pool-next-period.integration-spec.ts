import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import type { ApiAccount } from '../../support/api-accounts';
import { buildActivatedAccount, principalOf } from '../../support/builders/account.builder';
import { RevocationHarness } from '../../support/revocation-harness';
import { takeOwnerOff } from '../../support/shared-pool-subscription';
import { carry, nextPeriod } from '../../support/subscription-periods';

const h = new RevocationHarness();

/**
 * G9-01 (`BR-MF1-09a`, `BR-MF1-09b`, F-012), real PostgreSQL: the outcome of a renewal recorded ahead of the next period. Until the next
 * period runs, the period that runs and the next one are one pool, and a seat carried to the next period takes its place from its first
 * day, as the database counts it (`license_assignments_seat_capacity`): an IT Admin can buy when the pool is full, and a next period still
 * a draft leaves the period that runs grantable. The seats carried to the next period are the seats of the period that runs, so the pool counts them once
 * (`B2B-02`, `QĐ-111n`).
 */
describe('G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL)', () => {
  let counter = 0;
  const code = () => `E-NP-${(counter += 1)}`;
  let people: string[] = [];
  let answering: ApiAccount;
  const person = (): string => people.shift() as string;

  /**
   * The next period of `previousId` as a renewal records it (W3): its lines are made, with `seats` bought on each, so the seats of the next
   * period are in the ledger and the grant can buy one there (`carryOrBuy`). The rights are carried by `carry`, as before.
   */
  const nextWithLines = async (
    previousId: string,
    startsOn: string,
    seats: number,
    billingCycle: 'MONTHLY' | 'ANNUAL' = 'MONTHLY',
  ): Promise<string> => {
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const periods = h.ctx.app.get(SubscriptionPeriodApi);
    const live = (await periods.linesOfSubscription(previousId)).filter((line) => line.closedReason === null);
    const next = await h.ctx.app.get(TransactionRunner).run((tx) =>
      periods.recordNextPeriod(tx, actor, {
        carrySeats: [],
        previousSubscriptionId: previousId,
        lines: live.map((line) => ({ previousLineId: line.id, quantity: seats })),
        billingCycle,
        startDate: startsOn,
        autoRenew: billingCycle === 'ANNUAL',
        allowsMidTermReduction: false,
      }),
    );

    return next.subscriptionId;
  };
  /** The seats bought of a subscription as its ledger holds them (`seat_changes`), whatever the day. */
  const ledgerOf = async (subscriptionId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ seats: string }>(
          `SELECT COALESCE(sum(c.delta), 0) AS seats FROM seat_changes c JOIN subscription_lines l ON l.id = c.subscription_line_id
            WHERE l.subscription_id = $1`,
          [subscriptionId],
        )
      ).rows[0].seats,
    );

  beforeAll(async () => {
    await h.start();
    people = [];
    for (let i = 0; i < 20; i += 1) people.push(await h.person(`E-NPX-${i}`));
    answering = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'E-IT-NP',
      email: 'it-np@acme.vn',
      role: 'IT_ADMIN',
    });
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('G9-01 a full pool whose seats were carried to a next period not started yet has no free seat: a grant buys, and one without a purchase is 409 SEAT_CAPACITY', async () => {
    const running = await h.subscription(2, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextWithLines(running, startsOn, 2);
    await carry(h, running, next, startsOn);

    const capacity = await h.grant({ requestId: h.gate.grantable(person(), planId) }).expect(409);
    expect(h.codeOf(capacity)).toBe('LICENSE_ASSIGNMENT.SEAT_CAPACITY');
    expect(h.detailsOf(capacity)).toEqual({ freeSeatsInPool: 0 });

    // The seat it buys goes on into the next period (FX2-R1): no department owns it (QĐ-113g), so it is the pool and buys that seat for the person too.
    const bought = await h.grant({ requestId: await h.realGrantable(person(), planId), purchase: {} }).expect(201);
    expect(h.dataOf<{ task: { purchase: { kind: string } | null } }>(bought).task.purchase).toMatchObject({
      kind: 'POOL_TOP_UP',
    });
    expect(await ledgerOf(next)).toBe(3);
  });

  it('B2B-02 the seats carried to a next period not started yet are the same seats: ten seats and four people leave six free, not twelve', async () => {
    const running = await h.subscription(10, 'K2');
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextPeriod(h, running, 'ACTIVE', startsOn);
    await carry(h, running, next, startsOn);

    const refused = await h.grant({ requestId: h.gate.grantable(person(), planId), purchase: {} }).expect(409);

    expect(h.codeOf(refused)).toBe('PROVISIONING.PURCHASE_NOT_ALLOWED');
    expect(h.detailsOf(refused)).toMatchObject({ freeSeats: 6, subscriptionIds: [running] });
  });

  it('B2B-02 the next period adds no seat to give before it runs: an extra seat it bought is not free today, so a grant that buys is recorded on the period that runs', async () => {
    const running = await h.subscription(1, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    // The next period buys two seats: the extra one is not free today, so the grant that buys is recorded on the period that runs.
    const next = await nextWithLines(running, startsOn, 2);
    await carry(h, running, next, startsOn);

    const bought = await h.grant({ requestId: await h.realGrantable(person(), planId), purchase: {} }).expect(201);

    const task = h.dataOf<{ task: { assignmentId: string; purchase: { kind: string } | null } }>(bought).task;
    expect(task.purchase).toMatchObject({ kind: 'POOL_TOP_UP' });
    const { rows } = await h.ctx.sql.query<{ subscription_id: string }>(
      `SELECT subscription_id FROM license_assignments WHERE id = $1`,
      [task.assignmentId],
    );
    expect(rows[0].subscription_id).toBe(running);
  });

  it('G9-05 a grant that names a period a next period that runs took over is 422 SUBSCRIPTION_NOT_GRANTABLE, and buys nothing on it', async () => {
    const running = await h.subscription(1, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    const next = await nextPeriod(h, running, 'ACTIVE', h.today());
    await carry(h, running, next, h.today());

    const refused = await h
      .grant({ requestId: h.gate.grantable(person(), planId), subscriptionId: running, purchase: {} })
      .expect(422);

    expect(h.codeOf(refused)).toBe('PROVISIONING.SUBSCRIPTION_NOT_GRANTABLE');
    const { rows } = await h.ctx.sql.query<{ q: number }>(
      `SELECT purchased_quantity AS q FROM subscriptions WHERE id = $1`,
      [running],
    );
    expect(rows[0].q).toBe(1);
  });

  it('B2B-02 a grant that names a next period not started yet is 422 SUBSCRIPTION_NOT_GRANTABLE: the seat is taken on the period that runs, and nothing is bought on either', async () => {
    const running = await h.subscription(2, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextPeriod(h, running, 'ACTIVE', startsOn);
    await carry(h, running, next, startsOn);

    const refused = await h
      .grant({ requestId: h.gate.grantable(person(), planId), subscriptionId: next, purchase: {} })
      .expect(422);

    expect(h.codeOf(refused)).toBe('PROVISIONING.SUBSCRIPTION_NOT_GRANTABLE');
    const { rows } = await h.ctx.sql.query<{ id: string; q: number }>(
      `SELECT id, purchased_quantity AS q FROM subscriptions WHERE id = ANY($1::uuid[]) ORDER BY id`,
      [[running, next]],
    );
    expect(rows.map((row) => row.q)).toEqual([2, 2]);
  });

  it('G9-01 (F-012) a next period still a draft leaves the period that runs grantable and pricing the plan', async () => {
    const running = await h.subscription(2, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    await nextPeriod(h, running, 'DRAFT', h.inDays(30));

    const created = await h.grant({ requestId: h.gate.grantable(person(), planId) }).expect(201);

    const assignmentId = h.dataOf<{ task: { assignmentId: string } }>(created).task.assignmentId;
    const { rows } = await h.ctx.sql.query<{ subscription_id: string }>(
      `SELECT subscription_id FROM license_assignments WHERE id = $1`,
      [assignmentId],
    );
    expect(rows[0].subscription_id).toBe(running);
  });

  /** How many rights a subscription holds on a day, as the database counts them for the seats bought (`license_assignments_seat_capacity`). */
  const heldOn = async (subscriptionId: string, day: string): Promise<number> =>
    (
      await h.ctx.sql.query<{ held: number }>(
        `SELECT count(*)::int AS held FROM license_assignments
          WHERE subscription_id = $1 AND failed_at IS NULL AND cancelled_at IS NULL
            AND valid_from <= $2::date AND (valid_until IS NULL OR valid_until > $2::date)`,
        [subscriptionId, day],
      )
    ).rows[0].held;
  const successorsOf = async (assignmentId: string) =>
    (
      await h.ctx.sql.query<{ subscription_id: string; source: string; valid_from: string }>(
        `SELECT subscription_id, source::text AS source, to_char(valid_from, 'YYYY-MM-DD') AS valid_from
           FROM license_assignments WHERE predecessor_id = $1`,
        [assignmentId],
      )
    ).rows;
  const endOf = async (assignmentId: string): Promise<string | null> =>
    (
      await h.ctx.sql.query<{ valid_until: string | null }>(
        `SELECT to_char(valid_until, 'YYYY-MM-DD') AS valid_until FROM license_assignments WHERE id = $1`,
        [assignmentId],
      )
    ).rows[0].valid_until;
  const sizeNext = (next: string, seats: number) =>
    h.ctx.sql.query(`UPDATE subscriptions SET purchased_quantity = $2 WHERE id = $1`, [next, seats]);
  const taskOf = (created: Parameters<typeof h.dataOf>[0]) =>
    h.dataOf<{ task: { id: string; assignmentId: string } }>(created).task;

  it('FX2-R1 a seat granted after the next period was recorded ahead goes on into it: ten seats and four people, five seats next, the fifth person holds the fifth from its first day', async () => {
    const running = await h.subscription(10, 'K2');
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextPeriod(h, running, 'ACTIVE', startsOn);
    await carry(h, running, next, startsOn);
    await sizeNext(next, 5);

    const { assignmentId } = taskOf(await h.grant({ requestId: h.gate.grantable(person(), planId) }).expect(201));

    expect(await successorsOf(assignmentId)).toEqual([
      { subscription_id: next, source: 'RENEWAL_CARRY', valid_from: startsOn },
    ]);
    expect(await endOf(assignmentId)).toBe(startsOn);
    expect(await heldOn(running, h.today())).toBe(5);
    expect(await heldOn(next, startsOn)).toBe(5);
  });

  it('FX2-R1 a grant that buys a seat on the period that runs finds the seat of the next period too: one seat, two seats next, both held from its first day', async () => {
    const running = await h.subscription(1, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextWithLines(running, startsOn, 2);
    await carry(h, running, next, startsOn);

    const { assignmentId } = taskOf(
      await h.grant({ requestId: await h.realGrantable(person(), planId), purchase: {} }).expect(201),
    );

    expect((await successorsOf(assignmentId)).map((row) => row.subscription_id)).toEqual([next]);
    expect(await heldOn(running, h.today())).toBe(2);
    expect(await heldOn(next, startsOn)).toBe(2);
  });

  it('FX2-R1 a seat that ends before the next period begins is not carried into it', async () => {
    const running = await h.subscription(10, 'K2');
    const planId = await h.planOf(running);
    await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextPeriod(h, running, 'ACTIVE', startsOn);
    await carry(h, running, next, startsOn);
    await sizeNext(next, 1);
    const employeeId = person();
    const requestId = h.gate.answer({
      status: 'GRANTABLE',
      seat: 'PERSONAL',
      employeeId,
      planId,
      departmentId: h.gate.defaultDepartmentId,
      expectedEndDate: h.inDays(10),
      termMonths: 1,
      termBound: true,
    });

    const { assignmentId } = taskOf(await h.grant({ requestId }).expect(201));

    expect(await successorsOf(assignmentId)).toEqual([]);
    expect(await endOf(assignmentId)).toBeNull();
    expect(await heldOn(next, startsOn)).toBe(1);
  });

  it('FX2-R1 a next period that buys fewer seats than the grant needs buys the seat itself, 201, since no department owns it (QĐ-113g) and it is always the pool', async () => {
    const running = await h.subscription(10, 'K2');
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextWithLines(running, startsOn, 4);
    await carry(h, running, next, startsOn);

    await h.grant({ requestId: await h.realGrantable(person(), planId) }).expect(201);

    expect(await heldOn(running, h.today())).toBe(5);
    expect(await heldOn(next, startsOn)).toBe(5);
    // The seat the grant needs on the next period is bought there, one seat (QĐ-113g: every subscription is the shared pool).
    expect(await ledgerOf(next)).toBe(5);
  });

  const purchasedOf = async (subscriptionId: string): Promise<number> =>
    (
      await h.ctx.sql.query<{ q: number }>(`SELECT purchased_quantity AS q FROM subscriptions WHERE id = $1`, [
        subscriptionId,
      ])
    ).rows[0].q;
  /** The notices of a rise of the seats bought of a subscription (`QĐ-110v`). */
  const risesOf = async (subscriptionId: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id, params FROM in_app_notifications
          WHERE code = 'SUBSCRIPTION_SEATS_BOUGHT' AND subject_id = $1 ORDER BY created_at, id`,
        [subscriptionId],
      )
    ).rows;

  it('S20-T4c (R2-8) a request granted after the IT Admin recorded the adjustment: the next period of the pool is full, the old one has a free seat, the grant succeeds and buys one more seat for the next period', async () => {
    const running = await h.subscription(10, 'K2');
    await takeOwnerOff(h, running);
    await h.ctx.sql.query(`UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1`, [
      running,
      answering.employeeId,
    ]);
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    // The adjustment bought exactly the 4 seats needed, so the next period is full while the period that runs has 6 free.
    const next = await nextWithLines(running, startsOn, 4);
    await carry(h, running, next, startsOn);
    const requestId = await h.realGrantable(person(), planId);

    const created = await h.grant({ requestId }).expect(201);

    const { assignmentId } = taskOf(created);
    expect(await successorsOf(assignmentId)).toEqual([
      { subscription_id: next, source: 'RENEWAL_CARRY', valid_from: startsOn },
    ]);
    expect(await ledgerOf(next)).toBe(5);
    expect(await ledgerOf(running)).toBe(10);
    expect(await heldOn(running, h.today())).toBe(5);
    expect(await heldOn(next, startsOn)).toBe(5);
    // The IT Admin who answers for the pool is told of the seat bought for the next period (QĐ-110v, QĐ-115h).
    const notices = await risesOf(next);
    expect(notices).toHaveLength(1);
    expect(notices[0].recipient_employee_id).toBe(answering.employeeId);
    expect(notices[0].params).toMatchObject({
      subscriptionId: next,
      quantity: 1,
      recordedByEmployeeId: h.it1.employeeId,
    });
    expect(await risesOf(running)).toEqual([]);
  });

  /** The pool of ten seats, four held, a next period of the pool recorded ahead and full (the adjustment bought the four needed). */
  const fullNextPool = async (period?: { renewalOn: string; startsOn: string }) => {
    const running = await h.subscription(10, 'K2');
    await takeOwnerOff(h, running);
    // A plan by the year renewing itself on `renewalOn`: the day its adjustment counts the seats against (`adjustment.end`).
    if (period) {
      await h.ctx.sql.query(
        `UPDATE subscriptions SET billing_cycle = 'ANNUAL', commitment_term_months = 12, auto_renew = true, renewal_date = $2::date WHERE id = $1`,
        [running, period.renewalOn],
      );
    }
    await h.ctx.sql.query(`UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = $1`, [
      running,
      answering.employeeId,
    ]);
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = period?.startsOn ?? h.inDays(30);
    const next = await nextWithLines(running, startsOn, 4, period ? 'ANNUAL' : 'MONTHLY');
    await carry(h, running, next, startsOn);

    return { next, planId, startsOn };
  };
  const grantEndingOn = async (planId: string, expectedEndDate: string) =>
    h
      .grant({
        requestId: h.gate.answer(
          {
            status: 'GRANTABLE',
            seat: 'PERSONAL',
            employeeId: person(),
            planId,
            departmentId: h.gate.defaultDepartmentId,
            expectedEndDate,
            termMonths: 3,
            termBound: true,
          },
          await h.realRequestId(),
        ),
      })
      .expect(201);

  it('S20-T4c (A1C-06) a seat granted to end on the renewal day is not carried into the next period of the pool, and buys no seat for it', async () => {
    const { next, planId, startsOn } = await fullNextPool();

    const { assignmentId } = taskOf(await grantEndingOn(planId, startsOn));

    expect(await successorsOf(assignmentId)).toEqual([]);
    expect(await ledgerOf(next)).toBe(4);
    expect(await risesOf(next)).toEqual([]);
    expect(await heldOn(next, startsOn)).toBe(4);
  });

  it('S20-T4c (A1C-06) a seat granted to end after the renewal day still buys the seat of the next period of the pool', async () => {
    const { next, planId, startsOn } = await fullNextPool();

    const { assignmentId } = taskOf(await grantEndingOn(planId, h.inDays(40)));

    expect((await successorsOf(assignmentId)).map((row) => row.subscription_id)).toEqual([next]);
    expect(await ledgerOf(next)).toBe(5);
    expect(await risesOf(next)).toHaveLength(1);
    expect(await heldOn(next, startsOn)).toBe(5);
  });

  it('V-6 a seat granted to end on the day after the renewal day of a plan by the year, the next period beginning that day, is carried and buys its seat: its last day is judged against the renewal day', async () => {
    const renewalOn = h.inDays(30);
    const { next, planId, startsOn } = await fullNextPool({ renewalOn, startsOn: h.inDays(31) });

    const { assignmentId } = taskOf(await grantEndingOn(planId, startsOn));

    expect((await successorsOf(assignmentId)).map((row) => row.subscription_id)).toEqual([next]);
    expect(await ledgerOf(next)).toBe(5);
    expect(await risesOf(next)).toHaveLength(1);
    expect(await heldOn(next, startsOn)).toBe(5);
  });

  it('V-6 a seat granted to end on the renewal day itself, the next period beginning that day, is still not carried and buys nothing (A1C-06)', async () => {
    const renewalOn = h.inDays(30);
    const { next, planId, startsOn } = await fullNextPool({ renewalOn, startsOn: renewalOn });

    const { assignmentId } = taskOf(await grantEndingOn(planId, renewalOn));

    expect(await successorsOf(assignmentId)).toEqual([]);
    expect(await ledgerOf(next)).toBe(4);
    expect(await risesOf(next)).toEqual([]);
    expect(await heldOn(next, startsOn)).toBe(4);
  });

  it('S20-T4c a next period of the pool with room buys nothing: the seat carried takes the free one', async () => {
    const running = await h.subscription(10, 'K2');
    await takeOwnerOff(h, running);
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextPeriod(h, running, 'ACTIVE', startsOn);
    await carry(h, running, next, startsOn);
    await sizeNext(next, 6);

    await h.grant({ requestId: h.gate.grantable(person(), planId) }).expect(201);

    expect(await purchasedOf(next)).toBe(6);
    expect(await heldOn(next, startsOn)).toBe(5);
    expect(await risesOf(next)).toEqual([]);
  });

  it('FX2-R1 a grant closed as failed gives back the seat of both periods: the right on the next period goes with it', async () => {
    const running = await h.subscription(10, 'K2');
    const planId = await h.planOf(running);
    for (let index = 0; index < 4; index += 1) await h.seat({ subscriptionId: running }, code());
    const startsOn = h.inDays(30);
    const next = await nextPeriod(h, running, 'ACTIVE', startsOn);
    await carry(h, running, next, startsOn);
    await sizeNext(next, 5);
    const { id, assignmentId } = taskOf(await h.grant({ requestId: h.gate.grantable(person(), planId) }).expect(201));
    expect(await heldOn(next, startsOn)).toBe(5);

    await h.fail(id, { reason: 'The portal refused the account' }).expect(200);
    await h.closeFailed(id, { reason: 'The portal cannot hold the account' }).expect(200);

    expect(await heldOn(running, h.today())).toBe(4);
    expect(await heldOn(next, startsOn)).toBe(4);
    const { rows } = await h.ctx.sql.query<{ voided: boolean }>(
      `SELECT (failed_at IS NOT NULL OR cancelled_at IS NOT NULL) AS voided FROM license_assignments WHERE predecessor_id = $1`,
      [assignmentId],
    );
    expect(rows).toEqual([{ voided: true }]);
  });
});
