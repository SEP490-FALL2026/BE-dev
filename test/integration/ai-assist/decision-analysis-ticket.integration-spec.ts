import request from 'supertest';
import { AnalysisRunService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-run.service';
import { AnalysisWorkService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-work.service';
import { AiAnalysisHarness } from '../../support/ai-analysis-harness';
import type { ApiAccount } from '../../support/api-accounts';
import {
  buildFundedTicketHead,
  buildTicketWorld,
  submitTicket,
  type TicketWorld,
} from '../../support/request-ticket-harness';

const h = new AiAnalysisHarness();
type TicketAnalysis = {
  analysisId: string | null;
  invocationId: string | null;
  modelStatus: string;
  facts: { requestId: string }[];
};

describe('decision analysis for ticket items', () => {
  let world: TicketWorld;

  beforeAll(async () => {
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0', AI_SERVICE_BASE_URL: '' } });
    world = await buildTicketWorld(h, { budget: { baseMinor: 100_000_000n, reserveMinor: 0n } });
    await h.setAiSwitch('AI_ENABLED', 'ON').expect(200);
    await h.setAiSwitch('AI_APPROVER_ASSIST_ENABLED', 'ON').expect(200);
  }, 240000);
  afterAll(() => h.stop());

  const card = (id: string, account: ApiAccount) =>
    request(h.server()).get(`/api/v1/request-tickets/${id}/decision-analysis`).set(h.as(account));

  it('reads the same analysis scanned from a later ticket position and shares it with the paged list', async () => {
    const ticket = await submitTicket(h, world.e1, [
      h.form(world.plans.figmaFull, { termMonths: 1 }),
      h.form(world.plans.figmaDev, { termMonths: 1 }),
    ]);
    const [first, second] = ticket.items.map((item) => item.requestId);
    const steps = await h.ctx.sql.query<{ id: string }>(
      "UPDATE access_request_steps SET created_at=now()-interval '1 minute' WHERE request_id=$1 AND kind='NEED' RETURNING id",
      [first],
    );
    const scanner = h.ctx.app.get(AnalysisWorkService);
    await scanner.scan();
    await expect(h.ctx.app.get(AnalysisRunService).runOnce()).resolves.toBe(true);
    await card(ticket.id, world.e1.account).expect(403);
    const { analysis } = h.dataOf<{ analysis: TicketAnalysis }>(await card(ticket.id, world.h1.account).expect(200));
    expect(analysis.modelStatus).toBe('DONE');
    expect(analysis.invocationId).toEqual(expect.any(String));
    expect(new Set(analysis.facts.map((fact) => fact.requestId))).toEqual(new Set([first, second]));

    for (const page of [1, 2]) {
      const result = h.dataOf<{ items: { requestId: string; provisional: boolean }[] }>(
        await h.analyses(world.h1.account, { page, pageSize: 1 }).expect(200),
      );
      expect(result.items).toEqual([
        expect.objectContaining({ requestId: page === 1 ? first : second, provisional: false }),
      ]);
    }
    await scanner.scan();
    const { rows } = await h.ctx.sql.query<{ id: string; step_id: string; status: string; source_revision: string }>(
      `SELECT ra.id, ra.step_id, ra.status, i.source_revision FROM request_analyses ra
       LEFT JOIN ai_invocations i ON i.id=ra.invocation_id WHERE ra.subject_id=ANY($1::uuid[])`,
      [[ticket.id, first, second]],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: analysis.analysisId, step_id: steps.rows[0].id, status: 'DONE' });
    expect(rows[0].source_revision).toMatch(new RegExp(`^TICKET:${ticket.id}:[a-f0-9]+:${analysis.analysisId}$`));
  });

  it.each(['VIA_HEAD', 'ONE_STEP'] as const)('allows the spend holder to read a %s ticket', async (mode) => {
    const requester =
      mode === 'ONE_STEP' ? (await buildFundedTicketHead(h, world, 'W5A-ONE-STEP', 100_000_000n)).head : world.e1;
    const ticket = await submitTicket(h, requester, [h.form(world.plans.miro, { termMonths: 1 })]);
    const id = ticket.items[0].requestId;
    if (mode === 'VIA_HEAD') {
      await h.decide(id, { decision: 'APPROVE' }, world.h1.account).expect(200);
      await h.sendOn([id], world.h1.account).expect(201);
      await card(ticket.id, world.h1.account).expect(403);
    }
    const { rows } = await h.ctx.sql.query<{ routing_mode: string }>(
      'SELECT routing_mode FROM access_requests WHERE id=$1',
      [id],
    );
    expect(rows).toEqual([{ routing_mode: mode }]);
    await card(ticket.id, requester.account).expect(403);
    const ticketView = h.dataOf<{ analysis: TicketAnalysis }>(
      await card(ticket.id, world.c1.account).expect(200),
    ).analysis;
    const { analysis } = h.dataOf<{ analysis: { stepKind: string; analysisId: string } }>(
      await h.analysis(id, world.c1.account).expect(200),
    );
    expect(analysis.stepKind).toBe('SPEND');
    expect(ticketView.analysisId).toEqual(expect.any(String));
    expect(analysis.analysisId).toBe(ticketView.analysisId);
    const work = await h.ctx.sql.query('SELECT subject_kind FROM request_analyses WHERE subject_id=$1', [id]);
    expect(work.rows).toEqual([]);
  });
});
