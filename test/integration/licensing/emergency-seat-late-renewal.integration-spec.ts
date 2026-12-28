import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../src/modules/catalog/public/catalog.api';
import { SubscriptionPeriodApi } from '../../../src/modules/catalog/public/subscription-period.api';
import { SubscriptionRepo } from '../../../src/modules/catalog/subscription/subscription.repo';
import { EmergencySeatRepo } from '../../../src/modules/catalog/workspace/emergency-seat/emergency-seat.repo';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { emergencySeatFixture, insertEmergencySeat } from '../../support/emergency-seat-db';
import { waitForLockShape } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';

describe('resuming emergency occupancy after expiry', () => {
  const h = new RenewalHarness();
  const first = '2028-01-01';
  const today = '2028-01-03';
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare(
    renewalOn = '2027-12-31',
    billingCycle: 'ANNUAL' | 'MONTHLY' = 'ANNUAL',
    expire = true,
    topUpAfterDeadline = false,
  ) {
    const fixture = await emergencySeatFixture(h.ctx.sql, topUpAfterDeadline ? { seats: 0, rights: 0 } : {});
    if (topUpAfterDeadline) {
      const day = '2027-12-25';
      await fixture.world.adjust(fixture.lineId, day, 3);
      for (const code of ['LATE-1', 'LATE-2']) {
        await fixture.world.seat(fixture.subscriptionId, fixture.planId, await fixture.world.person(code), day);
      }
    }
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = $3, renewal_date = $4,
          commitment_term_months = $5, notice_deadline = '2027-12-24', auto_renew = false WHERE id = $1`,
      [fixture.subscriptionId, h.it1.employeeId, billingCycle, renewalOn, billingCycle === 'ANNUAL' ? 12 : 1],
    );
    await h.ctx.sql.query(
      'UPDATE workspaces SET responsible_it_admin_employee_id = $2, emergency_holder_employee_id = $2 WHERE id = $1',
      [fixture.workspaceId, h.it1.employeeId],
    );
    const {
      rows: [seat],
    } = await insertEmergencySeat(h.ctx.sql, fixture, { from: topUpAfterDeadline ? '2027-12-25' : undefined });
    if (expire) {
      pretendBusinessToday(h.ctx.app, '2028-01-02');
      await h.sweepOn('2028-01-02');
      expect((await seats(fixture.workspaceId))[0]).toMatchObject({ id: seat.id, until: first, reason: 'LINE_CLOSED' });
    }
    pretendBusinessToday(h.ctx.app, today);
    return { ...fixture, seatId: seat.id };
  }

  async function seats(workspaceId: string) {
    const { rows } = await h.ctx.sql.query<{
      id: string;
      line: string;
      from: string;
      until: string | null;
      reason: string | null;
      endedAt: string | null;
    }>(
      `SELECT id, subscription_line_id AS line, valid_from::text AS "from", valid_until::text AS until,
              end_reason AS reason, ended_at::text AS "endedAt"
       FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from, created_at`,
      [workspaceId],
    );
    return rows;
  }

  async function record(subscriptionId: string, startDate = first, purchasedQuantity = 3, monthly = false) {
    const different = purchasedQuantity < 3;
    return h.propose({
      subscriptionId,
      choice: 'RENEW',
      proposedQuantity: 3,
      outcome: different ? 'DIFFERENT' : 'AS_DECIDED',
      ...(different ? { evidenceDocumentIds: [await h.renewalEvidence()] } : {}),
      nextPeriod: {
        billingCycle: monthly ? 'MONTHLY' : 'ANNUAL',
        purchasedQuantity,
        unitPrice: { amount: '1000000', currency: 'VND' },
        autoRenew: false,
        allowsMidTermReduction: false,
        startDate,
        ...(monthly
          ? { endDate: '2028-01-30', renewalDate: '2028-01-31' }
          : { endDate: '2028-12-31', noticeDeadline: '2028-12-01' }),
      },
    });
  }

  async function choose(workspaceId: string, occupiesSeat: boolean, subscriptionLineId?: string | null) {
    const route = `/api/v1/workspaces/${workspaceId}`;
    const response = await request(h.server()).get(route).set(h.as(h.it1)).expect(200);
    const { updatedAt } = h.dataOf<{ updatedAt: string }>(response);
    return request(h.server())
      .patch(route)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: updatedAt,
        emergencyAccount: {
          identity: 'breakglass@co',
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: '2027-01-10',
          occupiesSeat,
          ...(subscriptionLineId === undefined ? {} : { subscriptionLineId }),
        },
      })
      .expect(200);
  }

  it.each([
    ['a', '2027-12-31', first],
    ['h', first, '2028-01-02'],
    ['l', '2027-12-31', '2027-12-31'],
  ] as const)('VD-41(%s) resumes the seat from the start of the new period', async (_variant, renewalOn, start) => {
    const { workspaceId, subscriptionId, seatId } = await prepare(renewalOn);
    const [before] = await seats(workspaceId);
    expect((await record(subscriptionId, start)).status).toBe(201);
    expect(await seats(workspaceId)).toEqual([
      { ...before, until: start < first ? start : first },
      {
        id: expect.any(String) as string,
        line: expect.any(String) as string,
        from: start,
        until: null,
        reason: null,
        endedAt: null,
      },
    ]);
    const carried = await h.ctx.sql.query(
      `SELECT a.id FROM license_assignments a JOIN subscriptions s ON s.id = a.subscription_id
       WHERE s.renewed_from_id = $1`,
      [subscriptionId],
    );
    expect(carried.rows).toHaveLength(2);
    const notices = await h.ctx.sql.query('SELECT code FROM in_app_notifications WHERE event_key = $1', [seatId]);
    expect(notices.rows).toEqual([{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
    const view = await request(h.server()).get(`/api/v1/workspaces/${workspaceId}`).set(h.as(h.it1)).expect(200);
    expect(h.dataOf(view)).toMatchObject({ emergencyAccount: { seatState: 'OCCUPYING' } });
  });

  it.each(['b1', 'b2', 'b3', 'b4'] as const)('VD-41(%s) does not restore a released seat', async (variant) => {
    const { workspaceId, subscriptionId, lineId } = await prepare();
    if (variant === 'b4') {
      await h.ctx.sql.query('UPDATE workspaces SET emergency_occupies_seat = false WHERE id = $1', [workspaceId]);
    } else {
      await choose(workspaceId, variant === 'b3', variant === 'b3' ? null : undefined);
      if (variant === 'b2') await choose(workspaceId, true);
      expect((await seats(workspaceId)).slice(1)).toEqual([
        expect.objectContaining({ line: lineId, from: first, until: first, reason: 'TURNED_OFF' }),
      ]);
    }
    expect((await record(subscriptionId)).status).toBe(201);
    expect((await seats(workspaceId)).every((seat) => seat.until !== null)).toBe(true);
  });

  it('VD-41(f) refuses a renewal below resumed occupancy before touching the database trigger', async () => {
    const { workspaceId, subscriptionId } = await prepare();
    const before = await seats(workspaceId);
    const response = await record(subscriptionId, first, 2);
    expect(response.status).toBe(409);
    expect(h.codeOf(response)).toBe('SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED');
    expect(h.detailsOf(response)).toMatchObject({ seatsInUse: 3, quantity: 2, emergencySeats: 1 });
    expect(await seats(workspaceId)).toEqual(before);
    expect(
      (await h.ctx.sql.query('SELECT id FROM subscriptions WHERE renewed_from_id = $1', [subscriptionId])).rows,
    ).toEqual([]);
    await choose(workspaceId, false);
    expect((await record(subscriptionId, first, 2)).status).toBe(201);
  });

  it('VD-41(g) reads the resumable seat until the account releases it', async () => {
    const { workspaceId, subscriptionId } = await prepare();
    const need = async () =>
      h.dataOf<{ adjustment: { seatsNeeded: unknown } }>(await h.adjustment(subscriptionId).expect(200)).adjustment
        .seatsNeeded;
    expect(await need()).toMatchObject({ total: 3, emergencySeats: 1 });
    await choose(workspaceId, false);
    expect(await need()).toMatchObject({ total: 2, emergencySeats: 0 });
  });

  async function alternativeLine(fixture: Awaited<ReturnType<typeof prepare>>) {
    const { world, workspaceId, vendorId } = fixture;
    const plan = await world.plan(vendorId, 'Alternative plan');
    const period = await world.period(plan, workspaceId, { quantity: 2, startDate: first, endDate: '2028-12-31' });
    const line = await world.line(period, workspaceId, plan, { ledgerOpenedOn: first });
    await world.adjust(line, first, 2);
    return line;
  }

  it.each([
    ['c', false],
    ['d', true],
  ] as const)('VD-41(%s) treats a newer selection as the release of the old seat', async (_variant, remove) => {
    const fixture = await prepare();
    const { workspaceId, subscriptionId } = fixture;
    const line = await alternativeLine(fixture);
    await choose(workspaceId, true, line);
    if (remove) await choose(workspaceId, true, null);
    const before = await seats(workspaceId);
    expect(before[1]).toMatchObject({ line, from: today, until: remove ? today : null });
    expect((await record(subscriptionId)).status).toBe(201);
    expect(await seats(workspaceId)).toEqual(before);
  });

  async function otherWorkspace(fixture: Awaited<ReturnType<typeof prepare>>) {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, 'Destination', 'destination', $4, now())`,
      [id, fixture.world.organizationId, fixture.vendorId, h.it1.employeeId],
    );
    return id;
  }

  async function move(subscriptionId: string, workspaceId: string) {
    return request(h.server())
      .post(`/api/v1/subscriptions/${subscriptionId}/workspace-change`)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: await h.subscriptionVersionOf(subscriptionId),
        workspaceId,
      })
      .expect(200);
  }

  it.each([
    ['e', 'workspace'],
    ['n', 'removed'],
  ] as const)('VD-41(%s) excludes history outside the expiry and workspace conditions', async (_variant, change) => {
    const fixture = await prepare();
    if (change === 'workspace') {
      const destination = await otherWorkspace(fixture);
      await h.ctx.sql.query('UPDATE subscriptions SET workspace_id = $2 WHERE id = $1', [
        fixture.subscriptionId,
        destination,
      ]);
    } else {
      await h.ctx.sql.query("UPDATE subscription_lines SET closed_reason = 'REMOVED' WHERE id = $1", [fixture.lineId]);
    }
    expect(h.dataOf(await h.adjustment(fixture.subscriptionId).expect(200))).toMatchObject({
      adjustment: { seatsNeeded: { emergencySeats: 0 } },
    });
    if (change === 'workspace') expect((await record(fixture.subscriptionId)).status).toBe(201);
    expect(await seats(fixture.workspaceId)).toHaveLength(1);
  });

  it('VD-41(m) includes the expired reservation in the monthly renewal target', async () => {
    const fixture = await prepare('2027-12-31', 'MONTHLY');
    const outcome = await record(fixture.subscriptionId, '2027-12-31', 3, true);
    expect([outcome.status, outcome.status === 201 ? 'created' : h.detailsOf(outcome)]).toEqual([201, 'created']);
    expect((await seats(fixture.workspaceId)).slice(1)).toEqual([
      expect.objectContaining({ from: '2027-12-31', until: null }),
    ]);
  });

  it('VD-41(o) retains the release mark when an expired subscription moves away and back', async () => {
    const fixture = await prepare();
    const { workspaceId, subscriptionId, lineId } = fixture;
    const destination = await otherWorkspace(fixture);
    await move(subscriptionId, destination);
    await choose(workspaceId, true, null);
    await move(subscriptionId, workspaceId);
    expect((await seats(workspaceId)).slice(1)).toEqual([
      expect.objectContaining({ line: lineId, from: first, until: first, reason: 'WORKSPACE_CHANGED' }),
    ]);
    expect((await record(subscriptionId)).status).toBe(201);
    expect((await seats(workspaceId)).every((seat) => seat.until !== null)).toBe(true);
  });

  it('VD-41(p) disregards an older empty interval even if its business date is later', async () => {
    const fixture = await prepare();
    const { workspaceId, seatId, subscriptionId } = fixture;
    const line = await alternativeLine(fixture);
    await h.ctx.sql.query(
      `INSERT INTO workspace_emergency_seats
        (organization_id, workspace_id, subscription_line_id, subscription_id, plan_id,
         valid_from, valid_until, end_reason, ended_at, created_at)
       SELECT l.organization_id, l.workspace_id, l.id, l.subscription_id, l.plan_id,
              DATE '2028-02-01', DATE '2028-02-01', 'TURNED_OFF', now(), e.created_at - interval '1 second'
       FROM subscription_lines l, workspace_emergency_seats e WHERE l.id = $1 AND e.id = $2`,
      [line, seatId],
    );
    expect((await record(subscriptionId)).status).toBe(201);
    expect((await seats(workspaceId)).filter((seat) => seat.until === null)).toEqual([
      expect.objectContaining({ from: first }),
    ]);
  });

  it('VD-41(q) leaves a dropped, resumable interval out of the old period need after recording', async () => {
    const fixture = await prepare('2027-12-31', 'ANNUAL', true, true);
    const { workspaceId, subscriptionId, lineId, world, vendorId, planId } = fixture;
    const retainedPlan = await world.plan(vendorId, 'Retained plan');
    const retainedLine = await world.line(subscriptionId, workspaceId, retainedPlan, { ledgerOpenedOn: '2027-01-01' });
    await world.adjust(retainedLine, '2027-01-01', 2);
    await h.ctx.sql.query("UPDATE license_assignments SET valid_until = '2027-12-31' WHERE subscription_id = $1", [
      subscriptionId,
    ]);
    const facts = h.ctx.app.get(CatalogApi);
    const count = async () =>
      (await facts.emergencySeatsToCarry([subscriptionId])).get(`${subscriptionId}:${planId}`) ?? 0;
    expect(await count()).toBe(1);
    const before = await seats(workspaceId);
    await h
      .propose({
        subscriptionId,
        choice: 'REDUCE',
        lines: [
          { subscriptionLineId: lineId, quantity: 0 },
          { subscriptionLineId: retainedLine, quantity: 2 },
        ],
        outcome: 'AS_DECIDED',
        nextPeriod: {
          billingCycle: 'ANNUAL',
          startDate: first,
          endDate: '2028-12-31',
          noticeDeadline: '2028-12-01',
          autoRenew: false,
          allowsMidTermReduction: false,
          lines: [
            { subscriptionLineId: lineId, quantity: 0 },
            { subscriptionLineId: retainedLine, quantity: 2, monthlyUnitPrice: { amount: '310000', currency: 'VND' } },
          ],
        },
      })
      .expect((response) => {
        if (response.status !== 201) throw new Error(JSON.stringify(response.body));
      });
    expect(await seats(workspaceId)).toEqual(before);
    expect(await count()).toBe(0);
  });

  async function overlap<T, U>(
    subscriptionId: string,
    firstLock: 'writer' | 'expiry' | 'period',
    begin: () => Promise<T>,
    follow: () => Promise<U>,
  ): Promise<[T, U]> {
    let acquired!: (pid: number) => void;
    const holding = new Promise<number>((resolve) => {
      acquired = resolve;
    });
    let resume!: () => void;
    const release = new Promise<void>((resolve) => {
      resume = resolve;
    });
    let paused = false;
    const pause = async (tx: DbTx) => {
      if (paused) return;
      paused = true;
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      acquired(pid);
      await release;
    };
    if (firstLock === 'writer') {
      const repo = h.ctx.app.get(EmergencySeatRepo);
      const lock = repo.lockChain.bind(repo);
      jest.spyOn(repo, 'lockChain').mockImplementation(async (tx, periods, lines) => {
        await lock(tx, periods, lines);
        if (periods.includes(subscriptionId)) await pause(tx);
      });
    } else if (firstLock === 'expiry') {
      const periods = h.ctx.app.get(SubscriptionPeriodApi);
      const close = periods.closeExpiredLines.bind(periods);
      jest.spyOn(periods, 'closeExpiredLines').mockImplementation(async (tx, id, closedOn) => {
        if (id === subscriptionId) await pause(tx);
        await close(tx, id, closedOn);
      });
    } else {
      const repo = h.ctx.app.get(SubscriptionRepo);
      const lock = repo.lock.bind(repo);
      jest.spyOn(repo, 'lock').mockImplementation(async (tx, id) => {
        const period = await lock(tx, id);
        if (id === subscriptionId) await pause(tx);
        return period;
      });
    }
    const starting = begin();
    let following: Promise<U> | undefined;
    try {
      const pid = await Promise.race([
        holding,
        starting.then(() => {
          throw new Error('The first operation finished without locking the source period');
        }),
      ]);
      following = follow();
      void following.catch(() => undefined);
      await waitForLockShape(
        h.ctx.sql,
        [pid],
        null,
        (wait) => wait.blockedBy.includes(pid),
        Date.now() + 5_000,
        'source period lock',
      );
    } finally {
      resume();
      await Promise.allSettled(following ? [starting, following] : [starting]);
    }
    return [await starting, await following];
  }

  it('VD-49 keeps the release when turning off a seat waits for period expiry', async () => {
    const { workspaceId, subscriptionId, lineId } = await prepare('2027-12-31', 'ANNUAL', false);
    const [sweep] = await overlap(
      subscriptionId,
      'expiry',
      () => h.sweepOn(today),
      () => choose(workspaceId, false),
    );
    expect(sweep.failed).toBe(0);
    await choose(workspaceId, true);
    expect((await record(subscriptionId)).status).toBe(201);

    expect(await seats(workspaceId)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ line: lineId, from: first, until: first, reason: 'TURNED_OFF' }),
      ]),
    );
    const { rows } = await h.ctx.sql.query(
      `SELECT e.id FROM workspace_emergency_seats e JOIN subscriptions next ON next.id = e.subscription_id
        WHERE next.renewed_from_id = $1`,
      [subscriptionId],
    );
    expect(rows).toEqual([]);
  });

  const races = (['i', 'ii', 'iii', 'iv', 'v'] as const).flatMap((part) =>
    (['renewal', 'competing operation'] as const).map((firstOperation) => [part, firstOperation] as const),
  );
  it.each(races)('VD-41b(%s) serializes the source period with %s first', async (part, firstOperation) => {
    const fixture = await prepare('2027-12-31', 'ANNUAL', part !== 'iv');
    const { workspaceId, subscriptionId, seatId, planId } = fixture;
    const target = part === 'ii' ? await alternativeLine(fixture) : null;
    const destination = part === 'v' ? await otherWorkspace(fixture) : null;
    const renewalFirst = firstOperation === 'renewal';
    const tag = renewalFirst ? 'renewal' : 'profile';
    const secondAdmin =
      part === 'iii'
        ? await buildActivatedAccount(h.ctx, h.seed, {
            code: `VD41B-${tag}`,
            email: `vd41b-${tag}@acme.vn`,
            role: 'IT_ADMIN',
          })
        : null;
    const competing = async () => {
      if (part === 'i') {
        await choose(workspaceId, false);
        return;
      }
      if (target) {
        await choose(workspaceId, true, target);
        return;
      }
      if (secondAdmin) {
        await request(h.server())
          .put(`/api/v1/plans/${planId}/workspace-profile`)
          .set(h.as(h.it1))
          .send({
            primaryOwnerEmployeeId: h.it1.employeeId,
            members: [
              { employeeId: h.it1.employeeId, role: 'OWNER' },
              { employeeId: secondAdmin.employeeId, role: 'ADMIN' },
            ],
          })
          .expect(200);
        return;
      }
      if (destination) {
        await move(subscriptionId, destination);
        return;
      }
      expect(await h.sweepOn(today)).toMatchObject({ failed: 0 });
    };
    const renewal = async () => {
      expect((await record(subscriptionId)).status).toBe(201);
    };
    await overlap(
      subscriptionId,
      renewalFirst || part === 'v' ? 'period' : part === 'iv' ? 'expiry' : 'writer',
      renewalFirst ? renewal : competing,
      renewalFirst ? competing : renewal,
    );
    const open = (await seats(workspaceId)).filter((seat) => seat.until === null);
    if (target) expect(open).toEqual([expect.objectContaining({ line: target })]);
    else if (part === 'iv' || (part === 'v' && renewalFirst)) {
      expect(open).toEqual([expect.objectContaining({ from: first })]);
    } else {
      expect(open).toEqual([]);
    }
    if (part === 'i' || part === 'iii') {
      const { rows } = await h.ctx.sql.query('SELECT emergency_occupies_seat FROM workspaces WHERE id = $1', [
        workspaceId,
      ]);
      expect(rows).toEqual([{ emergency_occupies_seat: part === 'iii' ? null : false }]);
    }
    if (part === 'iv') {
      const { rows } = await h.ctx.sql.query('SELECT code FROM in_app_notifications WHERE event_key = $1', [seatId]);
      expect(rows).toEqual(renewalFirst ? [] : [{ code: 'WORKSPACE_EMERGENCY_SEAT_ENDED' }]);
    }
  });
});
