import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { decisionDueOn } from '../../../src/modules/optimization/decision/decision-routing.policy';
import { InternalRulesService } from '../../../src/modules/optimization/internal-rules/internal-rules.service';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { PersonnelApi } from '../../../src/modules/personnel/public/personnel.api';
import { GhostSeatWorld } from '../../support/ghost-seat-world';
import { pretendBusinessToday } from '../../support/pretend-today';

const w = new GhostSeatWorld();

describe('ghost seat recommendations during long leave', () => {
  beforeAll(async () => w.startWorld(), 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => w.stop());

  it('refuses a decision during leave and routes the recommendation with a new deadline after return', async () => {
    const department = await w.headedDepartment('P-LVP');
    const seat = await w.seatIn('E-LVP', department.departmentId);
    const today = w.today();
    const recommendationId = await w.seedRecommendation({
      group: 'G4',
      state: 'AWAITING_DECISION',
      tier: 'REVIEW',
      assignmentId: seat.assignmentId,
      deciderDepartmentId: department.departmentId,
      decisionDueOn: addDays(today, 2),
    });
    await w.ctx.sql.query(
      `INSERT INTO employee_leaves (id, organization_id, employee_id, started_on, approved_return_on, status, grounds_type,
                                    grounds_reference, grounds_issuer, grounds_issued_on, started_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, $3::date, $4::date, 'ACTIVE', 'T', 'leave-pause', 'I', $3::date, $5)`,
      [
        w.seed.organizationId,
        seat.employeeId,
        addDays(today, -10),
        addDays(today, 1),
        w.worldItAdmin.account.appUserId,
      ],
    );

    const refused = await request(w.server())
      .post('/api/v1/ghost-seat-decisions')
      .set(w.as(department.head))
      .send(
        w.checklists.withYes('5.4', {
          items: [{ recommendationId }],
          choice: 'KEEP',
          reason: 'Still needs this seat',
        }),
      );
    expect(refused.body).toMatchObject({
      error: { code: 'GHOST_SEAT.PAUSED', details: { items: [{ recommendationId, code: 'PAUSED' }] } },
    });
    expect(refused.status).toBe(409);
    expect((await w.ghostRows('id = $1', [recommendationId]))[0]).toMatchObject({
      state: 'PAUSED',
      pause_transfer_id: null,
    });

    const resumedAt = w.nextDay();
    const resumedOn = await w.ctx.app.get(OrganizationReadApi).businessToday(resumedAt);
    await w.ctx.sql.query(
      `UPDATE employee_leaves SET status = 'ENDED', ended_on = $2, end_kind = 'RETURNED' WHERE employee_id = $1`,
      [seat.employeeId, resumedOn],
    );
    expect(await w.followUp(resumedAt)).toMatchObject({ resumedFromLeave: 1 });
    expect((await w.ghostRows('id = $1', [recommendationId]))[0]).toMatchObject({
      state: 'AWAITING_DECISION',
      paused_at: null,
      decision_due_on: decisionDueOn(resumedOn, 5, new Set()),
    });
  });

  it('keeps a leave pause during handover until a G2 replaces it', async () => {
    const today = '2026-09-07';
    pretendBusinessToday(w.ctx.app, today);
    const first = await w.seatIn('E-LVP-HANDOVER-PAUSED', w.worldDepartment);
    const second = await w.seatIn('E-LVP-HANDOVER-OPEN', w.worldDepartment);
    const seed = (assignmentId: string) =>
      w.seedRecommendation({ group: 'G4', state: 'OPEN', tier: 'REVIEW', assignmentId });
    const paused = await seed(first.assignmentId);
    const ordinary = await seed(second.assignmentId);
    await w.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET state = 'PAUSED', paused_at = now(), paused_for_leave = true WHERE id = $1`,
      [paused],
    );
    jest.spyOn(w.ctx.app.get(PersonnelApi), 'getHandingOverCases').mockResolvedValue(
      [first, second].map(({ employeeId }) => ({
        employeeId,
        caseId: randomUUID(),
        lastWorkingDay: today,
        handoverDueOn: null,
      })),
    );

    const now = new Date(`${today}T04:00:00Z`);
    expect(await w.ctx.app.get(UsageRulesService).run(now)).toMatchObject({ status: 'COMPLETED' });
    expect((await w.ghostRows('id = $1', [paused]))[0]).toMatchObject({ state: 'PAUSED', close_reason: null });
    expect((await w.ghostRows('id = $1', [ordinary]))[0]).toMatchObject({
      state: 'CLOSED',
      close_reason: 'OUT_OF_SCOPE',
    });

    await w.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [first.employeeId]);
    expect(await w.ctx.app.get(InternalRulesService).runNow(now)).toMatchObject({ status: 'COMPLETED' });
    const rows = await w.ghostRows('employee_id = $1', [first.employeeId]);
    expect(rows.find((row) => row.id === paused)).toMatchObject({ state: 'CLOSED', close_reason: 'SUPERSEDED' });
    expect(rows.some((row) => row.group === 'G2')).toBe(true);
  });

  it('VD-J4: immediately supersedes leave-paused G3/G4 with G2 when offboarding marks LEFT, before hourly scan runs', async () => {
    const today = '2026-09-08';
    pretendBusinessToday(w.ctx.app, today);
    const holder = await w.seatIn('E-VDJ4-LEFT', w.worldDepartment);
    const paused = await w.seedRecommendation({
      group: 'G4',
      state: 'OPEN',
      tier: 'REVIEW',
      assignmentId: holder.assignmentId,
    });
    await w.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET state = 'PAUSED', paused_at = now(), paused_for_leave = true WHERE id = $1`,
      [paused],
    );

    const created = await request(w.server())
      .post('/api/v1/offboarding-cases')
      .set('Authorization', `Bearer ${w.admin}`)
      .send({
        employeeId: holder.employeeId,
        accessBlockMode: 'WITH_LAST_DAY',
        lastWorkingDay: today,
        groundsNote: 'Leave-to-left offboarding for VD-J4',
      })
      .expect(201);
    const caseId = w.dataOf<{ id: string }>(created).id;
    await request(w.server())
      .post(`/api/v1/offboarding-cases/${caseId}/departure`)
      .set('Authorization', `Bearer ${w.admin}`)
      .send({})
      .expect(200);

    // BEFORE running hourly InternalRulesService scan: paused must already be CLOSED/SUPERSEDED -> new G2.
    const beforeScan = await w.ctx.sql.query<{
      id: string;
      group: string;
      state: string;
      close_reason: string | null;
      superseded_by_id: string | null;
    }>(
      `SELECT id, "group"::text AS "group", state::text AS state, close_reason::text AS close_reason, superseded_by_id
         FROM ghost_seat_recommendations WHERE employee_id = $1`,
      [holder.employeeId],
    );
    const oldRow = beforeScan.rows.find((row) => row.id === paused);
    const g2Rows = beforeScan.rows.filter((row) => row.group === 'G2');
    expect(g2Rows).toHaveLength(1);
    expect(oldRow).toMatchObject({ state: 'CLOSED', close_reason: 'SUPERSEDED', superseded_by_id: g2Rows[0].id });

    // Running hourly scan afterward must not create another G2.
    await w.ctx.app.get(InternalRulesService).runNow(new Date(`${today}T04:00:00Z`));
    const afterScan = await w.ghostRows('employee_id = $1', [holder.employeeId]);
    expect(afterScan.filter((row) => row.group === 'G2')).toHaveLength(1);
  });

  it('VD-J4b: supersedes leave-paused G4 by chainRootId when the holder seat was carried over via RENEWAL_CARRY', async () => {
    const today = '2026-09-09';
    pretendBusinessToday(w.ctx.app, today);
    const holder = await w.seatIn('E-VDJ4B-LEFT', w.worldDepartment);
    const paused = await w.seedRecommendation({
      group: 'G4',
      state: 'OPEN',
      tier: 'REVIEW',
      assignmentId: holder.assignmentId,
    });
    await w.ctx.sql.query(
      `UPDATE ghost_seat_recommendations SET state = 'PAUSED', paused_at = now(), paused_for_leave = true WHERE id = $1`,
      [paused],
    );
    await w.ctx.sql.query(`UPDATE license_assignments SET valid_until = valid_from + 1 WHERE id = $1`, [
      holder.assignmentId,
    ]);
    await w.ctx.sql.query(
      `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
         normalized_account_identifier, valid_from, valid_from_basis, predecessor_id, owning_department_id, created_by_app_user_id)
       SELECT gen_random_uuid(), organization_id, kind, 'RENEWAL_CARRY', plan_id, subscription_id, employee_id, account_identifier,
              normalized_account_identifier, valid_from + 1, 'RECORDED', id, owning_department_id, created_by_app_user_id
         FROM license_assignments WHERE id = $1`,
      [holder.assignmentId],
    );

    const created = await request(w.server())
      .post('/api/v1/offboarding-cases')
      .set('Authorization', `Bearer ${w.admin}`)
      .send({
        employeeId: holder.employeeId,
        accessBlockMode: 'WITH_LAST_DAY',
        lastWorkingDay: today,
        groundsNote: 'Leave-to-left renewed seat offboarding for VD-J4b',
      })
      .expect(201);
    const caseId = w.dataOf<{ id: string }>(created).id;
    await request(w.server())
      .post(`/api/v1/offboarding-cases/${caseId}/departure`)
      .set('Authorization', `Bearer ${w.admin}`)
      .send({})
      .expect(200);

    const beforeScan = await w.ctx.sql.query<{
      id: string;
      group: string;
      state: string;
      close_reason: string | null;
      superseded_by_id: string | null;
    }>(
      `SELECT id, "group"::text AS "group", state::text AS state, close_reason::text AS close_reason, superseded_by_id
         FROM ghost_seat_recommendations WHERE employee_id = $1`,
      [holder.employeeId],
    );
    const oldRow = beforeScan.rows.find((row) => row.id === paused);
    const g2Rows = beforeScan.rows.filter((row) => row.group === 'G2');
    expect(g2Rows).toHaveLength(1);
    expect(oldRow).toMatchObject({ state: 'CLOSED', close_reason: 'SUPERSEDED', superseded_by_id: g2Rows[0].id });
  });
});
