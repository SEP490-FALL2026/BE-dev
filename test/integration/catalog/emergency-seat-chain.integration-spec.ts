import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { EmergencySeatRepo } from '../../../src/modules/catalog/workspace/emergency-seat/emergency-seat.repo';
import { principalOf } from '../../support/builders/account.builder';
import { emergencySeatFixture, JAN_01 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

const TODAY = '2027-12-10';
const NEXT = '2028-01-01';
const PRIOR_END = '2027-12-31';

describe('emergency seat writer across recorded periods', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare() {
    pretendBusinessToday(h.ctx.app, TODAY);
    const fixture = await emergencySeatFixture(h.ctx.sql);
    await h.ctx.sql.query(
      `UPDATE workspaces SET responsible_it_admin_employee_id = $2, emergency_holder_employee_id = $2 WHERE id = $1`,
      [fixture.workspaceId, h.it1.employeeId],
    );
    return fixture;
  }

  async function select(workspaceId: string, lineId: string | undefined, status: number, occupiesSeat = true) {
    const current = h.dataOf<{ updatedAt: string }>(
      await request(h.server()).get(`/api/v1/workspaces/${workspaceId}`).set(h.as(h.it1)).expect(200),
    );
    return request(h.server())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: current.updatedAt,
        emergencyAccount: {
          identity: 'breakglass@co',
          occupiesSeat,
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: TODAY,
          subscriptionLineId: lineId,
        },
      })
      .expect(status);
  }

  async function nextLine(
    fixture: Awaited<ReturnType<typeof prepare>>,
    options: {
      seats?: number;
      nextStart?: string;
      nextOpen?: string;
      nextWorkspaceId?: string;
      oldClose?: string;
    } = {},
  ) {
    const { world, planId, lineId, subscriptionId } = fixture;
    await h.ctx.sql.query(`UPDATE subscription_lines SET closed_on = $2, closed_reason = 'RENEWED' WHERE id = $1`, [
      lineId,
      options.oldClose ?? PRIOR_END,
    ]);
    const nextWorkspaceId = options.nextWorkspaceId ?? fixture.workspaceId;
    const startDate = options.nextStart ?? NEXT;
    const next = await world.period(planId, nextWorkspaceId, {
      quantity: options.seats ?? 3,
      startDate,
      endDate: '2028-12-31',
      renewedFromId: subscriptionId,
    });
    const opens = options.nextOpen ?? startDate;
    const line = await world.line(next, nextWorkspaceId, planId, { ledgerOpenedOn: opens, renewedFromLineId: lineId });
    await world.adjust(line, opens, options.seats ?? 3);
    for (const id of [world.khoa, world.nam]) await world.seat(next, planId, id, opens);
    return line;
  }

  async function intervals(workspaceId: string) {
    const { rows } = await h.ctx.sql.query<{ line: string; from: string; until: string | null; reason: string | null }>(
      `SELECT subscription_line_id AS line, valid_from::text AS "from", valid_until::text AS "until", end_reason AS reason
         FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from, id`,
      [workspaceId],
    );
    return rows;
  }

  it('VD-34(a) reserves the current and recorded next line', async () => {
    const fixture = await prepare();
    const next = await nextLine(fixture);
    await select(fixture.workspaceId, fixture.lineId, 200);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: next, from: NEXT, until: null, reason: null },
    ]);
  });

  it('VD-34(b) refuses both intervals if the next line is full', async () => {
    const fixture = await prepare();
    await nextLine(fixture, { seats: 2 });
    const insert = jest.spyOn(h.ctx.app.get(EmergencySeatRepo), 'insert');
    expect(h.codeOf(await select(fixture.workspaceId, fixture.lineId, 409))).toBe('WORKSPACE.EMERGENCY_LINE_FULL');
    expect(insert.mock.calls.length).toBe(0);
    expect(await intervals(fixture.workspaceId)).toEqual([]);
  });

  it('VD-34(c) ends the reservation at a successor without a matching plan', async () => {
    const { world, vendorId, workspaceId, subscriptionId, lineId, planId } = await prepare();
    await h.ctx.sql.query('UPDATE license_assignments SET valid_until = $2 WHERE subscription_id = $1', [
      subscriptionId,
      PRIOR_END,
    ]);
    await h.ctx.sql.query("UPDATE subscription_lines SET closed_on = $2, closed_reason = 'RENEWED' WHERE id = $1", [
      lineId,
      PRIOR_END,
    ]);
    const otherPlan = await world.plan(vendorId, 'Other successor plan');
    const next = await world.period(planId, workspaceId, {
      quantity: 3,
      startDate: NEXT,
      endDate: '2028-12-31',
      renewedFromId: subscriptionId,
    });
    const otherLine = await world.line(next, workspaceId, otherPlan, { ledgerOpenedOn: NEXT });
    await world.adjust(otherLine, NEXT, 3);

    const response = await select(workspaceId, lineId, 200);
    expect(h.dataOf(response)).toMatchObject({
      emergencyAccount: { subscriptionLine: { occupiedThrough: PRIOR_END } },
    });
    expect(await intervals(workspaceId)).toEqual([{ line: lineId, from: TODAY, until: NEXT, reason: 'NO_NEXT_LINE' }]);
  });

  it('VD-34(e) reserves three contiguous segments through two recorded successors', async () => {
    const fixture = await prepare();
    const secondLine = await nextLine(fixture);
    const {
      rows: [second],
    } = await h.ctx.sql.query<{ subscription_id: string }>(
      'SELECT subscription_id FROM subscription_lines WHERE id = $1',
      [secondLine],
    );
    const thirdStart = '2028-02-01';
    const thirdLine = await nextLine(
      { ...fixture, lineId: secondLine, subscriptionId: second.subscription_id },
      { oldClose: '2028-01-31', nextStart: thirdStart },
    );

    await select(fixture.workspaceId, fixture.lineId, 200);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: secondLine, from: NEXT, until: thirdStart, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: thirdLine, from: thirdStart, until: null, reason: null },
    ]);
  });

  it('VD-34c retries when a successor appears between reading and locking the chain', async () => {
    const fixture = await prepare();
    const repo = h.ctx.app.get(EmergencySeatRepo);
    const readChain = repo.chain.bind(repo);
    let successor: string | undefined;
    const read = jest.spyOn(repo, 'chain').mockImplementationOnce(async (...args) => {
      const chain = await readChain(...args);
      successor = await nextLine(fixture);
      return chain;
    });

    await select(fixture.workspaceId, fixture.lineId, 200);

    expect(read).toHaveBeenCalledTimes(4);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: successor, from: NEXT, until: null, reason: null },
    ]);
  });

  it('VD-34(d) closes the reservation at the last serving day without a successor', async () => {
    const fixture = await prepare();
    await h.ctx.sql.query(`UPDATE subscription_lines SET closed_on = $2, closed_reason = 'REMOVED' WHERE id = $1`, [
      fixture.lineId,
      PRIOR_END,
    ]);
    await select(fixture.workspaceId, fixture.lineId, 200);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'LINE_CLOSED' },
    ]);
  });

  it('VD-6b preserves the original end reason and timestamp when switching off', async () => {
    const fixture = await prepare();
    const next = await nextLine(fixture);
    pretendBusinessToday(h.ctx.app, JAN_01);
    await select(fixture.workspaceId, fixture.lineId, 200);
    const endedAt = () =>
      h.ctx.sql.query('SELECT ended_at::text FROM workspace_emergency_seats WHERE subscription_line_id = $1', [
        fixture.lineId,
      ]);
    const before = await endedAt();
    pretendBusinessToday(h.ctx.app, TODAY);
    await select(fixture.workspaceId, undefined, 200, false);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_01, until: TODAY, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: next, from: NEXT, until: NEXT, reason: 'TURNED_OFF' },
    ]);
    expect((await endedAt()).rows).toEqual(before.rows);
  });

  it('VD-34(k) uses the renewal boundary across a gap between periods', async () => {
    const fixture = await prepare();
    await h.ctx.sql.query('UPDATE subscriptions SET end_date = $2 WHERE id = $1', [
      fixture.subscriptionId,
      '2027-12-20',
    ]);
    const next = await nextLine(fixture);
    await select(fixture.workspaceId, fixture.lineId, 200);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: next, from: NEXT, until: null, reason: null },
    ]);
  });

  it('VD-34(k) choosing first gives the same continuous segments when a later renewal fills the boundary', async () => {
    const fixture = await prepare();
    const { subscriptionId, workspaceId, lineId, planId } = fixture;
    await h.ctx.sql.query('UPDATE subscriptions SET end_date = $2 WHERE id = $1', [subscriptionId, '2027-12-20']);
    await select(workspaceId, lineId, 200);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const next = await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      await catalog.lockPeriod(tx, subscriptionId);
      return catalog.recordNextPeriod(tx, actor, {
        previousSubscriptionId: subscriptionId,
        billingCycle: 'MONTHLY',
        startDate: NEXT,
        endDate: '2028-12-31',
        autoRenew: false,
        allowsMidTermReduction: false,
        lines: [{ previousLineId: lineId, quantity: 3, monthlyUnitPrice: { amount: '310000', currency: 'VND' } }],
        carrySeats: [
          { planId, from: NEXT, untilExclusive: null },
          { planId, from: NEXT, untilExclusive: null },
        ],
      });
    });
    const [nextLineRecord] = await catalog.linesOfSubscription(next.subscriptionId);
    expect(await intervals(workspaceId)).toEqual([
      { line: lineId, from: TODAY, until: NEXT, reason: 'MOVED_TO_NEXT_PERIOD' },
      { line: nextLineRecord.id, from: NEXT, until: null, reason: null },
    ]);
  });

  it('VD-34(h) keeps a gap when the line closes before the successor starts', async () => {
    const fixture = await prepare();
    await nextLine(fixture, { oldClose: '2027-12-20' });
    await select(fixture.workspaceId, fixture.lineId, 200);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: '2027-12-21', reason: 'LINE_CLOSED' },
    ]);
  });

  it('VD-34(g) stops the reservation when the next period belongs to another workspace', async () => {
    const fixture = await prepare();
    const workspace = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, updated_at)
       VALUES ($1, $2, $3, 'Moved', 'moved', now())`,
      [workspace, fixture.world.organizationId, fixture.vendorId],
    );
    await nextLine(fixture, { nextWorkspaceId: workspace });

    await select(fixture.workspaceId, fixture.lineId, 200);

    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'NO_NEXT_LINE' },
    ]);
  });

  it.each([TODAY, '2027-12-09'])('VD-34(l) refuses the old line once the successor starts on %s', async (start) => {
    const fixture = await prepare();
    await nextLine(fixture, { nextStart: start, oldClose: TODAY });

    expect(h.codeOf(await select(fixture.workspaceId, fixture.lineId, 422))).toBe(
      'WORKSPACE.EMERGENCY_LINE_NOT_SERVING',
    );
    expect(await intervals(fixture.workspaceId)).toEqual([]);
  });

  it('VD-34(i) does not carry to a next line that has not opened at the next period start', async () => {
    const fixture = await prepare();
    await nextLine(fixture, { nextOpen: '2028-01-02' });
    await select(fixture.workspaceId, fixture.lineId, 200);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: TODAY, until: NEXT, reason: 'NO_NEXT_LINE' },
    ]);
  });

  it('VD-34b ends both segments when another serving line is selected', async () => {
    const fixture = await prepare();
    const oldNext = await nextLine(fixture);
    const otherPlan = await fixture.world.plan(fixture.vendorId, 'Other plan');
    const otherLine = await fixture.world.line(fixture.subscriptionId, fixture.workspaceId, otherPlan, {
      ledgerOpenedOn: JAN_01,
      closedOn: PRIOR_END,
      closedReason: 'RENEWED',
    });
    await fixture.world.adjust(otherLine, JAN_01, 2);
    const {
      rows: [record],
    } = await h.ctx.sql.query<{ subscription_id: string }>(
      'SELECT subscription_id FROM subscription_lines WHERE id = $1',
      [oldNext],
    );
    const otherNext = await fixture.world.line(record.subscription_id, fixture.workspaceId, otherPlan, {
      ledgerOpenedOn: NEXT,
      renewedFromLineId: otherLine,
    });
    await fixture.world.adjust(otherNext, NEXT, 2);
    await select(fixture.workspaceId, fixture.lineId, 200);
    await select(fixture.workspaceId, otherLine, 200);
    expect(await intervals(fixture.workspaceId)).toEqual(
      expect.arrayContaining([
        { line: fixture.lineId, from: TODAY, until: TODAY, reason: 'MOVED_TO_NEXT_PERIOD' },
        { line: oldNext, from: NEXT, until: NEXT, reason: 'LINE_CHANGED' },
        { line: otherLine, from: TODAY, until: NEXT, reason: 'MOVED_TO_NEXT_PERIOD' },
        { line: otherNext, from: NEXT, until: null, reason: null },
      ]),
    );
  });
});
