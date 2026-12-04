import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { decisionDueOn } from '../../../src/modules/optimization/decision/decision-routing.policy';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { GhostSeatWorld } from '../../support/ghost-seat-world';

const w = new GhostSeatWorld();

describe('ghost seat recommendations during long leave', () => {
  beforeAll(async () => w.startWorld(), 240000);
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
});
