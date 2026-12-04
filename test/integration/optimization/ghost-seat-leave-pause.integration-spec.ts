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
          recommendationIds: [recommendationId],
          choice: 'KEEP',
          reason: 'Still needs this seat',
        }),
      )
      .expect(409);
    expect(refused.body).toMatchObject({
      error: { code: 'GHOST_SEAT.PAUSED', details: { items: [{ recommendationId, code: 'PAUSED' }] } },
    });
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
    jest
      .spyOn(w.ctx.app.get(PersonnelApi), 'getHandingOverCases')
      .mockResolvedValue(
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
});
