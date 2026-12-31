import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { RunningUncommittedFactsService } from '../../../src/modules/budgets/running-uncommitted/running-uncommitted-facts.service';
import { SeatMonthService } from '../../../src/modules/budgets/seat-month/seat-month.service';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { LicensingSeatMonthApi } from '../../../src/modules/licensing/public/licensing-seat-month.api';
import { StockSummaryQueryService } from '../../../src/modules/licensing/stock-summary/stock-summary-query.service';
import { SubscriptionRenewalKpiService } from '../../../src/modules/licensing/subscription-renewal/kpi/subscription-renewal-kpi.service';
import { SubscriptionLineTargetRepo } from '../../../src/modules/licensing/subscription-renewal/lines/subscription-line-target.repo';
import { YearStartCommitmentsService } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.service';
import { principalOf } from '../../support/builders/account.builder';
import { enterEmployee } from '../../support/builders/organization.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { ReturnHarness } from '../../support/return-harness';
import type { Unit } from '../../support/spend-harness';

const h = new ReturnHarness(24);
const COST = '600000';
const REASON = 'Continue running the project';
type Pool = { subscriptionId: string; planId: string };
type Right = { requestId: string; assignmentId: string };

let day = '2026-09-01';
let annual: YearStartCommitmentsService;
let pool: Pool;
let isolatedPool: Pool;
let clock: ReturnType<typeof pretendBusinessToday>;

function on(date: string): void {
  day = date;
  clock.mockResolvedValue(date);
}

async function newPool(previousTarget?: number, monthlyPrice = COST): Promise<Pool> {
  const firstPeriod = await h.subscription(20, 'K2', {
    startDate: previousTarget === undefined ? '2026-09-01' : '2026-08-01',
    ...(previousTarget === undefined ? {} : { endDate: '2026-08-31' }),
    monthlyPrice,
  });
  const subscriptionId = previousTarget === undefined ? firstPeriod : await continuePool(firstPeriod, previousTarget);
  const planId = await h.planOf(subscriptionId);
  await h
    .declareTaxProfile((await h.vendorOf(planId)).id, [{ taxType: 'GTGT', ratePercent: '10', deductible: true }])
    .expect(200);
  return { subscriptionId, planId };
}

async function continuePool(previousSubscriptionId: string, target: number): Promise<string> {
  const actor = await principalOf(h.ctx, h.it1.accessToken);
  const periods = h.ctx.app.get(SubscriptionPeriodApi, { strict: false });
  const targets = h.ctx.app.get(SubscriptionLineTargetRepo, { strict: false });
  const [previous] = await periods.linesOfSubscription(previousSubscriptionId);
  const startDate = '2026-09-01';
  const next = await h.ctx.app.get(TransactionRunner, { strict: false }).run(async (tx) => {
    await targets.lockOnce(tx, {
      subscriptionLineId: previous.id,
      renewalOn: startDate,
      seatsNeeded: target,
      target,
      lockedBy: 'IT_ADMIN',
      lockedAt: new Date('2026-08-30T10:00:00Z'),
    });
    return periods.recordNextPeriod(tx, actor, {
      carrySeats: [],
      previousSubscriptionId,
      lines: [{ previousLineId: previous.id, quantity: 20 }],
      billingCycle: 'MONTHLY',
      startDate,
      autoRenew: false,
      allowsMidTermReduction: false,
    });
  });
  return next.subscriptionId;
}

async function unitOf(code: string): Promise<Unit> {
  const unit = await h.departmentWithHead(code);
  await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
  await h.budgetFor(unit, { total: 100_000_000, year: 2026 });
  return unit;
}

async function sendForSpend(unit: Unit, id: string): Promise<void> {
  await h.decide(id, { decision: 'APPROVE' }, unit.head.account).expect(200);
  await h.sendOn([id], unit.head.account).expect(201);
}

async function approveRequest(unit: Unit, id: string): Promise<void> {
  await sendForSpend(unit, id);
  await h.decideSpend(id, { decision: 'APPROVE' }, h.boss.account).expect(200);
}

