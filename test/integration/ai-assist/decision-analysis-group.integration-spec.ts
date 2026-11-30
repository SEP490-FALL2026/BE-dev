import { bodyOf } from '../../support/api-body';
import { AiAnalysisHarness } from '../../support/ai-analysis-harness';

const h = new AiAnalysisHarness();

describe('decision-analysis group lines', () => {
  beforeAll(async () => {
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0' } });
    await h.withApprover();
  }, 240000);
  afterAll(async () => h.stop());

  it('requires a named line, excludes outsiders, and pages the lines individually', async () => {
    const unit = await h.departmentWithHead('W5A-B13');
    const [one, two, three] = await h.colleagues(unit, 3);
    const planId = await h.planOf(await h.subscription(100));
    const group = h.dataOf<{ request: { id: string } }>(
      await h.submitGroup(h.groupBody(planId, [one, two]), one.account).expect(201),
    ).request.id;
    const head = unit.head.account;

    const missing = await h.analysis(group, head).expect(422);
    expect(bodyOf(missing).error.code).toBe('DECISION_ANALYSIS.EMPLOYEE_REQUIRED');
    await h.analysis(group, head).query({ employeeId: three.employeeId }).expect(404);
    const second = await h.analysis(group, head).query({ employeeId: two.employeeId }).expect(200);
    expect(h.dataOf<{ analysis: object }>(second).analysis).toMatchObject({
      requestId: group,
      employeeId: two.employeeId,
    });
    await h.analysis(group, one.account).query({ employeeId: two.employeeId }).expect(403);

    const queue = h.dataOf<{ items: { requestId: string; employeeId: string }[] }>(
      await h.analyses(head, { page: 1, pageSize: 20 }).expect(200),
    );
    expect(queue.items.filter((item) => item.requestId === group).map((item) => item.employeeId)).toEqual([
      one.employeeId,
      two.employeeId,
    ]);

    const individualPlan = await h.plan('K5');
    const individual = await h.sent(three, individualPlan);
    const unexpected = await h.analysis(individual.id, head).query({ employeeId: three.employeeId }).expect(422);
    expect(bodyOf(unexpected).error.code).toBe('VALIDATION_ERROR');
  });
});
