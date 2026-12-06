import { AiAnalysisHarness } from '../../support/ai-analysis-harness';

const h = new AiAnalysisHarness();

describe('rule-only decision analysis', () => {
  beforeAll(async () => h.start({ env: { AI_SERVICE_BASE_URL: '' } }), 240000);
  afterAll(async () => h.stop());

  it('returns the provisional rule level and filters it before pagination', async () => {
    const unit = await h.departmentWithHead('W5A-B7-Rules');
    const planId = await h.plan('K5');
    const { id } = await h.sent(unit.member, planId, { businessReason: 'Need license' });

    await h.setAiSwitch('AI_ENABLED', 'OFF').expect(200);
    const read = await h.analysis(id, unit.head.account).expect(200);
    expect(h.dataOf(read)).toMatchObject({ analysis: { level: 'CONSIDER', modelStatus: 'OFF', provisional: true } });

    await h.setAiSwitch('AI_ENABLED', 'ON').expect(200);
    await h.setAiSwitch('AI_APPROVER_ASSIST_ENABLED', 'ON').expect(200);
    const pending = await h.analysis(id, unit.head.account).expect(200);
    expect(h.dataOf(pending)).toMatchObject({
      analysis: { level: 'CONSIDER', modelStatus: 'PENDING', provisional: true },
    });

    const listed = await h.analyses(unit.head.account, { level: 'CONSIDER', pageSize: 1 }).expect(200);
    expect(h.dataOf(listed)).toMatchObject({ items: [{ requestId: id, level: 'CONSIDER' }], truncated: false });
    const excluded = await h.analyses(unit.head.account, { level: 'ASK_MORE' }).expect(200);
    expect(h.dataOf(excluded)).toMatchObject({ items: [] });
  });
});
