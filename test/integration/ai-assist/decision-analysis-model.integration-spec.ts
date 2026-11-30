import request from 'supertest';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.service';
import { AiAnalysisHarness } from '../../support/ai-analysis-harness';

const h = new AiAnalysisHarness();

describe('decision-analysis background worker with a simulated model', () => {
  beforeAll(async () => {
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0', AI_SERVICE_BASE_URL: '' } });
    await h.setAiSwitch('AI_ENABLED', 'ON').expect(200);
    await h.setAiSwitch('AI_APPROVER_ASSIST_ENABLED', 'ON').expect(200);
  }, 240000);
  afterAll(async () => h.stop());

  it('queues on read, runs to completion, deduplicates and hides model results when switched off', async () => {
    const unit = await h.departmentWithHead('W5A-B9-Model');
    const plan = await h.plan('K5');
    const { id } = await h.sent(unit.member, plan, { businessReason: 'Gather input for the quarterly report' });
    const owner = unit.head.account;
    const get = async () =>
      h.dataOf<{ analysis: { analysisId: string; modelStatus: string; provisional: boolean } }>(
        await h.analysis(id, owner).expect(200),
      ).analysis;
    const pending = await get();
    expect(pending).toMatchObject({ modelStatus: 'PENDING', provisional: true });
    expect((await get()).analysisId).toBe(pending.analysisId);
    expect(await h.ctx.app.get(AnalysisRunService).runOnce()).toBe(true);
    expect(await get()).toMatchObject({ analysisId: pending.analysisId, modelStatus: 'DONE', provisional: false });
    await h.setAiSwitch('AI_ENABLED', 'OFF').expect(200);
    expect(await get()).toMatchObject({ modelStatus: 'OFF', analysisId: null, provisional: true });

    const feedback = (account: typeof owner) =>
      request(h.server())
        .post(`/api/v1/access-requests/${id}/decision-analysis/feedback`)
        .set(h.as(account))
        .send({ factCode: 'TERM', verdict: 'USEFUL' });
    await feedback(unit.member.account).expect(403);
    await feedback(owner).expect(201);
  });
});
