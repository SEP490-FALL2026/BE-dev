import { ConfigService } from '@nestjs/config';
import { AiServiceClients } from '../../../src/modules/ai-assist/ai-service/ai-service-clients.service';
import { AnalysisInvocationService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-invocation.service';
import { AnalysisClock } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-clock.service';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.service';
import { AnalysisWorkService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-work.service';
import { RequestAnalysisRepo } from '../../../src/modules/ai-assist/invocation/request-analysis.repo';
import { AiAnalysisHarness } from '../../support/ai-analysis-harness';

const h = new AiAnalysisHarness();

describe('durable decision-analysis scan', () => {
  beforeAll(async () => {
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0', AI_SERVICE_BASE_URL: '' } });
    await h.setAiSwitch('AI_ENABLED', 'ON').expect(200);
    await h.setAiSwitch('AI_APPROVER_ASSIST_ENABLED', 'ON').expect(200);
  }, 240000);
  afterAll(async () => h.stop());

  it('same-fingerprint-two-requests: distinguishes two subjects with the same fingerprint', async () => {
    const unit = await h.departmentWithHead('W5A-B9-Scan');
    const plan = await h.plan('K5');
    const reason = 'Gather input for the monthly report';
    const first = await h.sent(unit.member, plan, { businessReason: reason });
    const peer = await h.departmentWithHead('W5A-B9-Scan-Peer');
    const second = await h.sent(peer.member, plan, { businessReason: reason });
    await h.ctx.sql.query(
      "UPDATE access_request_steps SET assignee_employee_id = $2 WHERE request_id = $1 AND kind = 'NEED'",
      [second.id, unit.head.employeeId],
    );

    const scanner = h.ctx.app.get(AnalysisWorkService);
    await scanner.scan();
    await scanner.scan();
    const run = h.ctx.app.get(AnalysisRunService);
    await expect(run.runOnce()).resolves.toBe(true);
    await expect(run.runOnce()).resolves.toBe(true);
    const results = await h.ctx.sql.query<{ subject_id: string; fingerprint: string; invocation_id: string }>(
      'SELECT subject_id, fingerprint, invocation_id FROM request_analyses WHERE subject_id = ANY($1::uuid[]) ORDER BY subject_id',
      [[first.id, second.id]],
    );
    expect(results.rows).toHaveLength(2);
    expect(new Set(results.rows.map((row) => row.fingerprint)).size).toBe(1);
    expect(new Set(results.rows.map((row) => row.invocation_id)).size).toBe(2);
  });

  it('restart and two-runners: two fresh runners cannot claim the same persisted work', async () => {
    const unit = await h.departmentWithHead('W5A-B9-Restart');
    const plan = await h.plan('K5');
    const { id } = await h.sent(unit.member, plan, { businessReason: 'Apply the results to quarterly reporting' });
    await h.analysis(id, unit.head.account).expect(200);

    const app = h.ctx.app;
    const restartRunner = () =>
      new AnalysisRunService(
        app.get(ConfigService),
        app.get(AnalysisClock),
        app.get(AnalysisWorkService),
        app.get(RequestAnalysisRepo),
        app.get(AnalysisInvocationService),
        app.get(AiServiceClients),
      );
    const one = restartRunner();
    const two = restartRunner();
    try {
      await Promise.all([one.runOnce(), two.runOnce()]);
      const results = await h.ctx.sql.query<{ status: string; invocations: number }>(
        `SELECT ra.status, (SELECT count(*)::int FROM ai_invocations i WHERE i.source_revision
          LIKE 'REQUEST:' || ra.subject_id::text || ':%') AS invocations
          FROM request_analyses ra WHERE ra.subject_id = $1::uuid`,
        [id],
      );
      expect(results.rows).toEqual([{ status: 'DONE', invocations: 1 }]);
    } finally {
      await Promise.all([one.onModuleDestroy(), two.onModuleDestroy()]);
    }
  });
});
