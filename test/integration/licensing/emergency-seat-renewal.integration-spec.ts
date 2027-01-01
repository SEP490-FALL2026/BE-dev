import request from 'supertest';
import { TransactionRunner, type DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { EmergencySeatCarryRefusedError } from '../../../src/modules/catalog/public/subscription-period.errors';
import { EmergencySeatRepo } from '../../../src/modules/catalog/workspace/emergency-seat/emergency-seat.repo';
import { WorkspaceRepo } from '../../../src/modules/catalog/workspace/workspace.repo';
import { AssignmentService } from '../../../src/modules/licensing/assignment/assignment.service';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { buildActivatedAccount, principalOf } from '../../support/builders/account.builder';
import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_15, JAN_20 } from '../../support/emergency-seat-db';
import { waitForLockShape } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

const NEXT = '2028-01-01';

describe('emergency seats when recording the next period', () => {
  const h = new RenewalHarness();
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare(until: string | null = null, rights = 2) {
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights });
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      h.it1.employeeId,
    ]);
    await insertEmergencySeat(h.ctx.sql, fixture, { until, reason: 'TURNED_OFF' });
    return fixture;
  }

  async function renew(
    fixture: Awaited<ReturnType<typeof prepare>>,
    quantity: number,
    nextFrom = NEXT,
    noLines = false,
    rights = 2,
  ) {
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    return h.ctx.app.get(TransactionRunner).run((tx) =>
      catalog.recordNextPeriod(tx, actor, {
        previousSubscriptionId: fixture.subscriptionId,
        billingCycle: 'MONTHLY',
        startDate: nextFrom,
        endDate: '2028-12-31',
        autoRenew: true,
        allowsMidTermReduction: false,
        ...(noLines
          ? { purchasedQuantity: quantity, unitPrice: { amount: '310000', currency: 'VND' } }
          : {
              lines: [
                { previousLineId: fixture.lineId, quantity, monthlyUnitPrice: { amount: '310000', currency: 'VND' } },
              ],
            }),
        carrySeats: Array.from({ length: rights }, () => ({
          planId: fixture.planId,
          from: nextFrom,
          untilExclusive: null,
        })),
      }),
    );
  }

  async function reserved(workspaceId: string) {
    const { rows } = await h.ctx.sql.query<{
      subscription_id: string;
      from: string;
      until: string | null;
      end_reason: string | null;
    }>(
      `SELECT subscription_id, valid_from::text AS "from", valid_until::text AS "until", end_reason
         FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from`,
      [workspaceId],
    );
    return rows;
  }

  async function recordRenewal(
    subscriptionId: string,
    nextFrom: string,
    proposal: { purchasedQuantity: number } | { lines: { subscriptionLineId: string; quantity: number }[] },
  ) {
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
                                commitment_term_months = 12, renewal_date = $3::date,
                                notice_deadline = $3::date - 8 WHERE id = $1`,
      [subscriptionId, h.it1.employeeId, nextFrom],
    );
    const price = { amount: '310000', currency: 'VND' };
    const single = 'purchasedQuantity' in proposal;
    const different = single && proposal.purchasedQuantity !== 3;
    return h.propose({
      subscriptionId,
      ...(single ? { choice: 'RENEW', proposedQuantity: 3 } : { lines: proposal.lines }),
      outcome: different ? 'DIFFERENT' : 'AS_DECIDED',
      evidenceDocumentIds: [await h.renewalEvidence()],
      nextPeriod: {
        ...(single
          ? { purchasedQuantity: proposal.purchasedQuantity, unitPrice: price }
          : {
              lines: proposal.lines.map((line) => ({
                ...line,
                ...(line.quantity > 0 ? { monthlyUnitPrice: price } : {}),
              })),
            }),
        billingCycle: 'ANNUAL',
        startDate: nextFrom,
        endDate: '2028-12-31',
        noticeDeadline: '2028-12-01',
        autoRenew: true,
        allowsMidTermReduction: false,
      },
    });
  }

  function nextOf(response: request.Response) {
    return h.dataOf<{ renewal: { outcomeDetail: { nextSubscriptionId: string } } }>(response).renewal.outcomeDetail
      .nextSubscriptionId;
  }

  async function changeWorkspace(workspaceId: string, newLineId?: string) {
    const { updatedAt } = h.dataOf<{ updatedAt: string }>(
      await request(h.server()).get(`/api/v1/workspaces/${workspaceId}`).set(h.as(h.it1)).expect(200),
    );
    return request(h.server())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: updatedAt,
        ...(newLineId === undefined ? {} : { name: 'Updated emergency workspace' }),
        emergencyAccount: {
          identity: 'breakglass@co',
          occupiesSeat: newLineId !== undefined,
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: '2027-01-10',
          ...(newLineId === undefined ? {} : { subscriptionLineId: newLineId }),
        },
      });
  }

  async function renewWithPeople(
    fixture: Awaited<ReturnType<typeof prepare>>,
    locked?: (tx: DbTx) => Promise<void>,
    extraLine?: string,
  ) {
    const actor = await principalOf(h.ctx, h.it1.accessToken);
    const catalog = h.ctx.app.get(SubscriptionPeriodApi);
    const rights = await h.ctx.sql.query<{ id: string }>(
      'SELECT id FROM license_assignments WHERE subscription_id = $1',
      [fixture.subscriptionId],
    );
    return h.ctx.app.get(TransactionRunner).run(async (tx) => {
      await catalog.lockPeriod(tx, fixture.subscriptionId);
      if (locked) await locked(tx);
      const next = await catalog.recordNextPeriod(tx, actor, {
        previousSubscriptionId: fixture.subscriptionId,
        billingCycle: 'MONTHLY',
        startDate: NEXT,
        endDate: '2028-12-31',
        autoRenew: true,
        allowsMidTermReduction: false,
        lines: [
          { previousLineId: fixture.lineId, quantity: 3 },
          ...(extraLine === undefined ? [] : [{ previousLineId: extraLine, quantity: 2 }]),
        ],
        carrySeats: rights.rows.map(() => ({ planId: fixture.planId, from: NEXT, untilExclusive: null })),
      });
      await h.ctx.app.get(AssignmentService).carry(tx, {
        assignmentIds: rights.rows.map((row) => row.id),
        nextSubscriptionId: next.subscriptionId,
        startDate: NEXT,
        actorAppUserId: h.it1.appUserId,
      });
      return next;
    });
  }

  it.each([
    ['VD-27', 'renewal', 'patch'],
    ['VD-27', 'workspace', 'patch'],
    ['VD-27b', 'renewal', 'profile'],
    ['VD-27b', 'workspace', 'profile'],
    ['VD-27d', 'renewal', 'rename'],
    ['VD-27d', 'workspace', 'rename'],
  ] as const)(
    '%s edits the reservation while recording the next period, with %s first via %s',
    async (_example, first, mode) => {
      const fixture = await prepare();
      const secondAdmin =
        mode === 'profile'
          ? await buildActivatedAccount(h.ctx, h.seed, {
              code: `E-VD27B-${first}`,
              email: `vd27b-${first}@acme.vn`,
              role: 'IT_ADMIN',
            })
          : null;
      const extraLine = mode === 'rename' ? await addSecondLine(fixture) : undefined;
      pretendBusinessToday(h.ctx.app, '2027-12-05');
      let entered!: (pid: number) => void;
      let release!: () => void;
      const holding = new Promise<number>((resolve) => {
        entered = resolve;
      });
      const proceed = new Promise<void>((resolve) => {
        release = resolve;
      });
      const pause = async (tx: DbTx) => {
        const [session] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
        entered(session.pid);
        await proceed;
      };
      if (first === 'workspace') {
        const repo = h.ctx.app.get(EmergencySeatRepo);
        const lockChain = repo.lockChain.bind(repo);
        jest.spyOn(repo, 'lockChain').mockImplementationOnce(async (tx, periods, lines) => {
          await lockChain(tx, periods, lines);
          await pause(tx);
        });
      }

      const patch = async () =>
        secondAdmin
          ? request(h.server())
              .put(`/api/v1/plans/${fixture.planId}/workspace-profile`)
              .set(h.as(h.it1))
              .send({
                primaryOwnerEmployeeId: h.it1.employeeId,
                members: [
                  { employeeId: h.it1.employeeId, role: 'OWNER' },
                  { employeeId: secondAdmin.employeeId, role: 'ADMIN' },
                ],
              })
          : changeWorkspace(fixture.workspaceId, extraLine);
      const renew = () => renewWithPeople(fixture, first === 'renewal' ? pause : undefined, extraLine);
      const firstJob = first === 'renewal' ? renew() : patch();
      try {
        const pid = await Promise.race([
          holding,
          firstJob.then(() => {
            throw new Error('First operation did not stop at the period lock');
          }),
        ]);
        const secondJob = first === 'renewal' ? patch() : renew();
        try {
          await waitForLockShape(h.ctx.sql, [], null, (wait) => wait.blockedBy.includes(pid), Date.now() + 4000, first);
        } finally {
          release();
          await secondJob;
        }
        const response = first === 'renewal' ? await secondJob : await firstJob;
        expect(response).toMatchObject({ status: 200 });
        if (extraLine !== undefined) {
          await expectRenamedReservation(fixture.workspaceId, extraLine);
        } else {
          const reservations = await reserved(fixture.workspaceId);
          expect(reservations.every((seat) => seat.until !== null)).toBe(true);
          expect(
            reservations.some((seat) => seat.end_reason === (mode === 'profile' ? 'ACCOUNT_REMOVED' : 'TURNED_OFF')),
          ).toBe(true);
        }
        expect(
          (
            await h.ctx.sql.query(
              'SELECT a.id FROM license_assignments a JOIN subscriptions s ON s.id = a.subscription_id WHERE s.renewed_from_id = $1',
              [fixture.subscriptionId],
            )
          ).rows,
        ).toHaveLength(2);
      } finally {
        release();
        await firstJob;
      }
    },
  );

  async function addSecondLine(fixture: Awaited<ReturnType<typeof prepare>>): Promise<string> {
    const plan = await fixture.world.plan(fixture.vendorId, 'Replacement plan');
    const line = await fixture.world.line(fixture.subscriptionId, fixture.workspaceId, plan, {
      ledgerOpenedOn: '2027-01-01',
    });
    await fixture.world.adjust(line, '2027-01-01', 2);
    return line;
  }

  async function expectRenamedReservation(workspaceId: string, currentLine: string): Promise<void> {
    const workspace = await request(h.server()).get(`/api/v1/workspaces/${workspaceId}`).set(h.as(h.it1)).expect(200);
    expect(h.dataOf(workspace)).toMatchObject({
      name: 'Updated emergency workspace',
      emergencyAccount: { subscriptionLine: { id: currentLine } },
    });
    const reservations = await h.ctx.sql.query<{
      line_id: string;
      predecessor: string | null;
      valid_until: string | null;
    }>(
      `SELECT s.subscription_line_id AS line_id, l.renewed_from_line_id AS predecessor, s.valid_until::text
       FROM workspace_emergency_seats s JOIN subscription_lines l ON l.id = s.subscription_line_id
       WHERE s.workspace_id = $1
         AND (s.valid_until IS NULL OR s.valid_until > GREATEST(s.valid_from, DATE '2027-12-05'))
       ORDER BY s.valid_from`,
      [workspaceId],
    );
    expect(reservations.rows).toEqual([
      { line_id: currentLine, predecessor: null, valid_until: NEXT },
      { line_id: expect.any(String) as string, predecessor: currentLine, valid_until: null },
    ]);
  }

  it('VD-37c allows key-share lock while the workspace is reassigned in another transaction', async () => {
    const { world, workspaceId } = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
    const repo = h.ctx.app.get(WorkspaceRepo);
    await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      expect(await repo.reassignResponsible(tx, world.khoa, world.nam)).toContain(workspaceId);
      expect(
        (
          await h.ctx.sql.query<{ id: string }>('SELECT id FROM workspaces WHERE id = $1 FOR KEY SHARE NOWAIT', [
            workspaceId,
          ])
        ).rows,
      ).toEqual([{ id: workspaceId }]);
    });
  });

  it('VD-13 carries the seat within the same transaction', async () => {
    const fixture = await prepare();
    const next = await renew(fixture, 3);
    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: NEXT, end_reason: 'MOVED_TO_NEXT_PERIOD' },
      { subscription_id: next.subscriptionId, from: NEXT, until: null, end_reason: null },
    ]);
    const { rows } = await h.ctx.sql.query(
      "SELECT id FROM in_app_notifications WHERE code = 'WORKSPACE_EMERGENCY_SEAT_ENDED' AND params->>'workspaceId' = $1",
      [fixture.workspaceId],
    );
    expect(rows).toEqual([]);
  });

  it('VD-13b preserves the end of a finite interval when recording a retroactive renewal', async () => {
    const fixture = await prepare(JAN_20);
    pretendBusinessToday(h.ctx.app, '2027-01-25');
    const ended = () =>
      h.ctx.sql.query<{ ended_at: string }>(
        'SELECT ended_at::text FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from',
        [fixture.workspaceId],
      );
    const original = (await ended()).rows[0];
    const recording = await recordRenewal(fixture.subscriptionId, JAN_15, { purchasedQuantity: 3 });
    expect(recording.status === 201 ? 201 : h.codeOf(recording)).toBe(201);
    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: JAN_15, end_reason: 'TURNED_OFF' },
      { subscription_id: nextOf(recording), from: JAN_15, until: JAN_20, end_reason: 'TURNED_OFF' },
    ]);
    expect((await ended()).rows).toEqual([original, original]);
  });

  it('VD-14 rejects insufficient capacity and rolls back every next-period row', async () => {
    const fixture = await prepare();
    await expect(renew(fixture, 2, NEXT, true)).rejects.toMatchObject({
      constructor: EmergencySeatCarryRefusedError,
      planId: fixture.planId,
      seatsInUse: 3,
      quantity: 2,
      emergencySeats: 1,
    });
    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: null, end_reason: null },
    ]);
    expect(
      (await h.ctx.sql.query('SELECT id FROM subscriptions WHERE renewed_from_id = $1', [fixture.subscriptionId]))
        .rowCount,
    ).toBe(0);
  });

  it('VD-15c carries an emergency seat onto the implicitly created destination line', async () => {
    const fixture = await prepare(null, 1);
    pretendBusinessToday(h.ctx.app, '2027-12-26');
    const recording = await recordRenewal(fixture.subscriptionId, NEXT, { purchasedQuantity: 2 });
    expect(recording.status === 201 ? 201 : h.codeOf(recording)).toBe(201);
    const next = nextOf(recording);

    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: NEXT, end_reason: 'MOVED_TO_NEXT_PERIOD' },
      { subscription_id: next, from: NEXT, until: null, end_reason: null },
    ]);
    expect(await h.ctx.app.get(SubscriptionPeriodApi).linesOfSubscription(next)).toEqual([
      expect.objectContaining({ planId: fixture.planId, renewedFromLineId: fixture.lineId }),
    ]);
  });

  it.each([
    ['a', JAN_20, true],
    ['b', '2027-01-17', false],
  ] as const)(
    'VD-35(%s) checks the combined peak of rights and emergency seats on the same day',
    async (_part, from, fits) => {
      pretendBusinessToday(h.ctx.app, '2027-01-25');
      const fixture = await emergencySeatFixture(h.ctx.sql, { rights: 0 });
      const { subscriptionId, world, planId } = fixture;
      const endedByToday = await world.person('ENDS');
      await world.seat(subscriptionId, planId, endedByToday, '2027-01-01', '2027-01-18');
      await world.seat(subscriptionId, planId, await world.person('STAYS'), '2027-01-01');
      await insertEmergencySeat(h.ctx.sql, fixture, { from });
      const lockEmployees = jest.spyOn(h.ctx.app.get(OrganizationReadApi), 'lockEmployeesForKeyShare');
      const response = await recordRenewal(subscriptionId, JAN_15, { purchasedQuantity: 2 });

      if (fits) {
        expect(response.status === 201 ? 201 : h.codeOf(response)).toBe(201);
        expect(await reserved(fixture.workspaceId)).toEqual(
          expect.arrayContaining([{ subscription_id: nextOf(response), from, until: null, end_reason: null }]),
        );
      } else {
        expect(response.status).toBe(409);
        expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED');
        expect(h.detailsOf(response)).toMatchObject({
          seatsInUse: 3,
          quantity: 2,
          emergencySeats: 1,
        });
      }
      expect(lockEmployees.mock.calls.map(([, ids]) => ids)).toContainEqual(expect.arrayContaining([endedByToday]));
    },
  );

  it('VD-15/15d ends the reservation when the proposal gives its line zero seats', async () => {
    pretendBusinessToday(h.ctx.app, '2027-12-05');
    const fixture = await prepare(null, 0);
    const otherPlan = await fixture.world.plan(fixture.vendorId, 'Next plan');
    const otherLine = await fixture.world.line(fixture.subscriptionId, fixture.workspaceId, otherPlan, {
      ledgerOpenedOn: '2027-01-01',
    });
    await fixture.world.adjust(otherLine, '2027-01-01', 2);
    for (const code of ['ENDS1', 'ENDS2']) {
      await fixture.world.seat(
        fixture.subscriptionId,
        fixture.planId,
        await fixture.world.person(code),
        JAN_01,
        '2027-12-31',
      );
    }
    await fixture.world.seat(fixture.subscriptionId, otherPlan, await fixture.world.person('STAYS'), JAN_01);
    const response = await recordRenewal(fixture.subscriptionId, NEXT, {
      lines: [
        { subscriptionLineId: otherLine, quantity: 1 },
        { subscriptionLineId: fixture.lineId, quantity: 0 },
      ],
    });
    expect(response.status === 201 ? 201 : h.codeOf(response)).toBe(201);

    expect(await reserved(fixture.workspaceId)).toEqual([
      { subscription_id: fixture.subscriptionId, from: '2027-01-10', until: NEXT, end_reason: 'NO_NEXT_LINE' },
    ]);
    expect(
      (
        await h.ctx.sql.query(
          `SELECT code FROM in_app_notifications WHERE recipient_employee_id = $1 AND code = 'WORKSPACE_EMERGENCY_SEAT_ENDED'
         AND params->>'workspaceId' = $2`,
          [h.it1.employeeId, fixture.workspaceId],
        )
      ).rows,
    ).toEqual([{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
    pretendBusinessToday(h.ctx.app, '2028-01-02');
    const view = await request(h.server())
      .get(`/api/v1/workspaces/${fixture.workspaceId}`)
      .set(h.as(h.it1))
      .expect(200);
    expect(h.dataOf(view)).toMatchObject({ emergencyAccount: { seatState: 'LINE_NOT_CHOSEN' } });
  });
});