async function completeTask(
  id: string,
  route: 'seat-completion' | 'extension-completion' = 'seat-completion',
): Promise<void> {
  await h.claim(id).expect(200);
  await h.complete(id, { evidence: 'Confirmed with the vendor' }, h.it1, route).expect(200);
}

async function grant(
  unit: Unit,
  target: Pool,
  termMonths: number,
  approvedOn: string,
  grantedOn = approvedOn,
): Promise<Right> {
  on(approvedOn);
  const { id } = await h.sent(unit.member, target.planId, { termMonths });
  await approveRequest(unit, id);
  on(grantedOn);
  const response = await h.grant({ requestId: id, subscriptionId: target.subscriptionId }).expect(201);
  const task = h.dataOf<{ task: { id: string } }>(response).task;
  await completeTask(task.id);
  const result = await h.ctx.sql.query<{ assignment_id: string }>(
    'SELECT assignment_id FROM provisioning_tasks WHERE id = $1',
    [task.id],
  );
  return { requestId: id, assignmentId: result.rows[0].assignment_id };
}

async function submitRenewal(unit: Unit, assignmentId: string, extensionMonths = 3) {
  const { request } = await h.renewed(unit.member.account, { assignmentId, extensionMonths, businessReason: REASON });
  return request;
}

async function renew(unit: Unit, assignmentId: string, extensionMonths = 3) {
  const request = await submitRenewal(unit, assignmentId, extensionMonths);
  await approveRequest(unit, request.id);
  const result = await h.ctx.sql.query<{ id: string }>(
    "SELECT id FROM provisioning_tasks WHERE request_id = $1 AND kind = 'EXTEND'",
    [request.id],
  );
  await completeTask(result.rows[0].id, 'extension-completion');
  return request;
}

async function slicesOf(requestId: string, year: number) {
  const result = await h.ctx.sql.query<{ month: string; share: string; applied: string }>(
    `SELECT to_char(m.month, 'YYYY-MM-DD') AS month, m.share_minor::text AS share, m.applied_minor::text AS applied
       FROM budget_commitment_months m JOIN budget_commitments c ON c.id = m.commitment_id
      WHERE c.request_id = $1 AND c.year = $2 ORDER BY m.month`,
    [requestId, year],
  );
  return result.rows;
}

async function commitmentsOf(requestId: string, year: number): Promise<string[]> {
  const result = await h.ctx.sql.query<{ amount: string }>(
    'SELECT amount_minor::text AS amount FROM budget_commitments WHERE request_id = $1 AND year = $2',
    [requestId, year],
  );
  return result.rows.map(({ amount }) => amount);
}

async function charge(month: string, subscriptionId: string) {
  await h.ctx.app.get(SeatMonthService, { strict: false }).chargeMonth(month);
  const result = await h.ctx.sql.query<{ request_id: string; amount: string; applied: string }>(
    `SELECT b.request_id, s.amount_minor::text AS amount, s.applied_minor::text AS applied
       FROM seat_month_charges s LEFT JOIN budget_commitments b ON b.id = s.commitment_id
      WHERE s.month = $1::date AND s.subscription_id = $2 ORDER BY s.days, s.assignment_id`,
    [month, subscriptionId],
  );
  return result.rows;
}

