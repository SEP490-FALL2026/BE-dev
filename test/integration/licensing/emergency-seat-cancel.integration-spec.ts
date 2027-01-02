import { RenewalHoldHook } from '../../../src/modules/licensing/public/licensing.extension-points';
import { emergencySeatFixture, insertEmergencySeat, JAN_01 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

describe('one-step renewal decisions with emergency occupancy', () => {
  const h = new RenewalHarness();
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare(rights = 0, minimumSeatsTotal: number | null = null, lateFloorZero = false) {
    pretendBusinessToday(h.ctx.app, lateFloorZero ? '2027-12-27' : '2027-12-05');
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights, seats: lateFloorZero ? 0 : 3 });
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
                                commitment_term_months = 12, renewal_date = '2027-12-31', notice_deadline = '2027-12-24',
                                minimum_seats_total = $3 WHERE id = $1`,
      [fixture.subscriptionId, h.it1.employeeId, minimumSeatsTotal],
    );
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      fixture.workspaceId,
      h.it1.employeeId,
    ]);
    if (lateFloorZero) await fixture.world.adjust(fixture.lineId, '2027-12-26', 1, 'TOP_UP');
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture, lateFloorZero ? { from: '2027-12-26' } : {});
    return { ...fixture, seatId: seat.id };
  }

  const nextTerm = {
    billingCycle: 'ANNUAL',
    startDate: '2028-01-01',
    endDate: '2028-12-31',
    noticeDeadline: '2028-12-01',
    autoRenew: true,
    allowsMidTermReduction: false,
  };
  const price = { amount: '310000', currency: 'VND' };
  const closure = { dataExported: true, adminsTransferred: true };

  async function expectEnded(seatId: string, reason: 'LINE_CLOSED' | 'NO_NEXT_LINE', validUntil = nextTerm.startDate) {
    const { rows } = await h.ctx.sql.query(
      'SELECT valid_until::text, end_reason FROM workspace_emergency_seats WHERE id = $1',
      [seatId],
    );
    expect(rows).toEqual([{ valid_until: validUntil, end_reason: reason }]);
    const notices = await h.ctx.sql.query(
      'SELECT code FROM in_app_notifications WHERE event_key = $1 AND recipient_employee_id = $2',
      [seatId, h.it1.employeeId],
    );
    expect(notices.rows).toEqual([{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
  }

  async function expectCarried(subscriptionId: string, seatId: string) {
    const { rows } = await h.ctx.sql.query(
      `SELECT e.valid_from::text, e.valid_until::text
       FROM workspace_emergency_seats e JOIN subscriptions s ON s.id = e.subscription_id
       WHERE s.renewed_from_id = $1`,
      [subscriptionId],
    );
    expect(rows).toEqual([{ valid_from: nextTerm.startDate, valid_until: null }]);
    const notice = await h.ctx.sql.query('SELECT id FROM in_app_notifications WHERE event_key = $1', [seatId]);
    expect(notice.rows).toEqual([]);
  }

  it('VD-40(a) and VD-16(a) allow one-step cancellation when only the emergency seat remains', async () => {
    const { subscriptionId, seatId } = await prepare();
    expect(h.dataOf<{ adjustment: unknown }>(await h.adjustment(subscriptionId).expect(200)).adjustment).toMatchObject({
      canCancel: true,
      seatsNeeded: { emergencySeats: 1 },
      lines: [expect.objectContaining({ emergencySeats: 1 })],
    });
    await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(201);
    await expectEnded(seatId, 'LINE_CLOSED');
  });

  it('VD-40(b) can renew one seat solely for the emergency account', async () => {
    const { subscriptionId, seatId } = await prepare();
    await h
      .propose({
        subscriptionId,
        choice: 'REDUCE',
        proposedQuantity: 1,
        outcome: 'AS_DECIDED',
        nextPeriod: { ...nextTerm, purchasedQuantity: 1, unitPrice: price },
      })
      .expect(201);
    await expectCarried(subscriptionId, seatId);
  });

  it('VD-40(f) refuses cancellation while a personal right remains', async () => {
    const { subscriptionId } = await prepare(1);
    const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
    expect(h.detailsOf(response)).toMatchObject({ seatsNeeded: 2, emergencySeats: 1 });
  });

  it('VD-40 checks open requests after the annual deadline when the seat floor allows cancellation', async () => {
    const { subscriptionId, planId } = await prepare(0, null, true);
    const hold = h.ctx.app.get(RenewalHoldHook).get();
    const openRequests = hold.openRequestsOfPlan.bind(hold);
    jest
      .spyOn(hold, 'openRequestsOfPlan')
      .mockImplementation((id, tx) => (id === planId ? Promise.resolve(1) : openRequests(id, tx)));
    expect(h.dataOf(await h.adjustment(subscriptionId).expect(200))).toMatchObject({
      adjustment: {
        canCancel: false,
        openRequests: 1,
        lines: [expect.objectContaining({ seatsToday: 1, emergencySeats: 1 })],
      },
    });
    const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
    expect(h.detailsOf(response)).toMatchObject({ emergencySeats: 1, openRequests: 1 });
  });

  it('VD-20e refuses late cancellation while a real approved request still awaits grant', async () => {
    const unit = await h.departmentWithHead('P-CANCEL-LATE');
    await h.setItAdminInCharge(unit.department, { employeeId: h.it1.employeeId, account: h.it1 });
    const subscriptionId = await h.term({
      quantity: 0,
      startDate: h.inDays(-300),
      endDate: h.inDays(65),
      noticeDeadline: h.inDays(-1),
    });
    const { rows } = await h.ctx.sql.query<{ plan_id: string }>('SELECT plan_id FROM subscriptions WHERE id = $1', [
      subscriptionId,
    ]);
    await h.budgetFor(unit, { total: 200_000_000 });
    const requestId = await h.waitingForApprover(unit, rows[0].plan_id);
    await h.decideSpend(requestId, { decision: 'APPROVE' }, h.boss.account).expect(200);
    expect(await h.state(requestId)).toBe('AWAITING_EXECUTION');

    const result = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);
    expect(h.codeOf(result)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
    expect(h.detailsOf(result)).toMatchObject({ emergencySeats: 0, openRequests: 1, approvedAwaitingGrant: 1 });
    expect(
      (await h.ctx.sql.query('SELECT id FROM subscription_renewals WHERE subscription_id = $1', [subscriptionId])).rows,
    ).toEqual([]);
  });

  it.each(['REDUCE', 'INCREASE'] as const)(
    'VD-40 rejects %s when every proposed line quantity is zero',
    async (choice) => {
      const { subscriptionId, lineId } = await prepare();
      const response = await h
        .propose({
          subscriptionId,
          choice,
          outcome: 'AS_DECIDED',
          lines: [{ subscriptionLineId: lineId, quantity: 0 }],
          nextPeriod: { ...nextTerm, purchasedQuantity: 1, unitPrice: price },
        })
        .expect(422);
      expect(h.codeOf(response)).toBe('VALIDATION_ERROR');
      expect(
        (await h.ctx.sql.query('SELECT id FROM subscription_renewals WHERE subscription_id = $1', [subscriptionId]))
          .rows,
      ).toEqual([]);
    },
  );

  async function twoLines({
    withHolder = false,
    late = false,
    vendorMinimum = null as number | null,
    lateHolder = false,
  } = {}) {
    pretendBusinessToday(h.ctx.app, late ? '2027-12-27' : '2027-12-05');
    const { subscriptionId, workspaceId, vendorId, world, lineId } = await emergencySeatFixture(h.ctx.sql, {
      rights: 0,
      seats: late ? 0 : 3,
    });
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL',
              commitment_term_months = 12, renewal_date = '2027-12-31', notice_deadline = '2027-12-24',
              minimum_seats_total = $3 WHERE id = $1`,
      [subscriptionId, h.it1.employeeId, vendorMinimum],
    );
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      workspaceId,
      h.it1.employeeId,
    ]);
    const premium = await world.plan(vendorId, 'Team Premium');
    const premiumLine = await world.line(subscriptionId, workspaceId, premium, { ledgerOpenedOn: JAN_01 });
    const holderDay = lateHolder ? '2027-12-26' : JAN_01;
    await world.adjust(premiumLine, holderDay, late ? 1 : 2, lateHolder ? 'TOP_UP' : undefined);
    if (withHolder) await world.seat(subscriptionId, premium, await world.person('PREMIUM-HOLDER'), holderDay);
    return { subscriptionId, lineId, premiumLine };
  }

  function cancellationRows(subscription: string) {
    return h.ctx.sql.query(
      'SELECT decided_choice::text AS choice FROM subscription_renewals WHERE subscription_id = $1',
      [subscription],
    );
  }

  it('VD-20b cancels both lines with no people holding them and does not create a new period', async () => {
    const { subscriptionId, lineId, premiumLine } = await twoLines();
    await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(201);

    expect((await cancellationRows(subscriptionId)).rows).toEqual([{ choice: 'CANCEL' }]);
    const targets = await h.ctx.sql.query(
      `SELECT subscription_line_id AS id, recorded_quantity FROM subscription_line_targets
        WHERE subscription_line_id = ANY($1::uuid[]) ORDER BY id`,
      [[lineId, premiumLine]],
    );
    expect(targets.rows).toEqual([lineId, premiumLine].sort().map((id) => ({ id, recorded_quantity: 0 })));
    expect(
      (await h.ctx.sql.query('SELECT id FROM subscriptions WHERE renewed_from_id = $1', [subscriptionId])).rows,
    ).toEqual([]);
  });

  it.each([null, 5])(
    'VD-20c refuses cancellation for only the occupied line with vendor minimum %s',
    async (vendorMinimum) => {
      const { subscriptionId, premiumLine } = await twoLines({ withHolder: true, vendorMinimum });
      const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);

      expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
      expect(h.detailsOf(response).lines).toEqual([{ subscriptionLineId: premiumLine, need: 1 }]);
      expect((await cancellationRows(subscriptionId)).rows).toEqual([]);
    },
  );

  it('VD-20d enforces the occupied line minimum after the annual notice deadline', async () => {
    const { subscriptionId, premiumLine } = await twoLines({ withHolder: true, late: true });
    const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(422);

    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.REDUCTION_AFTER_DEADLINE');
    expect(h.detailsOf(response).lines).toEqual([{ subscriptionLineId: premiumLine, minimum: 1 }]);
    expect((await cancellationRows(subscriptionId)).rows).toEqual([]);
  });

  it('VD-R3 refuses late cancellation of both lines when a holder took a seat after the deadline', async () => {
    const { subscriptionId, premiumLine } = await twoLines({ withHolder: true, late: true, lateHolder: true });
    const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);

    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
    expect(h.detailsOf(response).lines).toEqual([{ subscriptionLineId: premiumLine, need: 1 }]);
    expect((await cancellationRows(subscriptionId)).rows).toEqual([]);
  });

  it('VD-20f records zero for both lines of a cancellation despite the vendor minimum', async () => {
    const { subscriptionId, workspaceId, vendorId, world, seatId, lineId } = await prepare(0, 3);
    const otherPlan = await world.plan(vendorId, 'Cancelled plan');
    const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: JAN_01 });
    await world.adjust(otherLine, JAN_01, 2);

    await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(201);
    await expectEnded(seatId, 'LINE_CLOSED');
    const { rows } = await h.ctx.sql.query(
      `SELECT l.id, l.closed_reason, t.recorded_quantity
       FROM subscription_lines l JOIN subscription_line_targets t ON t.subscription_line_id = l.id
       WHERE l.subscription_id = $1 ORDER BY l.id`,
      [subscriptionId],
    );
    expect(rows).toEqual(
      [lineId, otherLine].sort().map((id) => ({ id, closed_reason: 'ENDED', recorded_quantity: 0 })),
    );
  });

  it('VD-20f reports non-emergency need on its own line', async () => {
    const { subscriptionId, workspaceId, lineId, vendorId, world } = await prepare(1);
    const otherPlan = await world.plan(vendorId, 'Second cancelled plan');
    const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: JAN_01 });
    await world.adjust(otherLine, JAN_01, 2);

    const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
    expect(h.detailsOf(response)).toMatchObject({
      emergencySeats: 1,
      lines: [{ subscriptionLineId: lineId, need: 1 }],
    });
  });

  it('VD-14b refuses a line proposal that counts only the personal rights', async () => {
    const { subscriptionId, workspaceId, lineId, vendorId, world } = await prepare(2);
    const otherPlan = await world.plan(vendorId, 'Second plan');
    const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: JAN_01 });
    await world.adjust(otherLine, JAN_01, 2);
    const lines = [
      { subscriptionLineId: lineId, quantity: 2 },
      { subscriptionLineId: otherLine, quantity: 0 },
    ];
    const response = await h
      .propose({
        subscriptionId,
        lines,
        outcome: 'AS_DECIDED',
        nextPeriod: { ...nextTerm, lines: [{ ...lines[0], monthlyUnitPrice: price }, lines[1]] },
      })
      .expect(422);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.LINE_QUANTITY_NOT_TARGET');
    expect(h.detailsOf(response)).toEqual({ lines: [{ subscriptionLineId: lineId, target: 3, quantity: 2 }] });
    const { rows } = await h.ctx.sql.query('SELECT id FROM subscription_renewals WHERE subscription_id = $1', [
      subscriptionId,
    ]);
    expect(rows).toEqual([]);
  });

  it.each([
    ['c', 0, 0],
    ['d', 0, 1],
    ['e', 1, 0],
    ['g', 0, 0],
  ] as const)('VD-40(%s) validates and records the emergency line quantity', async (variant, rights, quantity) => {
    const fixture = await prepare(rights, variant === 'g' ? 3 : null);
    const { subscriptionId, workspaceId, world, lineId, vendorId, seatId } = fixture;
    const otherPlan = await world.plan(vendorId, 'Retained plan');
    const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: JAN_01 });
    await world.adjust(otherLine, JAN_01, 2);
    for (const code of ['KEEP-1', 'KEEP-2']) {
      await world.seat(subscriptionId, otherPlan, await world.person(code), JAN_01);
    }
    const proposal = (otherQuantity: number) => {
      const lines = [
        { subscriptionLineId: lineId, quantity },
        { subscriptionLineId: otherLine, quantity: otherQuantity },
      ];
      return {
        subscriptionId,
        lines,
        outcome: 'AS_DECIDED',
        nextPeriod: {
          ...nextTerm,
          lines: lines.map((line) => (line.quantity === 0 ? line : { ...line, monthlyUnitPrice: price })),
        },
      };
    };
    if (variant === 'e') {
      const response = await h.propose(proposal(2)).expect(422);
      expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.LINE_QUANTITY_NOT_TARGET');
      expect(h.detailsOf(response)).toMatchObject({ lines: [{ subscriptionLineId: lineId, target: 2, quantity: 0 }] });
      return;
    }
    if (variant === 'g') {
      const response = await h.propose(proposal(2)).expect(422);
      expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.VENDOR_MINIMUM_EVIDENCE_REQUIRED');
      expect(h.detailsOf(response)).toMatchObject({ shortfall: 1 });
      await h
        .propose({
          ...proposal(3),
          minimumTotalHolderLineId: otherLine,
          evidenceDocumentIds: [await h.renewalEvidence()],
        })
        .expect(201);
    } else {
      await h.propose(proposal(2)).expect(201);
    }

    if (quantity === 0) await expectEnded(seatId, 'NO_NEXT_LINE');
    else await expectCarried(subscriptionId, seatId);
  });

  async function monthlyCancellation({ locked = false, otherRights = 0, singleLine = false } = {}) {
    const fixture = await prepare();
    const { workspaceId, subscriptionId, lineId, vendorId, world } = fixture;
    await h.ctx.sql.query(
      "UPDATE subscriptions SET billing_cycle = 'MONTHLY', commitment_term_months = 1 WHERE id = $1",
      [subscriptionId],
    );
    if (locked) {
      await h.ctx.sql.query(
        `INSERT INTO subscription_line_targets
           (subscription_line_id, renewal_on, seats_needed, target, locked_at, locked_by)
         VALUES ($1, '2027-12-31', 3, 3, now(), 'SYSTEM')`,
        [lineId],
      );
    }
    const lines = [{ subscriptionLineId: lineId, quantity: 0 }];
    if (!singleLine) {
      const otherPlan = await world.plan(vendorId, 'Second plan');
      const otherLine = await world.line(subscriptionId, workspaceId, otherPlan, { ledgerOpenedOn: JAN_01 });
      await world.adjust(otherLine, JAN_01, 2);
      for (let index = 0; index < otherRights; index += 1) {
        await world.seat(subscriptionId, otherPlan, await world.person(`V48-${index}`), JAN_01);
      }
      lines.push({ subscriptionLineId: otherLine, quantity: otherRights });
    }
    pretendBusinessToday(h.ctx.app, '2027-12-27');
    return { ...fixture, lines };
  }

  it.each(['a', 'c', 'd'] as const)('VD-48(%s) records zero quantities for cancellation', async (part) => {
    const locked = part === 'a';
    const header = part === 'd';
    const { subscriptionId, lineId, seatId, lines } = await monthlyCancellation({ locked, singleLine: header });
    if (locked) {
      expect(h.dataOf(await h.adjustment(subscriptionId).expect(200))).toMatchObject({
        adjustment: { canCancel: true },
      });
    }
    await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(201);
    const { rows } = await h.ctx.sql.query(
      `SELECT seats_needed, target, recorded_quantity FROM subscription_line_targets
        WHERE subscription_line_id = ANY($1::uuid[]) AND renewal_on = '2027-12-31'
        ORDER BY (subscription_line_id = $2) DESC`,
      [lines.map((line) => line.subscriptionLineId), lineId],
    );
    expect(rows).toEqual([
      { seats_needed: locked ? 3 : 0, target: locked ? 3 : 0, recorded_quantity: 0 },
      ...(!header ? [{ seats_needed: 0, target: 0, recorded_quantity: 0 }] : []),
    ]);
    // SPEC R1 (D02-16): monthly cancellation closes lines at end of paid month (2027-12-30), so emergency seat ends on 2027-12-31.
    if (locked) await expectEnded(seatId, 'LINE_CLOSED', '2027-12-31');
  });

  it('VD-48(b) refuses dropping only the line whose need is locked', async () => {
    const { subscriptionId, lines } = await monthlyCancellation({ locked: true, otherRights: 2 });
    const response = await h
      .propose({
        subscriptionId,
        lines,
        outcome: 'AS_DECIDED',
        nextPeriod: {
          ...nextTerm,
          billingCycle: 'MONTHLY',
          startDate: '2027-12-31',
          endDate: '2028-01-30',
          lines: [lines[0], { ...lines[1], monthlyUnitPrice: price }],
        },
      })
      .expect(422);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.LINE_QUANTITY_NOT_TARGET');
  });

  it('VD-48(e) refuses whole-subscription cancellation while a request is open', async () => {
    const { member } = await h.departmentWithHead('P-V48-E');
    const { subscriptionId, planId } = await monthlyCancellation({ locked: true });
    await h.sent(member, planId, { termMonths: 1 });

    const response = await h.cancel({ subscriptionId, outcome: 'AS_DECIDED', closure }).expect(409);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED');
  });
});
