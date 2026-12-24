import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { DbTx } from '../../../src/infrastructure/database/transaction-runner';
import { SeatLedgerApi } from '../../../src/modules/catalog/public/seat-ledger.api';
import { EmergencySeatRepo } from '../../../src/modules/catalog/workspace/emergency-seat/emergency-seat.repo';
import { AssignmentService } from '../../../src/modules/licensing/assignment/assignment.service';
import { JAN_01, JAN_10 } from '../../support/emergency-seat-db';
import { waitForLockShape } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RevocationHarness } from '../../support/revocation-harness';
import { carry } from '../../support/subscription-periods';
import { lineWorld } from '../../support/w3-lines-world';

const h = new RevocationHarness();
const NEXT = '2027-02-01';

describe('granting and reserving an emergency seat with a successor already recorded', () => {
  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  async function prepare(successorFirst: boolean, nextSeats: number, recorded = true, previousSeats = 4) {
    pretendBusinessToday(h.ctx.app, JAN_10);
    const world = await lineWorld(h.ctx.sql);
    const { vendorId, workspaceId } = await world.vendor('Emergency lock');
    const planId = await world.plan(vendorId, 'Emergency lock plan');
    const [lower, upper] = [randomUUID(), randomUUID()].sort();
    const previousId = await world.period(planId, workspaceId, {
      id: successorFirst ? upper : lower,
      quantity: previousSeats,
      startDate: JAN_01,
      endDate: '2027-01-31',
    });
    const previousLine = await world.line(previousId, workspaceId, planId, { ledgerOpenedOn: JAN_01 });
    await world.adjust(previousLine, JAN_01, previousSeats);
    for (const employee of [world.khoa, world.nam]) await world.seat(previousId, planId, employee, JAN_01);
    const nextId = successorFirst ? lower : upper;
    const addSuccessor = async () => {
      await h.ctx.sql.query(
        `UPDATE subscription_lines SET closed_on = '2027-01-31', closed_reason = 'RENEWED' WHERE id = $1`,
        [previousLine],
      );
      await world.period(planId, workspaceId, {
        id: nextId,
        quantity: nextSeats,
        startDate: NEXT,
        endDate: '2027-12-31',
        renewedFromId: previousId,
      });
      const line = await world.line(nextId, workspaceId, planId, {
        ledgerOpenedOn: NEXT,
        renewedFromLineId: previousLine,
      });
      await world.adjust(line, NEXT, nextSeats);
      await carry(h, previousId, nextId, NEXT);
      return line;
    };
    const nextLine = recorded ? await addSuccessor() : null;
    await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
      workspaceId,
      h.it1.employeeId,
    ]);
    await h.ctx.sql.query('UPDATE subscriptions SET responsible_it_admin_employee_id = $2 WHERE id = ANY($1::uuid[])', [
      [previousId, nextId],
      h.it1.employeeId,
    ]);
    return { workspaceId, previousId, previousLine, nextId, nextLine, planId, addSuccessor };
  }

  async function choose(fixture: Awaited<ReturnType<typeof prepare>>) {
    const { updatedAt } = h.dataOf<{ updatedAt: string }>(
      await request(h.server()).get(`/api/v1/workspaces/${fixture.workspaceId}`).set(h.as(h.it1)).expect(200),
    );
    return request(h.server())
      .patch(`/api/v1/workspaces/${fixture.workspaceId}`)
      .set(h.as(h.it1))
      .send({
        expectedUpdatedAt: updatedAt,
        emergencyAccount: {
          identity: 'backup@co',
          occupiesSeat: true,
          holderEmployeeId: h.it1.employeeId,
          lastReviewedOn: JAN_10,
          subscriptionLineId: fixture.previousLine,
        },
      });
  }

  function holdFirst(first: 'grant' | 'patch') {
    let entered!: (pid: number) => void;
    let release!: () => void;
    const holding = new Promise<number>((resolve) => {
      entered = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pause = async (tx: DbTx) => {
      const [backend] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      entered(backend.pid);
      await proceed;
    };
    if (first === 'grant') {
      const service = h.ctx.app.get(AssignmentService);
      const original = service.lockForwardPeriods.bind(service);
      jest.spyOn(service, 'lockForwardPeriods').mockImplementationOnce(async (tx, id) => {
        await original(tx, id);
        await pause(tx);
      });
    } else {
      const repo = h.ctx.app.get(EmergencySeatRepo);
      const original = repo.lockChain.bind(repo);
      jest.spyOn(repo, 'lockChain').mockImplementationOnce(async (tx, periods, lines) => {
        await original(tx, periods, lines);
        await pause(tx);
      });
    }
    return { holding, release };
  }

  async function grantRequest(planId: string) {
    const employeeId = await h.person(`E-${randomUUID().slice(0, 8)}`);
    const requestId = h.gate.answer({
      status: 'GRANTABLE',
      seat: 'PERSONAL',
      employeeId,
      planId,
      departmentId: h.seed.departmentId,
      expectedEndDate: '2027-03-01',
      termMonths: 2,
      termBound: true,
    });
    return { employeeId, requestId };
  }

  it('VD-2(a) refuses an HTTP grant when the one remaining seat is reserved', async () => {
    const fixture = await prepare(false, 3, false, 3);
    expect((await choose(fixture)).status).toBe(200);
    const { requestId, employeeId } = await grantRequest(fixture.planId);
    const response = await h.grant({ requestId, subscriptionId: fixture.previousId }).expect(409);
    expect(h.codeOf(response)).toBe('LICENSE_ASSIGNMENT.SEAT_CAPACITY');
    expect(
      (await h.ctx.sql.query('SELECT id FROM license_assignments WHERE employee_id = $1', [employeeId])).rows,
    ).toEqual([]);
  });

  it.each(['grant', 'patch'] as const)(
    'VD-23(a) lets only one writer take the last seat with %s first',
    async (first) => {
      const fixture = await prepare(false, 3, false, 3);
      const { requestId } = await grantRequest(fixture.planId);
      const { holding, release } = holdFirst(first);
      const grant = async () => h.grant({ requestId, subscriptionId: fixture.previousId });
      const patch = () => choose(fixture);
      const firstJob = first === 'grant' ? grant() : patch();
      let secondJob: ReturnType<typeof patch> | undefined;
      try {
        const pid = await Promise.race([
          holding,
          firstJob.then(() => {
            throw new Error('The first writer finished before locking the period');
          }),
        ]);
        secondJob = first === 'grant' ? patch() : grant();
        void secondJob.catch(() => undefined);
        await waitForLockShape(h.ctx.sql, [], null, (row) => row.blockedBy.includes(pid), Date.now() + 4000, first);
      } finally {
        release();
        await Promise.allSettled(secondJob ? [firstJob, secondJob] : [firstJob]);
      }
      const [winner, refused] = await Promise.all([firstJob, secondJob!]);
      expect(winner.status).toBe(first === 'grant' ? 201 : 200);
      expect(refused.status).toBe(409);
      expect(h.codeOf(refused)).toBe(
        first === 'grant' ? 'WORKSPACE.EMERGENCY_LINE_FULL' : 'LICENSE_ASSIGNMENT.SEAT_CAPACITY',
      );
      const { rows } = await h.ctx.sql.query(
        `SELECT (SELECT count(*) FROM license_assignments WHERE subscription_id = $1)::int AS rights,
              (SELECT count(*) FROM workspace_emergency_seats WHERE subscription_id = $1)::int AS reservations`,
        [fixture.previousId],
      );
      expect(rows).toEqual(first === 'grant' ? [{ rights: 3, reservations: 0 }] : [{ rights: 2, reservations: 1 }]);
    },
  );

  it.each([
    ['a', 'grant', true],
    ['a', 'grant', false],
    ['a', 'patch', true],
    ['a', 'patch', false],
    ['b', 'grant', true],
    ['b', 'grant', false],
    ['b', 'patch', true],
    ['b', 'patch', false],
  ] as const)(
    'VD-34d(%s) serializes %s first with the successor sorting first by id set to %s',
    async (part, first, successorFirst) => {
      const buys = part === 'b';
      const fixture = await prepare(successorFirst, buys ? 2 : 4);
      const employeeId = await h.person(`E-${randomUUID().slice(0, 8)}`);
      const requestId = h.gate.answer(
        {
          status: 'GRANTABLE',
          seat: 'PERSONAL',
          employeeId,
          planId: fixture.planId,
          departmentId: h.seed.departmentId,
          expectedEndDate: '2027-03-01',
          termMonths: 2,
          termBound: true,
        },
        buys ? await h.realRequestId() : undefined,
      );
      const { holding, release } = holdFirst(first);
      const grant = async () => h.grant({ requestId, subscriptionId: fixture.previousId });
      const patch = () => choose(fixture);
      const firstJob = first === 'grant' ? grant() : patch();
      try {
        const pid = await Promise.race([
          holding,
          firstJob.then((response) => {
            throw new Error(`First request returned ${response.status} before holding the period locks`);
          }),
        ]);
        const secondJob = first === 'grant' ? patch() : grant();
        try {
          const wait = await waitForLockShape(
            h.ctx.sql,
            [],
            null,
            (row) => row.blockedBy.includes(pid),
            Date.now() + 4000,
            first,
          );
          const {
            rows: [backend],
          } = await h.ctx.sql.query<{ query: string }>(`SELECT query FROM pg_stat_activity WHERE pid = $1`, [wait.pid]);
          expect(backend.query).toMatch(/FROM "?subscriptions"?\s+WHERE[\s\S]+ORDER BY\s+"?id"?\s+FOR UPDATE/i);
        } finally {
          release();
          await secondJob;
        }
        const [firstResponse, secondResponse] = await Promise.all([firstJob, secondJob]);
        const [grantResponse, patchResponse] =
          first === 'grant' ? [firstResponse, secondResponse] : [secondResponse, firstResponse];
        expect({
          status: grantResponse.status,
          ...(grantResponse.status === 409 ? { code: h.codeOf(grantResponse) } : {}),
        }).toEqual({ status: 201 });
        expect(patchResponse.status).toBe(buys ? 409 : 200);
        if (buys) expect(h.codeOf(patchResponse)).toBe('WORKSPACE.EMERGENCY_LINE_FULL');
      } finally {
        release();
        await firstJob;
      }
      expect(
        (
          await h.ctx.sql.query(
            'SELECT subscription_id, source FROM license_assignments WHERE employee_id = $1 ORDER BY valid_from',
            [employeeId],
          )
        ).rows,
      ).toEqual([
        { subscription_id: fixture.previousId, source: 'REQUEST' },
        { subscription_id: fixture.nextId, source: 'RENEWAL_CARRY' },
      ]);
      expect(
        (
          await h.ctx.sql.query(
            'SELECT subscription_line_id FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_from',
            [fixture.workspaceId],
          )
        ).rows,
      ).toEqual(
        buys ? [] : [{ subscription_line_id: fixture.previousLine }, { subscription_line_id: fixture.nextLine }],
      );
      expect(
        (
          await h.ctx.sql.query(
            `SELECT subscription_line_id, delta FROM seat_changes WHERE subscription_line_id = ANY($1::uuid[]) AND reason = 'TOP_UP'`,
            [[fixture.previousLine, fixture.nextLine]],
          )
        ).rows,
      ).toEqual(buys ? [{ subscription_line_id: fixture.nextLine, delta: 1 }] : []);
    },
  );

  it('VD-34d retries the grant when a successor is recorded between probing and locking the source period', async () => {
    const fixture = await prepare(true, 4, false);
    const { previousId, nextId, planId } = fixture;
    const employeeId = await h.person(`E-${randomUUID().slice(0, 8)}`);
    const requestId = h.gate.answer({
      status: 'GRANTABLE',
      seat: 'PERSONAL',
      employeeId,
      planId,
      departmentId: h.seed.departmentId,
      expectedEndDate: '2027-03-01',
      termMonths: 2,
      termBound: true,
    });
    const ledger = h.ctx.app.get(SeatLedgerApi);
    const acquire = ledger.lockPeriodsAndLines.bind(ledger);
    const locks = jest.spyOn(ledger, 'lockPeriodsAndLines').mockImplementationOnce(async (tx, ids, lines) => {
      expect(ids).toEqual([previousId]);
      await fixture.addSuccessor();
      return acquire(tx, ids, lines);
    });
    const response = await h.grant({ requestId, subscriptionId: previousId });
    expect(response.status).toBe(201);
    const attempts = locks.mock.calls;
    expect(attempts).toHaveLength(2);
    expect(attempts[1][0]).not.toBe(attempts[0][0]);
    expect([...attempts[1][1]].sort()).toEqual([previousId, nextId].sort());
    const { rows } = await h.ctx.sql.query(
      'SELECT subscription_id, source FROM license_assignments WHERE employee_id = $1 ORDER BY valid_from',
      [employeeId],
    );
    expect(rows).toEqual([
      { subscription_id: previousId, source: 'REQUEST' },
      { subscription_id: nextId, source: 'RENEWAL_CARRY' },
    ]);
  });
});
