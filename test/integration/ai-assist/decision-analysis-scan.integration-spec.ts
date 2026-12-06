import {
  AiServiceAnswerInvalidError,
  AiServiceTimeoutError,
} from '../../../src/modules/ai-assist/ai-service/ai-service.errors';
import { SimulatedAiServiceClient } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import { ConfigService } from '@nestjs/config';
import { AiServiceClients } from '../../../src/modules/ai-assist/ai-service/ai-service-clients.service';
import { AnalysisInvocationService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-invocation.service';
import { AnalysisClock } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-clock.service';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.job';
import { AnalysisWorkService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-work.service';
import { RequestAnalysisRepo } from '../../../src/modules/ai-assist/invocation/request-analysis.repo';
import { AiAnalysisHarness } from '../../support/ai-analysis-harness';
import { putOperatingParameter } from '../../support/operating-parameter-http';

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

  it('cold-queue-20: retries a cold timeout without aging out the other waiting rows', async () => {
    const unit = await h.departmentWithHead('W5A-B9-Cold');
    const plan = await h.plan('K5');
    const people = await h.colleagues(unit, 20);
    const ids: string[] = [];
    const app = h.ctx.app;
    const now = jest.spyOn(app.get(AnalysisClock), 'now');
    let time = Date.now() + 60_001;
    now.mockImplementation(() => new Date(time));
    const simulated = new SimulatedAiServiceClient({ sleep: () => Promise.resolve() });
    const reply = simulated.analyzeAccessRequest.bind(simulated);
    const calls = jest.spyOn(simulated, 'analyzeAccessRequest').mockImplementation(async (body, signal) => {
      if (calls.mock.calls.length === 1) {
        time += 105_000;
        throw new AiServiceTimeoutError();
      }
      time += 10_000;
      return reply(body, signal);
    });
    const warmup = jest.spyOn(simulated, 'warmup');
    const client = jest.spyOn(app.get(AiServiceClients), 'forMode').mockReturnValue(simulated);
    const setMode = (value: string) =>
      putOperatingParameter(h.server(), { Authorization: 'Bearer ' + h.admin }, 'AI_PROVIDER_MODE', value);

    try {
      await setMode('MODEL').expect(200);
      for (const person of people) {
        const { id } = await h.sent(person, plan, { businessReason: 'Gather input for the quarterly report' });
        ids.push(id);
        await h.analysis(id, unit.head.account).expect(200);
      }
      await h.ctx.sql.query(
        "UPDATE access_request_steps SET assigned_at=now()-interval '17 minutes' WHERE request_id=ANY($1::uuid[])",
        [ids],
      );
      await h.ctx.sql.query(
        "UPDATE request_analyses SET created_at=now()-interval '16 minutes' WHERE subject_id=ANY($1::uuid[])",
        [ids],
      );
      const run = app.get(AnalysisRunService);
      const rowWork = app.get(AnalysisInvocationService);
      await expect(run.runOnce()).resolves.toBe(true);
      await rowWork.expire(new Date(time));
      for (let count = 0; count < 19; count += 1) await expect(run.runOnce()).resolves.toBe(true);
      const retry = await h.ctx.sql.query<{ id: string; delayed: boolean }>(
        'SELECT id, not_before > created_at AS delayed FROM request_analyses WHERE subject_id=ANY($1::uuid[]) AND attempt=2',
        [ids],
      );
      expect(retry.rows).toHaveLength(1);
      expect(retry.rows[0].delayed).toBe(true);
      await h.ctx.sql.query('UPDATE request_analyses SET not_before=now() WHERE id=$1::uuid', [retry.rows[0].id]);
      await expect(run.runOnce()).resolves.toBe(true);
      const result = await h.ctx.sql.query<{ status: string; count: number }>(
        'SELECT status, count(*)::int AS count FROM request_analyses WHERE subject_id=ANY($1::uuid[]) GROUP BY status ORDER BY status',
        [ids],
      );
      expect(result.rows).toEqual([
        { status: 'DONE', count: 20 },
        { status: 'FAILED', count: 1 },
      ]);
      expect(calls).toHaveBeenCalledTimes(21);
      expect(warmup).toHaveBeenCalledTimes(1);
    } finally {
      await setMode('SIMULATED').expect(200);
      client.mockRestore();
      warmup.mockRestore();
      calls.mockRestore();
      now.mockRestore();
    }
  }, 90_000);

  it('persists an invalid model answer as DONE with only deterministic TERM and no further attempt', async () => {
    const unit = await h.departmentWithHead('W5A-R1-Invalid');
    const plan = await h.plan('K5');
    const { id } = await h.sent(unit.member, plan, { businessReason: 'Prepare the departmental report' });
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const analyze = jest
      .spyOn(client, 'analyzeAccessRequest')
      .mockRejectedValueOnce(new AiServiceAnswerInvalidError('SHAPE'));
    try {
      await h.analysis(id, unit.head.account).expect(200);
      const run = h.ctx.app.get(AnalysisRunService);
      await expect(run.runOnce()).resolves.toBe(true);
      const { analysis } = h.dataOf<{ analysis: object }>(await h.analysis(id, unit.head.account).expect(200));
      expect(analysis).toMatchObject({ modelStatus: 'FAILED', provisional: true });
      await h.ctx.app.get(AnalysisWorkService).scan();
      await expect(run.runOnce()).resolves.toBe(false);
      const { rows } = await h.ctx.sql.query(
        `SELECT ra.attempt, ra.status, ra.readings, ra.error_code, i.status AS invocation_status, i.error_code AS invocation_error
         FROM request_analyses ra JOIN ai_invocations i ON i.id=ra.invocation_id WHERE ra.subject_id=$1`,
        [id],
      );
      expect(rows).toEqual([
        {
          attempt: 1,
          status: 'DONE',
          readings: {
            tasks: [],
            relations: [{ requestId: id, lineEmployeeId: null, factCode: 'TERM', relation: 'SILENT', quote: null }],
            pairs: [],
            questions: [],
          },
          error_code: 'AI.OUTPUT_INVALID',
          invocation_status: 'NO_VALID_OUTPUT',
          invocation_error: 'AI.OUTPUT_INVALID',
        },
      ]);
      const attempts = await h.ctx.sql.query('SELECT attempt FROM request_analyses WHERE subject_id=$1', [id]);
      expect(attempts.rows).toEqual([{ attempt: 1 }]);
      expect(analyze).toHaveBeenCalledTimes(1);
    } finally {
      analyze.mockRestore();
    }
  });

  it('stops after a second transient failure until the source changes', async () => {
    const unit = await h.departmentWithHead('W5A-R1-2TRY');
    const plan = await h.plan('K5');
    const { id } = await h.sent(unit.member, plan, { businessReason: 'Prepare the quarterly report' });
    const client = h.ctx.app.get(SimulatedAiServiceClient);
    const analyze = jest.spyOn(client, 'analyzeAccessRequest').mockRejectedValue(new AiServiceTimeoutError());
    try {
      await h.analysis(id, unit.head.account).expect(200);
      const run = h.ctx.app.get(AnalysisRunService);
      await expect(run.runOnce()).resolves.toBe(true);
      await h.ctx.sql.query('UPDATE request_analyses SET not_before=now() WHERE subject_id=$1 AND attempt=2', [id]);
      await expect(run.runOnce()).resolves.toBe(true);
      await h.analysis(id, unit.head.account).expect(200);
      await h.ctx.app.get(AnalysisWorkService).scan();
      await expect(run.runOnce()).resolves.toBe(false);
      const { rows } = await h.ctx.sql.query(
        'SELECT attempt, status, error_code FROM request_analyses WHERE subject_id=$1 ORDER BY attempt',
        [id],
      );
      expect(rows).toEqual([
        { attempt: 1, status: 'FAILED', error_code: 'AI.PROVIDER_TIMEOUT' },
        { attempt: 2, status: 'FAILED', error_code: 'AI.PROVIDER_TIMEOUT' },
      ]);
      expect(analyze).toHaveBeenCalledTimes(2);
      await h.ctx.sql.query('UPDATE access_requests SET business_reason=$2 WHERE id=$1', [
        id,
        'Prepare a revised report for management',
      ]);
      await h.analysis(id, unit.head.account).expect(200);
      const updated = await h.ctx.sql.query(
        `SELECT attempt, status FROM request_analyses WHERE subject_id=$1 AND status='PENDING'`,
        [id],
      );
      expect(updated.rows).toEqual([{ attempt: 1, status: 'PENDING' }]);
    } finally {
      analyze.mockRestore();
    }
  });
});
