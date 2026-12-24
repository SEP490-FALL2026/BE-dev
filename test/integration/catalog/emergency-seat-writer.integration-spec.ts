import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { EmergencySeatRepo } from '../../../src/modules/catalog/workspace/emergency-seat/emergency-seat.repo';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { emergencySeatFixture, insertEmergencySeat, JAN_01, JAN_10, JAN_20 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

interface WorkspaceView {
  id: string;
  updatedAt: string;
  flags: string[];
  emergencyAccount: {
    seatState: string;
    subscriptionLine: { id: string; occupiedFrom: string; occupiedThrough: string | null } | null;
  } | null;
}

describe('emergency seat workspace writer', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const get = async (id: string) =>
    h.dataOf<WorkspaceView>(await request(h.server()).get(`/api/v1/workspaces/${id}`).set(h.as(h.it1)).expect(200));

  const account = (subscriptionLineId?: string | null, occupiesSeat = true) => ({
    identity: 'breakglass@co',
    holderEmployeeId: h.it1.employeeId,
    lastReviewedOn: JAN_10,
    occupiesSeat,
    ...(subscriptionLineId === undefined ? {} : { subscriptionLineId }),
  });

  async function setup(rights = 2, existingFlag = false) {
    pretendBusinessToday(h.ctx.app, JAN_10);
    const fixture = await emergencySeatFixture(h.ctx.sql, { rights });
    await h.ctx.sql.query(
      `UPDATE workspaces SET responsible_it_admin_employee_id = $2, emergency_holder_employee_id = $2,
              emergency_occupies_seat = $3 WHERE id = $1`,
      [fixture.workspaceId, h.it1.employeeId, existingFlag],
    );
    return fixture;
  }

  async function patch(id: string, body: object, expected: number | null = 200) {
    const { updatedAt } = await get(id);
    const response = request(h.server())
      .patch(`/api/v1/workspaces/${id}`)
      .set(h.as(h.it1))
      .send({ expectedUpdatedAt: updatedAt, ...body });
    return expected === null ? response : response.expect(expected);
  }

  async function intervals(workspaceId: string) {
    const { rows } = await h.ctx.sql.query<{ line: string; from: string; until: string | null; reason: string | null }>(
      `SELECT subscription_line_id AS line, valid_from::text AS "from", valid_until::text AS "until", end_reason AS reason
         FROM workspace_emergency_seats WHERE workspace_id = $1 ORDER BY valid_until NULLS LAST, valid_from`,
      [workspaceId],
    );
    return rows;
  }

  it('VD-4(a) refuses a line from another workspace at the workspace API', async () => {
    const fixture = await setup();
    const other = await setup();
    const response = await patch(fixture.workspaceId, { emergencyAccount: account(other.lineId) }, 422);
    expect(h.codeOf(response)).toBe('WORKSPACE.EMERGENCY_LINE_NOT_SERVING');
    expect(await intervals(fixture.workspaceId)).toEqual([]);
  });

  it.each([
    ['e', 'missing', true, 404, 'WORKSPACE.EMERGENCY_LINE_NOT_FOUND'],
    ['f', 'existing', false, 422, 'WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT'],
  ] as const)('VD-4(%s) rejects an invalid line selection', async (_part, line, occupiesSeat, status, code) => {
    const fixture = await setup();
    const lineId = line === 'missing' ? randomUUID() : fixture.lineId;
    const response = await patch(fixture.workspaceId, { emergencyAccount: account(lineId, occupiesSeat) }, status);
    expect(h.codeOf(response)).toBe(code);
    expect(await intervals(fixture.workspaceId)).toEqual([]);
  });

  it.each([
    ['1', false],
    ['1b', true],
  ] as const)('VD-%s opens a seat on the selected line', async (_id, existingFlag) => {
    const fixture = await setup(2, existingFlag);
    const response = await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
    expect(h.dataOf<WorkspaceView>(response).emergencyAccount).toMatchObject({
      seatState: 'OCCUPYING',
      subscriptionLine: { id: fixture.lineId, occupiedFrom: JAN_10, occupiedThrough: null },
    });
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: null, reason: null },
    ]);
  });

  it.each([
    ['3(a)', 3, false],
    ['28b', 2, true],
  ] as const)('VD-%s refuses when any day would exceed capacity', async (_id, rights, futureDrop) => {
    const fixture = await setup(rights);
    if (futureDrop) await fixture.world.adjust(fixture.lineId, JAN_20, -1);
    const insert = jest.spyOn(h.ctx.app.get(EmergencySeatRepo), 'insert');
    const response = await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) }, 409);
    expect(h.codeOf(response)).toBe('WORKSPACE.EMERGENCY_LINE_FULL');
    expect(insert.mock.calls.length).toBe(0);
    expect(await intervals(fixture.workspaceId)).toEqual([]);
  });

  it('VD-45 keeps the same open interval when an overdue line is selected again', async () => {
    const fixture = await setup();
    await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
    pretendBusinessToday(h.ctx.app, '2028-01-05');

    const response = await patch(fixture.workspaceId, {
      emergencyAccount: { ...account(fixture.lineId), identity: 'updated-breakglass@co' },
    });
    expect(h.dataOf(response)).toMatchObject({ emergencyAccount: { identity: 'updated-breakglass@co' } });
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: null, reason: null },
    ]);
  });

  it('VD-5 replaces the chosen line and leaves an empty interval on the old line', async () => {
    const fixture = await setup();
    const planId = await fixture.world.plan(fixture.vendorId, 'Replacement plan');
    const lineId = await fixture.world.line(fixture.subscriptionId, fixture.workspaceId, planId, {
      ledgerOpenedOn: JAN_01,
    });
    await fixture.world.adjust(lineId, JAN_01, 2);
    await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
    await patch(fixture.workspaceId, { emergencyAccount: account(lineId) });
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: JAN_10, reason: 'LINE_CHANGED' },
      { line: lineId, from: JAN_10, until: null, reason: null },
    ]);
  });

  it('VD-46(f) records the previous and new emergency lines in the workspace audit', async () => {
    const { world, vendorId, subscriptionId, workspaceId, lineId } = await setup();
    const replacement = await world.plan(vendorId, 'Replacement plan');
    const replacementLine = await world.line(subscriptionId, workspaceId, replacement, { ledgerOpenedOn: JAN_01 });
    await world.adjust(replacementLine, JAN_01, 2);
    await patch(workspaceId, { emergencyAccount: account(lineId) });
    await patch(workspaceId, { emergencyAccount: account(replacementLine) });

    const { rows } = await h.ctx.sql.query(
      `SELECT "before"->>'emergencySeatLineId' AS "beforeLine", "after"->>'emergencySeatLineId' AS "afterLine"
       FROM audit_events WHERE action = 'WORKSPACE.UPDATED' AND resource_id = $1
         AND "before"->>'emergencySeatLineId' IS NOT NULL`,
      [workspaceId],
    );
    expect(rows).toEqual([{ beforeLine: lineId, afterLine: replacementLine }]);
  });

  it.each([
    ['a', false, undefined, 'TURNED_OFF', 'NOT_OCCUPYING'],
    ['b', false, null, 'ACCOUNT_REMOVED', null],
    ['c', true, null, 'TURNED_OFF', 'LINE_NOT_CHOSEN'],
  ] as const)(
    'VD-6(%s) ends the reservation on the business date',
    async (part, occupiesSeat, selected, reason, seatState) => {
      const fixture = await setup();
      await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
      pretendBusinessToday(h.ctx.app, JAN_20);
      const response = await patch(fixture.workspaceId, {
        emergencyAccount: part === 'b' ? null : account(selected, occupiesSeat),
      });
      expect(h.dataOf<WorkspaceView>(response).emergencyAccount?.seatState ?? null).toBe(seatState);
      expect(await intervals(fixture.workspaceId)).toEqual([
        { line: fixture.lineId, from: JAN_10, until: JAN_20, reason },
      ]);
    },
  );

  it('VD-7 keeps the reservation when only the account identity changes', async () => {
    const fixture = await setup();
    await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
    await patch(fixture.workspaceId, { emergencyAccount: { ...account(), identity: 'new-emergency@co' } });
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: null, reason: null },
    ]);
  });

  it.each(['b', 'c'] as const)(
    'VD-21(%s) flags an emergency holder who can no longer act as IT Admin',
    async (part) => {
      const fixture = await setup(2, true);
      const holder = await buildActivatedAccount(h.ctx, h.seed, {
        code: `E-VD21-${part}`,
        email: `vd21-${part}@acme.vn`,
        role: 'IT_ADMIN',
      });
      await h.ctx.sql.query('UPDATE workspaces SET emergency_holder_employee_id = $2 WHERE id = $1', [
        fixture.workspaceId,
        holder.employeeId,
      ]);
      await insertEmergencySeat(h.ctx.sql, fixture);
      const before = await intervals(fixture.workspaceId);
      expect((await get(fixture.workspaceId)).flags).not.toContain('EMERGENCY_HOLDER_NOT_WORKING');

      if (part === 'b') {
        await h.ctx.sql.query(
          `UPDATE role_grants SET revoked_at = now() WHERE app_user_id = $1 AND role = 'IT_ADMIN'`,
          [holder.appUserId],
        );
      } else {
        await h.ctx.sql.query(`UPDATE app_users SET status = 'LOCKED' WHERE id = $1`, [holder.appUserId]);
      }

      expect((await get(fixture.workspaceId)).flags).toContain('EMERGENCY_HOLDER_NOT_WORKING');
      expect(await intervals(fixture.workspaceId)).toEqual(before);
      expect(
        (await h.ctx.sql.query('SELECT id FROM offboarding_cases WHERE employee_id = $1', [holder.employeeId])).rows,
      ).toEqual([]);
    },
  );

  it('VD-8 and VD-1b select the line after PUT, retain the seat on later PUTs, and release it on omission', async () => {
    const fixture = await setup();
    const secondAdmin = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'E-VD8',
      email: 'vd8@acme.vn',
      role: 'IT_ADMIN',
    });
    const profile = {
      primaryOwnerEmployeeId: h.it1.employeeId,
      members: [
        { employeeId: h.it1.employeeId, role: 'OWNER' },
        { employeeId: secondAdmin.employeeId, role: 'ADMIN' },
      ],
    };
    const put = (body: object) =>
      request(h.server())
        .put(`/api/v1/plans/${fixture.planId}/workspace-profile`)
        .set(h.as(h.it1))
        .send(body)
        .expect(200);

    await put({ ...profile, emergencyAccount: account() });
    expect((await get(fixture.workspaceId)).emergencyAccount).toMatchObject({ seatState: 'LINE_NOT_CHOSEN' });
    const selected = await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
    expect(h.dataOf<WorkspaceView>(selected).emergencyAccount).toMatchObject({
      seatState: 'OCCUPYING',
      subscriptionLine: { id: fixture.lineId },
    });
    const changed = { ...profile, emergencyAccount: { ...account(), identity: 'updated-backup@co' } };
    await put(changed);
    await put(changed);
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: null, reason: null },
    ]);

    await put(profile);

    expect((await get(fixture.workspaceId)).emergencyAccount).toBeNull();
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: JAN_10, reason: 'ACCOUNT_REMOVED' },
    ]);
  });

  it('VD-12 releases the seat immediately when it is selected and switched off the same day', async () => {
    const fixture = await setup();
    await h.ctx.sql.query('UPDATE license_assignments SET granted_on = valid_from WHERE subscription_id = $1', [
      fixture.subscriptionId,
    ]);
    await patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) });
    await patch(fixture.workspaceId, { emergencyAccount: account(undefined, false) });

    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: JAN_10, reason: 'TURNED_OFF' },
    ]);
    const facts = h.ctx.app.get(SharedPoolLineFactsService);
    expect(await facts.linesOfMonth(JAN_01, fixture.subscriptionId)).toEqual([
      expect.objectContaining({ emergencySeatMinor: 0n }),
    ]);
    expect(h.dataOf(await h.seatUsage(fixture.subscriptionId).expect(200))).toMatchObject({ occupied: 2, free: 1 });
  });

  it('VD-23(b) serializes selection and a reduction of the last available seat', async () => {
    const fixture = await setup();
    const [selection, reduction] = await Promise.allSettled([
      patch(fixture.workspaceId, { emergencyAccount: account(fixture.lineId) }, null),
      fixture.world.adjust(fixture.lineId, JAN_10, -1),
    ]);
    if (selection.status === 'rejected') throw selection.reason;
    if (reduction.status === 'fulfilled') {
      expect(selection.value.status).toBe(409);
      expect(h.codeOf(selection.value)).toBe('WORKSPACE.EMERGENCY_LINE_FULL');
      expect(await intervals(fixture.workspaceId)).toEqual([]);
    } else {
      expect(selection.value.status).toBe(200);
      expect(reduction.reason).toMatchObject({ code: '23514', constraint: 'seat_changes_below_occupancy' });
      expect(await intervals(fixture.workspaceId)).toHaveLength(1);
    }
    expect(h.dataOf(await h.seatUsage(fixture.subscriptionId).expect(200))).toMatchObject({ free: 0 });
  });

  it('VD-22 reads the pre-existing flag as a missing line and keeps ordinary availability', async () => {
    const fixture = await setup(2, true);
    const view = await get(fixture.workspaceId);
    expect(view.flags).toContain('EMERGENCY_LINE_NOT_CHOSEN');
    expect(view.emergencyAccount).toMatchObject({ seatState: 'LINE_NOT_CHOSEN', subscriptionLine: null });
    expect(h.dataOf(await h.seatUsage(fixture.subscriptionId).expect(200))).toMatchObject({ free: 1 });
  });

  it('VD-39 returns all five workspace flags and applies both new filters before pagination', async () => {
    const { workspaceId, vendorId, world } = await setup(2, true);
    const secondAdmin = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'E-VD39',
      email: 'vd39@acme.vn',
      role: 'IT_ADMIN',
    });
    const w0 = randomUUID();
    const w1 = randomUUID();
    for (const [id, name] of [
      [w0, 'A'],
      [w1, 'C'],
    ] as const) {
      await h.ctx.sql.query(
        `INSERT INTO workspaces (id, organization_id, vendor_id, name, normalized_name, responsible_it_admin_employee_id,
                                 owner_account_email, updated_at)
         VALUES ($1, $2, $3, $4, lower($4), $5, 'vd39-owner@acme.vn', now())`,
        [id, world.organizationId, vendorId, name, h.it1.employeeId],
      );
      await h.ctx.sql.query(
        `INSERT INTO workspace_admins (workspace_id, employee_id, role) VALUES ($1, $2, 'OWNER'), ($1, $3, 'ADMIN')`,
        [id, h.it1.employeeId, secondAdmin.employeeId],
      );
    }
    await h.ctx.sql.query(
      `UPDATE workspaces SET name = 'B', normalized_name = 'b', responsible_it_admin_employee_id = NULL,
                            emergency_holder_employee_id = $2 WHERE id = $1`,
      [workspaceId, h.employee.employeeId],
    );
    await h.ctx.sql.query(
      `UPDATE workspaces SET emergency_identity = 'backup@co', emergency_occupies_seat = true,
                            emergency_holder_employee_id = $2, emergency_last_reviewed_on = $3 WHERE id = $1`,
      [w1, h.it1.employeeId, JAN_10],
    );
    const list = async (flag?: string) =>
      h.dataOf<{ items: WorkspaceView[]; pagination: { totalItems: number } }>(
        await request(h.server())
          .get('/api/v1/workspaces')
          .query({ vendorId, page: 1, pageSize: flag ? 1 : 3, ...(flag ? { flag } : {}) })
          .set(h.as(h.it1))
          .expect(200),
      );
    const five = [
      'ADMINS_BELOW_MINIMUM',
      'NO_OWNER_EMAIL',
      'NO_RESPONSIBLE',
      'EMERGENCY_LINE_NOT_CHOSEN',
      'EMERGENCY_HOLDER_NOT_WORKING',
    ];

    expect((await get(workspaceId)).flags).toEqual(five);
    expect((await list()).items.map((entry) => [entry.id, entry.flags])).toEqual([
      [w0, []],
      [workspaceId, five],
      [w1, ['EMERGENCY_LINE_NOT_CHOSEN']],
    ]);
    for (const [flag, totalItems] of [
      ['EMERGENCY_LINE_NOT_CHOSEN', 2],
      ['EMERGENCY_HOLDER_NOT_WORKING', 1],
    ] as const) {
      const page = await list(flag);
      expect(page.items.map((item) => item.id)).toEqual([workspaceId]);
      expect(page.pagination.totalItems).toBe(totalItems);
    }
  });

  it('retains stale-version rejection before changing the seat', async () => {
    const fixture = await setup(2, true);
    await insertEmergencySeat(h.ctx.sql, fixture);
    const response = await request(h.server())
      .patch(`/api/v1/workspaces/${fixture.workspaceId}`)
      .set(h.as(h.it1))
      .send({ expectedUpdatedAt: '2000-01-01T00:00:00.000Z', emergencyAccount: account(randomUUID()) })
      .expect(409);
    expect(h.codeOf(response)).toBe('WORKSPACE.STALE');
    expect(await intervals(fixture.workspaceId)).toEqual([
      { line: fixture.lineId, from: JAN_10, until: null, reason: null },
    ]);
  });
});