describe('K2 renewal boundary through the request, provisioning and seat-month flows', () => {
  let sameMonth: Unit;
  let late: Unit;
  let crossing: Unit;
  let crossingWhileOpen: Unit;
  let missingKept: Unit;
  let yearEnd: Unit;
  let short: Unit;
  let baseline: Unit;
  let s1: Right;
  let s5: Right;
  let s2: Right;
  let s2WhileOpen: Right;
  let s9: Right;
  let december: Right;
  let shortRight: Right;
  let renewedAcrossYear: string;
  let openRenewal: string;
  let approvalPreview: unknown;
  let renewedMissingKept: string;
  let renewedDecember: string;
  let decemberRunningCost: { before: bigint; after: bigint };
  let decemberSuccessorInForce: boolean;
  let freeRenewal: string;

  beforeAll(async () => {
    h.year = 2026;
    h.next = 2027;
    await h.start();
    clock = pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockImplementation(() => day);
    await h.withApprover();
    await h.setParameter('RENEWAL_WINDOW_DAYS', 90).expect(200);
    annual = h.ctx.app.get(YearStartCommitmentsService, { strict: false });
    await annual.run();
    pool = await newPool();
    isolatedPool = await newPool(0);
    sameMonth = await unitOf('F1-S1');
    late = await unitOf('F1-S5');
    crossing = await unitOf('F1-S2');
    crossingWhileOpen = await unitOf('F1-S2-OPEN');
    await h.budgetFor(crossingWhileOpen, { total: 100_000_000, year: 2027 });
    missingKept = await unitOf('F1-S9');
    yearEnd = await unitOf('F1-DEC');
    baseline = await unitOf('F1-S6');
    short = await unitOf('F1-ZERO');
    const { id } = await enterEmployee(h.ctx, h.admin, {
      employeeCode: 'F1-INTERN',
      fullName: 'F1 Intern',
      workEmail: 'f1-intern@acme.vn',
      employmentType: 'INTERN',
      hireDate: '2026-09-01',
      contractEndDate: '2027-01-25',
      departmentCode: short.department.code,
    });
    short.member = { employeeId: id, account: await h.account('F1-INTERN', id) };
    s9 = await grant(missingKept, pool, 3, '2026-09-28', '2026-10-02');
    s2 = await grant(crossing, pool, 3, '2026-10-16');
    s2WhileOpen = await grant(crossingWhileOpen, pool, 3, '2026-10-16');
    shortRight = await grant(short, pool, 3, '2026-10-16');
    december = await grant(yearEnd, pool, 2, '2026-10-31');
    s5 = await grant(late, pool, 3, '2026-11-28', '2026-12-02');
    s1 = await grant(sameMonth, isolatedPool, 3, '2026-12-16');
    on('2026-12-20');
    renewedAcrossYear = (await renew(crossing, s2.assignmentId)).id;
    openRenewal = (await submitRenewal(crossingWhileOpen, s2WhileOpen.assignmentId)).id;
    await sendForSpend(crossingWhileOpen, openRenewal);
    const approval = await h.approvalOf(openRenewal, h.boss.account).expect(200);
    approvalPreview = h.dataOf<{ spendApproval: { nextYearBudget: unknown } }>(approval).spendApproval.nextYearBudget;
    await h.decideSpend(openRenewal, { decision: 'APPROVE' }, h.boss.account).expect(200);
    renewedMissingKept = (await renew(missingKept, s9.assignmentId)).id;
    const runningCost = h.ctx.app.get(RunningUncommittedFactsService, { strict: false });
    const lastDay = '2026-12-31';
    const decemberCost = async () => (await runningCost.ofYear(2026, lastDay)).get(yearEnd.department.unitId) ?? 0n;
    const before = await decemberCost();
    renewedDecember = (await renew(yearEnd, december.assignmentId)).id;
    decemberRunningCost = { before, after: await decemberCost() };
    const { successor_assignment_id: decemberSuccessor } = await h.renewalOf(renewedDecember);
    const decemberSeats = await h.ctx.app.get(LicensingSeatMonthApi, { strict: false }).getSeatsInForceOn(lastDay);
    decemberSuccessorInForce = decemberSeats.some(({ assignmentId }) => assignmentId === decemberSuccessor);
    freeRenewal = (await renew(short, shortRight.assignmentId)).id;
    on('2027-01-01');
    await expect(annual.run()).resolves.toMatchObject({ status: 'COMPLETED', year: 2027 });
    for (const unit of [sameMonth, late, baseline]) await h.budgetFor(unit, { total: 100_000_000, year: 2027 });
  }, 240000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
  });

  it.each([
    ['2026-11-01', '2026-12-10', 2, '2027-02-01'],
    ['2026-11-10', '2026-11-10', 3, '2027-03-01'],
  ] as const)(
    'VD-F14k prices the continuation using the actual held boundary month (%s)',
    async (approvedOn, grantedOn, months, firstMonth) => {
      on('2026-11-01');
      const unit = await unitOf(`P-F14K-${months}`);
      const target = await newPool(undefined, '300000');
      const right = await grant(unit, target, months, approvedOn, grantedOn);
      await h.ctx.sql.query('DELETE FROM year_start_commitment_runs WHERE year = 2027');
      on('2027-01-01');
      await annual.run(new Date('2027-01-01T04:00:00Z'));
      const oldMonths = (await slicesOf(right.requestId, 2027)).map(({ month }) => month);
      expect(oldMonths).toEqual(months === 2 ? ['2027-01-01'] : ['2027-01-01', '2027-02-01']);

      on('2027-02-05');
      const renewal = await submitRenewal(unit, right.assignmentId, 2);
      await h.budgetFor(unit, { total: 100_000_000, year: 2027 });
      await approveRequest(unit, renewal.id);

      expect((await slicesOf(renewal.id, 2027)).map(({ month }) => month)[0]).toBe(firstMonth);
    },
  );

  it('keeps the old January even for a late grant, and leaves the zero-cost renewal without a commitment', async () => {
    for (const [original, renewed] of [
      [s2, renewedAcrossYear],
      [s2WhileOpen, openRenewal],
      [s9, renewedMissingKept],
    ] as const) {
      expect(await commitmentsOf(original.requestId, 2027)).toEqual([COST]);
      expect(await commitmentsOf(renewed, 2027)).toEqual(['1800000']);
      expect((await slicesOf(renewed, 2027)).map(({ month }) => month)).toEqual([
        '2027-02-01',
        '2027-03-01',
        '2027-04-01',
      ]);
    }
    expect(await commitmentsOf(freeRenewal, 2027)).toEqual([]);
  });

  it('shows the old January and the renewal separately to the spend approver', () => {
    expect(approvalPreview).toMatchObject({
      year: 2027,
      approved: { amount: '100000000', currency: 'VND' },
      remaining: { amount: '99400000', currency: 'VND' },
      remainingAfter: { amount: '97600000', currency: 'VND' },
    });
  });

  it('keeps the original grant term when a separate Request extends the right', async () => {
    const terms = h.ctx.app.get(LicensingSeatMonthApi, { strict: false });
    expect(await terms.listSeatTermsOfRequests([s2.requestId])).toEqual([
      {
        requestId: s2.requestId,
        employeeId: crossing.member.employeeId,
        grantedOn: '2026-10-16',
        expectedEndDate: '2027-01-15',
      },
    ]);
  });

  it('starts a December continuation on the new year without a December commitment', async () => {
    expect(await commitmentsOf(renewedDecember, 2026)).toEqual([]);
    const audit = await h.ctx.sql.query<{ after: { requestId: string; year: number } }>(
      "SELECT after FROM audit_events WHERE action = 'ACCESS_REQUEST.NO_CURRENT_YEAR_COMMITMENT' AND resource_id = $1",
      [renewedDecember],
    );
    expect(audit.rows.map(({ after }) => ({ year: after.year, requestId: after.requestId }))).toEqual([
      { year: 2026, requestId: renewedDecember },
    ]);
    expect(decemberSuccessorInForce).toBe(true);
    expect(decemberRunningCost).toEqual({ before: 0n, after: 0n });
    expect(await commitmentsOf(renewedDecember, 2027)).toEqual(['1800000']);
    expect((await slicesOf(renewedDecember, 2027)).map(({ month }) => month)).toEqual([
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
    ]);
  });

  it('starts the third request in July when its predecessor already committed June (S8)', async () => {
    on('2026-12-20');
    const unit = await unitOf('F1-S8');
    await h.budgetFor(unit, { total: 100_000_000, year: 2027 });
    const first = await grant(unit, pool, 2, '2027-01-16');

    on('2027-03-01');
    const second = await renew(unit, first.assignmentId);
    expect(await slicesOf(second.id, 2027)).toContainEqual({ month: '2027-06-01', share: COST, applied: '0' });
    const { successor_assignment_id: successorId } = await h.renewalOf(second.id);
    if (!successorId) throw new Error('The second request did not create a successor assignment');

    on('2027-06-01');
    const third = await renew(unit, successorId);
    expect(await commitmentsOf(third.id, 2027)).toEqual(['1800000']);
    expect((await slicesOf(third.id, 2027)).map(({ month }) => month)).toEqual([
      '2027-07-01',
      '2027-08-01',
      '2027-09-01',
    ]);
  });

  it.each(['reject', 'withdraw'] as const)(
    'keeps the original March slice when the continuation is %s',
    async (action) => {
      on('2027-02-25');
      const { request } = await h.renewed(sameMonth.member.account, {
        assignmentId: s1.assignmentId,
        extensionMonths: 3,
        businessReason: REASON,
      });
      if (action === 'reject') {
        await h
          .decide(request.id, { decision: 'REJECT', reason: 'No longer needed' }, sameMonth.head.account)
          .expect(200);
      } else {
        await h.withdrawRequest(request.id, {}, sameMonth.member.account).expect(200);
      }
      expect(await commitmentsOf(request.id, 2027)).toEqual([]);
      expect(await slicesOf(s1.requestId, 2027)).toContainEqual({ month: '2027-03-01', share: COST, applied: '0' });
    },
  );

  it('charges both parts of March to the original request and moves April to the renewal', async () => {
    on('2027-02-25');
    const renewed = await renew(sameMonth, s1.assignmentId);
    expect(renewed.pricing).toMatchObject({ months: 3, amount: { amount: '1800000' } });
    expect((await slicesOf(renewed.id, 2027)).map(({ month }) => month)).toEqual([
      '2027-04-01',
      '2027-05-01',
      '2027-06-01',
    ]);

    on('2027-04-01');
    const stock = await h.ctx.app
      .get(StockSummaryQueryService, { strict: false })
      .list({ planId: isolatedPool.planId, page: 1, pageSize: 10 }, h.it1.employeeId);
    expect(stock.items.map(({ stock: entry }) => entry)).toEqual([
      { kind: 'SEATS', purchased: 20, assigned: 1, free: 19, revoking: 0 },
    ]);
    const kpi = await h.ctx.app
      .get(SubscriptionRenewalKpiService, { strict: false })
      .kpi4ForSubscription(isolatedPool.subscriptionId, ['2027-04-01']);
    expect(kpi).toMatchObject({ totalSeatMonths: 19, totalAmountMinor: 19n * 600_000n });
    expect(kpi.lines[0]).toMatchObject({ missedSeats: 20, months: [{ month: '2027-04-01', missedIdleSeatDays: 570 }] });
    expect(await charge('2027-03-01', isolatedPool.subscriptionId)).toEqual([
      { request_id: s1.requestId, amount: '270968', applied: '270968' },
      { request_id: s1.requestId, amount: '329032', applied: '329032' },
    ]);
    expect(await slicesOf(s1.requestId, 2027)).toContainEqual({ month: '2027-03-01', share: COST, applied: COST });
    on('2027-05-01');
    expect(await charge('2027-04-01', isolatedPool.subscriptionId)).toEqual([
      { request_id: renewed.id, amount: COST, applied: COST },
    ]);
  });

  it('keeps March on the late initial grant and charges the renewal from April (F14)', async () => {
    on('2027-02-25');
    expect(await slicesOf(s5.requestId, 2027)).toContainEqual({
      month: '2027-03-01',
      share: '600000',
      applied: '600000',
    });
    const renewed = await renew(late, s5.assignmentId);
    expect(renewed.pricing).toMatchObject({ months: 3, amount: { amount: '1800000' } });
    expect((await slicesOf(renewed.id, 2027)).map(({ month }) => month)).toEqual([
      '2027-04-01',
      '2027-05-01',
      '2027-06-01',
    ]);
  });

  it('skips the boundary price for an imported seat and attributes its successor to the renewal', async () => {
    on('2027-02-25');
    const original = await h.seatOf(baseline.member, pool, {
      grantedOn: '2026-09-01',
      expectedEndDate: '2027-03-15',
    });
    const renewed = await renew(baseline, original);
    expect(renewed.pricing).toMatchObject({ months: 3, amount: { amount: '1800000' } });
    const renewal = await h.renewalOf(renewed.id);
    const seats = await h.ctx.app.get(LicensingSeatMonthApi, { strict: false }).getSeatsInForceOn('2027-04-01');
    expect(seats.find(({ assignmentId }) => assignmentId === renewal.successor_assignment_id)).toMatchObject({
      requestId: renewed.id,
      previousRequestId: null,
      renewedEnd: '2027-03-15',
    });
  });
});
