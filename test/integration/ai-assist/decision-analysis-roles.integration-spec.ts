import { randomUUID } from 'node:crypto';
import { AiAnalysisHarness } from '../../support/ai-analysis-harness';

const h = new AiAnalysisHarness();

describe('decision analysis is scoped to the holder of the current step', () => {
  beforeAll(async () => h.start({ env: { AI_SERVICE_BASE_URL: '' } }), 240000);
  afterAll(async () => h.stop());

  it('reassigned-step: the old holder is denied and the new holder reads the same request', async () => {
    const start = await h.departmentWithHead('W5A-B7-Owner');
    const next = await h.departmentWithHead('W5A-B7-New');
    const planId = await h.plan('K5');
    const { id } = await h.sent(start.member, planId, { businessReason: 'Prepare reporting for a team project' });
    await h.analysis(id, start.head.account).expect(200);
    await h.analysis(id, start.member.account).expect(403);
    await h.analysis(randomUUID(), start.head.account).expect(404);

    await h.ctx.sql.query(
      `UPDATE access_request_steps SET assignee_employee_id = $2 WHERE request_id = $1 AND kind = 'NEED'`,
      [id, next.head.employeeId],
    );
    await h.analysis(id, start.head.account).expect(403);
    await h.analysis(id, next.head.account).expect(200);
  });
});
