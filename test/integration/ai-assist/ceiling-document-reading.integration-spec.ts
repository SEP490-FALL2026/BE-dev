import request from 'supertest';
import { AiServiceDocumentUnreadableError } from '../../../src/modules/ai-assist/ai-service/ai-service.errors';
import { SimulatedAiServiceClient } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import { simulatedCeilingAnswer } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated.policy';
import { AnalysisInvocationService } from '../../../src/modules/ai-assist/decision-analysis-model/analysis-invocation.service';
import { BudgetAttachmentHarness } from '../../support/budget-attachment-harness';
import { buildCeilingForm } from '../../support/budget-form';

const h = new BudgetAttachmentHarness();

function pdfWithMarker(marker: Record<string, unknown>): Buffer {
  return Buffer.from(`%PDF-1.4\n%SIM_CEILING:${JSON.stringify(marker)}\n%%EOF\n`, 'utf8');
}

function errorCodeOf(res: { body: unknown }): string {
  return (res.body as { error: { code: string } }).error.code;
}

describe('Ceiling decision PDF AI check (SPEC 1.5 P2-4)', () => {
  const cyclePath = (year: number) => `/api/v1/budget-cycles/${year}`;
  const readCycle = (year: number) => request(h.server()).get(cyclePath(year)).set(h.as(h.finance));
  const aiCheck = (year: number) =>
    request(h.server())
      .post(`${cyclePath(year)}/ceiling-document-ai-check`)
      .set(h.as(h.finance));

  async function setParam(key: string, value: string) {
    await request(h.server())
      .put(`/api/v1/operating-parameters/${key}`)
      .set('Authorization', `Bearer ${h.admin}`)
      .send({ value, reason: 'P2-4 integration test' })
      .expect(200);
  }

  async function attachCeilingPdf(year: number, bytes: Buffer, fileName = 'tran.pdf'): Promise<string> {
    const declared = await request(h.server())
      .post(`${cyclePath(year)}/attachments`)
      .set(h.as(h.finance))
      .send({ fileName, contentType: 'application/pdf', sizeBytes: bytes.byteLength, purpose: 'CEILING' })
      .expect(201);
    const id = h.dataOf<{ attachment: { id: string } }>(declared).attachment.id;
    await h.putObject(id, { contentLength: bytes.byteLength, contentType: 'application/pdf', content: bytes });
    await h.completeAttachment(id, h.finance).expect(200);
    return id;
  }

  beforeAll(async () => {
    await h.start();
    await setParam('AI_ENABLED', 'ON');
    await setParam('AI_PROVIDER_MODE', 'SIMULATED');
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('C-30 / C-31 / C-32 verifies PDF, recomputes warnings on ceiling edit, and honors CEILING_AI_TRUSTED OFF', async () => {
    const year = h.year + 20;
    await h.openedCycle(year);
    await h.ctx.sql.query('UPDATE budget_cycles SET annual_ceiling_minor = 1200000000 WHERE year = $1', [year]);
    const pdf = pdfWithMarker({
      outcome: 'OK',
      sourceText: `QUYẾT ĐỊNH NĂM ${year}: Trần 1.000.000.000. Ký 15/01/${year}.`,
      parsed: {
        year: { text: String(year) },
        ceilingAmount: { text: '1.000.000.000' },
        signedOn: { text: `15/01/${year}` },
      },
    });
    const attachmentId = await attachCeilingPdf(year, pdf);

    await setParam('CEILING_AI_TRUSTED', 'ON');
    const checked = h.dataOf(await aiCheck(year).expect(200));
    expect(checked).toMatchObject({
      attachmentId,
      unreadable: false,
      providerMode: 'SIMULATED',
      year: { value: year, status: 'VERIFIED' },
      ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' },
      signedOn: { value: `${year}-01-15`, status: 'VERIFIED' },
    });
    // SPEC 0.4 §6.5: SIMULATED always produces CEILING_NEEDS_CHECK even when CEILING_AI_TRUSTED is ON.
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: {
        warnings: [{ code: 'CEILING_NEEDS_CHECK', expected: null, actual: null }],
      },
    });
    // Upgrade stored pdf part to MODEL to verify mismatch/trusted warning comparison.
    await h.ctx.sql.query(
      `UPDATE budget_cycles SET ceiling_document_check = jsonb_set(ceiling_document_check, '{pdf,providerMode}', '"MODEL"'::jsonb) WHERE year = $1`,
      [year],
    );
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: {
        warnings: [{ code: 'CEILING_AMOUNT_MISMATCH', expected: '1200000000', actual: '1000000000' }],
      },
    });

    await setParam('CEILING_AI_TRUSTED', 'OFF');
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: {
        warnings: [{ code: 'CEILING_NEEDS_CHECK', expected: null, actual: null }],
      },
    });

    await setParam('CEILING_AI_TRUSTED', 'ON');
    await request(h.server())
      .patch(cyclePath(year))
      .set(h.as(h.finance))
      .send({ annualCeiling: h.money(1_000_000_000), reason: 'Khớp văn bản Trần' })
      .expect(200);
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: { warnings: [] },
    });
  });

  it('C-33 saves unreadable: true and warns CEILING_UNREADABLE on 422 DOCUMENT_UNREADABLE', async () => {
    const year = h.year + 21;
    await h.openedCycle(year);
    const attachmentId = await attachCeilingPdf(year, pdfWithMarker({ outcome: 'UNREADABLE' }));
    expect(h.dataOf(await aiCheck(year).expect(200))).toMatchObject({ attachmentId, unreadable: true });
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: {
        pdf: { attachmentId, unreadable: true },
        warnings: [{ code: 'CEILING_UNREADABLE', expected: null, actual: null }],
      },
    });
  });

  it('C-X2 returns 404 BUDGET.CYCLE_NOT_FOUND when the year has no budget cycle', async () => {
    const missingYear = h.year + 25;
    expect(errorCodeOf(await aiCheck(missingYear).expect(404))).toBe('BUDGET.CYCLE_NOT_FOUND');
  });

  it('C-34 & C-64 (BE) returns 409 when no PDF is attached and 503 without saving when AI is unavailable/BUSY', async () => {
    const year = h.year + 22;
    await h.openedCycle(year);
    expect(errorCodeOf(await aiCheck(year).expect(409))).toBe('BUDGET_CYCLE.CEILING_DOCUMENT_MISSING');

    await attachCeilingPdf(year, pdfWithMarker({ outcome: 'UNAVAILABLE' }));
    expect(errorCodeOf(await aiCheck(year).expect(503))).toBe('AI.PROVIDER_UNAVAILABLE');
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({ ceilingDocument: null });
  });

  it('C-35 removes PDF clearing only pdf part (keeping xlsx), rejects docx, and blocks removal when locked', async () => {
    const year = h.year + 23;
    await h.openedCycle(year);
    await buildCeilingForm(h, year, { year, ceilingMinor: 1_200_000_000, reserveMinor: 0 });
    await request(h.server())
      .post(`${cyclePath(year)}/ceiling-document-check`)
      .set(h.as(h.finance))
      .expect(200);

    const pdfId = await attachCeilingPdf(year, pdfWithMarker({ outcome: 'UNREADABLE' }));
    await aiCheck(year).expect(200);

    const badType = await request(h.server())
      .post(`${cyclePath(year)}/attachments`)
      .set(h.as(h.finance))
      .send({
        fileName: 'tran.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        sizeBytes: 100,
        purpose: 'CEILING',
      })
      .expect(422);
    expect(errorCodeOf(badType)).toBe('BUDGET_ATTACHMENT.TYPE_NOT_ALLOWED');

    await request(h.server())
      .post(`${cyclePath(year)}/attachments/${pdfId}/removal`)
      .set(h.as(h.finance))
      .expect(200);
    const afterRemove = h.dataOf<{ ceilingDocument: { xlsx: unknown; pdf: unknown } }>(
      await readCycle(year).expect(200),
    );
    expect(afterRemove.ceilingDocument.pdf).toBeNull();
    expect(afterRemove.ceilingDocument.xlsx).not.toBeNull();

    const pdf2 = await attachCeilingPdf(year, pdfWithMarker({ outcome: 'UNREADABLE' }), 'tran2.pdf');
    await h.ctx.sql.query(`UPDATE budget_cycles SET submission_deadline = '2020-01-01' WHERE year = $1`, [year]);
    const locked = await request(h.server())
      .post(`${cyclePath(year)}/attachments/${pdf2}/removal`)
      .set(h.as(h.finance))
      .expect(409);
    expect(errorCodeOf(locked)).toBe('BUDGET_CYCLE.LOCKED');
  });

  it('C-65 / MUT-24 returns 409 CEILING_DOCUMENT_MISSING and leaves column unchanged if PDF is removed during AI call', async () => {
    const year = h.year + 24;
    await h.openedCycle(year);
    const pdfId = await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ${year}: 1.000.000.000`,
        parsed: { year: { text: String(year) }, ceilingAmount: { text: '1.000.000.000' }, signedOn: null },
      }),
    );

    let removeStatus = 0;
    jest.spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision').mockImplementationOnce(async (req) => {
      const res = simulatedCeilingAnswer(req, 0);
      const rm = await request(h.server())
        .post(`${cyclePath(year)}/attachments/${pdfId}/removal`)
        .set(h.as(h.finance));
      removeStatus = rm.status;
      return res;
    });

    expect(errorCodeOf(await aiCheck(year).expect(409))).toBe('BUDGET_CYCLE.CEILING_DOCUMENT_MISSING');
    expect(removeStatus).toBe(200);
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({ ceilingDocument: null });
  });

  it('VD-16 keeps newer check B when earlier check A returns late with INVALID_JSON', async () => {
    const year = h.year + 26;
    await h.openedCycle(year);
    const pdfId = await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ngân sách năm ${year}: 1.000.000.000 đồng. Ngày ký: 15/01/${year}.`,
        parsed: {
          year: { text: String(year) },
          ceilingAmount: { text: '1.000.000.000' },
          signedOn: { text: `15/01/${year}` },
        },
      }),
    );

    let releaseA!: () => void;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    let enteredA!: () => void;
    const aStarted = new Promise<void>((resolve) => {
      enteredA = resolve;
    });

    jest
      .spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision')
      .mockImplementationOnce(async (req) => {
        enteredA();
        await gateA;
        const base = simulatedCeilingAnswer(req, 0);
        return { ...base, parseStatus: 'INVALID_JSON', parsed: null };
      })
      .mockImplementationOnce((req) => Promise.resolve(simulatedCeilingAnswer(req, 0)));

    const reqA = aiCheck(year).then((r) => r);
    try {
      await aStarted;
      await new Promise((r) => setTimeout(r, 25));
      await aiCheck(year).expect(200);
    } finally {
      releaseA();
    }
    expect((await reqA).status).toBe(200);

    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: {
        pdf: {
          attachmentId: pdfId,
          unreadable: false,
          year: { value: year, status: 'VERIFIED' },
          ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' },
        },
      },
    });
  });

  it('VD-16b keeps newer check B when earlier check A finishes late with DOCUMENT_UNREADABLE', async () => {
    const year = h.year + 27;
    await h.openedCycle(year);
    const pdfId = await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ngân sách năm ${year}: 1.000.000.000 đồng.`,
        parsed: { year: { text: String(year) }, ceilingAmount: { text: '1.000.000.000' }, signedOn: null },
      }),
    );

    let releaseA!: () => void;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    let enteredA!: () => void;
    const aStarted = new Promise<void>((resolve) => {
      enteredA = resolve;
    });

    jest
      .spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision')
      .mockImplementationOnce(async () => {
        enteredA();
        await gateA;
        throw new AiServiceDocumentUnreadableError();
      })
      .mockImplementationOnce((req) => Promise.resolve(simulatedCeilingAnswer(req, 0)));

    const reqA = aiCheck(year).then((r) => r);
    try {
      await aStarted;
      await new Promise((r) => setTimeout(r, 25));
      await aiCheck(year).expect(200);
    } finally {
      releaseA();
    }
    expect((await reqA).status).toBe(200);

    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({
      ceilingDocument: {
        pdf: {
          attachmentId: pdfId,
          unreadable: false,
          ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' },
        },
      },
    });
  });

  it('VD-18 persists promptText, rawResponse, parsed, and result.data in ai_invocation_contents on finish', async () => {
    const year = h.year + 28;
    await h.openedCycle(year);
    await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ngân sách năm ${year}: 1.500.000.000 đồng.`,
        parsed: { year: { text: String(year) }, ceilingAmount: { text: '1.500.000.000' }, signedOn: null },
      }),
    );

    await aiCheck(year).expect(200);
    const rows = await h.ctx.sql.query<{
      prompt_text: string | null;
      raw_response: string | null;
      parsed: unknown;
      result: { feature?: string; data?: unknown } | null;
    }>(
      `SELECT c.prompt_text, c.raw_response, c.parsed, c.result
       FROM ai_invocation_contents c
       JOIN ai_invocations i ON i.id = c.invocation_id
       WHERE i.feature = 'CEILING_DOCUMENT_READING'
       ORDER BY i.created_at DESC
       LIMIT 1`,
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0].prompt_text).toBeTruthy();
    expect(rows.rows[0].raw_response).toBeTruthy();
    expect(rows.rows[0].parsed).not.toBeNull();
    expect(rows.rows[0].result?.data).toBeTruthy();
  });

  it('VD-19 expires stuck RUNNING ceiling invocations across callers while keeping recent RUNNING', async () => {
    const now = new Date();
    const stuckAt = new Date(now.getTime() - 151_000);
    const freshAt = new Date(now.getTime() - 10_000);
    const orgRow = await h.ctx.sql.query<{ id: string }>('SELECT id FROM organizations LIMIT 1');
    const orgId = orgRow.rows[0].id;
    const accounts = await h.ctx.sql.query<{ id: string; employee_id: string }>(
      'SELECT id, employee_id FROM app_users WHERE employee_id IS NOT NULL ORDER BY id LIMIT 2',
    );
    const [u1, u2] = accounts.rows;
    const insert = (user: { id: string; employee_id: string }, rev: string, startedAt: Date) =>
      h.ctx.sql.query<{ id: string }>(
        `INSERT INTO ai_invocations
         (id, organization_id, feature, actor_app_user_id, actor_employee_id, status, provider_mode, source_revision, created_at, started_at)
         VALUES (gen_random_uuid(), $1, 'CEILING_DOCUMENT_READING', $2, $3, 'RUNNING', 'SIMULATED', $4, $5, $5)
         RETURNING id`,
        [orgId, user.id, user.employee_id, rev, startedAt],
      );
    const s1 = (await insert(u1, 'CEILING_PDF:vd19:1', stuckAt)).rows[0].id;
    const s2 = (await insert(u2, 'CEILING_PDF:vd19:2', stuckAt)).rows[0].id;
    const s3 = (await insert(u1, 'CEILING_PDF:vd19:3', freshAt)).rows[0].id;

    await h.ctx.app.get(AnalysisInvocationService).expire(now);

    const after = await h.ctx.sql.query<{
      id: string;
      status: string;
      error_code: string | null;
      finished_at: Date | null;
    }>(`SELECT id, status, error_code, finished_at FROM ai_invocations WHERE id = ANY($1::uuid[])`, [[s1, s2, s3]]);
    const byId = new Map(after.rows.map((r) => [r.id, r]));
    expect(byId.get(s1)).toMatchObject({ status: 'FAILED', error_code: 'AI.PROVIDER_TIMEOUT' });
    expect(byId.get(s1)?.finished_at).not.toBeNull();
    expect(byId.get(s2)).toMatchObject({ status: 'FAILED', error_code: 'AI.PROVIDER_TIMEOUT' });
    expect(byId.get(s2)?.finished_at).not.toBeNull();
    expect(byId.get(s3)).toMatchObject({ status: 'RUNNING', error_code: null, finished_at: null });
  });

  it('VD-19b returns 503 without saving PDF, answer, or completion audit when sweep already failed invocation', async () => {
    const year = h.year + 29;
    await h.openedCycle(year);
    await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ngân sách năm ${year}: 1.000.000.000 đồng.`,
        parsed: { year: { text: String(year) }, ceilingAmount: { text: '1.000.000.000' }, signedOn: null },
      }),
    );

    let capturedInvocationId = '';
    jest.spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision').mockImplementationOnce(async (req) => {
      capturedInvocationId = req.invocationId;
      await h.ctx.sql.query(
        `UPDATE ai_invocations SET status = 'FAILED', error_code = 'AI.PROVIDER_TIMEOUT', finished_at = NOW() WHERE id = $1`,
        [req.invocationId],
      );
      return simulatedCeilingAnswer(req, 0);
    });

    expect(errorCodeOf(await aiCheck(year).expect(503))).toBe('AI.PROVIDER_UNAVAILABLE');
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({ ceilingDocument: null });

    const inv = await h.ctx.sql.query<{ status: string; error_code: string | null }>(
      `SELECT status, error_code FROM ai_invocations WHERE id = $1`,
      [capturedInvocationId],
    );
    expect(inv.rows[0]).toEqual({ status: 'FAILED', error_code: 'AI.PROVIDER_TIMEOUT' });

    const content = await h.ctx.sql.query<{ context: unknown; prompt_text: string | null; result: unknown }>(
      `SELECT context, prompt_text, result FROM ai_invocation_contents WHERE invocation_id = $1`,
      [capturedInvocationId],
    );
    expect(content.rows[0].context).not.toBeNull();
    expect(content.rows[0].prompt_text).toBeNull();
    expect(content.rows[0].result).toBeNull();

    const completedAudit = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM audit_events WHERE resource_id = $1 AND action = 'AI_INVOCATION.COMPLETED'`,
      [capturedInvocationId],
    );
    expect(Number(completedAudit.rows[0].count)).toBe(0);
  });

  it('VD-19c returns 503 without saving PDF or completion audit when unreadable arrives after sweep failed invocation', async () => {
    const year = h.year + 31;
    await h.openedCycle(year);
    await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ngân sách năm ${year}: 1.000.000.000 đồng.`,
        parsed: { year: { text: String(year) }, ceilingAmount: { text: '1.000.000.000' }, signedOn: null },
      }),
    );

    let capturedInvocationId = '';
    jest.spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision').mockImplementationOnce(async (req) => {
      capturedInvocationId = req.invocationId;
      await h.ctx.sql.query(
        `UPDATE ai_invocations SET status = 'FAILED', error_code = 'AI.PROVIDER_TIMEOUT', finished_at = NOW() WHERE id = $1`,
        [req.invocationId],
      );
      throw new AiServiceDocumentUnreadableError();
    });

    expect(errorCodeOf(await aiCheck(year).expect(503))).toBe('AI.PROVIDER_UNAVAILABLE');
    expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({ ceilingDocument: null });

    const inv = await h.ctx.sql.query<{ status: string; error_code: string | null }>(
      `SELECT status, error_code FROM ai_invocations WHERE id = $1`,
      [capturedInvocationId],
    );
    expect(inv.rows[0]).toEqual({ status: 'FAILED', error_code: 'AI.PROVIDER_TIMEOUT' });

    const content = await h.ctx.sql.query<{ context: unknown; prompt_text: string | null; result: unknown }>(
      `SELECT context, prompt_text, result FROM ai_invocation_contents WHERE invocation_id = $1`,
      [capturedInvocationId],
    );
    expect(content.rows[0].context).not.toBeNull();
    expect(content.rows[0].prompt_text).toBeNull();
    expect(content.rows[0].result).toBeNull();

    const completedAudit = await h.ctx.sql.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM audit_events WHERE resource_id = $1 AND action = 'AI_INVOCATION.COMPLETED'`,
      [capturedInvocationId],
    );
    expect(Number(completedAudit.rows[0].count)).toBe(0);
  });

  it('VD-27 returns 200 with providerMode null and CEILING_NEEDS_CHECK (no CEILING_YEAR_MISMATCH) for legacy PDF JSON', async () => {
    const year = h.year + 30;
    await h.openedCycle(year);
    await setParam('CEILING_AI_TRUSTED', 'ON');
    const legacyJson = {
      xlsx: null,
      pdf: {
        attachmentId: '10000000-0000-4000-8000-000000000099',
        checkedAt: '2026-12-16T10:00:00.000Z',
        unreadable: false,
        year: { value: year - 1, status: 'VERIFIED' },
        ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' },
        signedOn: { value: `${year - 1}-01-15`, status: 'VERIFIED' },
      },
    };
    await h.ctx.sql.query(`UPDATE budget_cycles SET ceiling_document_check = $1::jsonb WHERE year = $2`, [
      JSON.stringify(legacyJson),
      year,
    ]);

    const res = h.dataOf<{
      ceilingDocument: { pdf: { providerMode: string | null }; warnings: Array<{ code: string }> };
    }>(await readCycle(year).expect(200));
    expect(res.ceilingDocument.pdf.providerMode).toBeNull();
    expect(res.ceilingDocument.warnings).toEqual([{ code: 'CEILING_NEEDS_CHECK', expected: null, actual: null }]);
  });
});
