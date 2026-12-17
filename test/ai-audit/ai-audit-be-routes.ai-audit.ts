import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SimulatedAiServiceClient } from '../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import { AiServiceUnavailableError } from '../../src/modules/ai-assist/ai-service/ai-service.errors';
import { bodyOf } from '../support/api-body';
import { BudgetAttachmentHarness } from '../support/budget-attachment-harness';
import { putOperatingParameter } from '../support/operating-parameter-http';

const h = new BudgetAttachmentHarness();

function pdfWithMarker(marker: Record<string, unknown>): Buffer {
  return Buffer.from(`%PDF-1.4\n%SIM_CEILING:${JSON.stringify(marker)}\n%%EOF\n`, 'utf8');
}

describe('AI audit BE routes supplementary checks (AU-33, AU-34, AU-37, AU-38, AU-39)', () => {
  const cyclePath = (year: number) => `/api/v1/budget-cycles/${year}`;
  const readCycle = (year: number) => request(h.server()).get(cyclePath(year)).set(h.as(h.finance));
  const aiCheck = (year: number, account = h.finance) =>
    request(h.server())
      .post(`${cyclePath(year)}/ceiling-document-ai-check`)
      .set(h.as(account));
  const setParam = (key: string, value: string) =>
    putOperatingParameter(h.server(), { Authorization: `Bearer ${h.admin}` }, key, value).expect(200);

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
    await h.start({ env: { AI_ANALYSIS_LOOP_ENABLED: '0' } });
    await setParam('AI_ENABLED', 'ON');
    await setParam('AI_INVOICE_READING_ENABLED', 'ON');
    await setParam('AI_PROVIDER_MODE', 'SIMULATED');
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('AU-33: invoice reading returns 404 INVOICE_READING.DOCUMENT_NOT_FOUND when documentId does not exist', async () => {
    const res = await request(h.server())
      .post('/api/v1/purchase-invoice-readings')
      .set(h.as(h.it1))
      .send({ documentId: randomUUID(), kind: 'REQUEST' })
      .expect(404);
    expect(bodyOf(res).error.code).toBe('INVOICE_READING.DOCUMENT_NOT_FOUND');
  });

  it('AU-34: ceiling AI check returns 403 AI.DISABLED when AI_ENABLED is OFF and does not read document', async () => {
    const year = h.year + 40;
    await h.openedCycle(year);
    await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `Trần ${year}: 1.000.000.000`,
        parsed: { year: { text: String(year) }, ceilingAmount: { text: '1.000.000.000' }, signedOn: null },
      }),
    );

    const beforeCount = Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          "SELECT count(*) AS n FROM ai_invocations WHERE feature = 'CEILING_DOCUMENT_READING'",
        )
      ).rows[0].n,
    );
    const aiSpy = jest.spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision');

    await setParam('AI_ENABLED', 'OFF');
    try {
      const res = await aiCheck(year).expect(403);
      expect(bodyOf(res).error.code).toBe('AI.DISABLED');
      expect(aiSpy).not.toHaveBeenCalled();

      const afterCount = Number(
        (
          await h.ctx.sql.query<{ n: string }>(
            "SELECT count(*) AS n FROM ai_invocations WHERE feature = 'CEILING_DOCUMENT_READING'",
          )
        ).rows[0].n,
      );
      expect(afterCount).toBe(beforeCount);
      expect(h.dataOf(await readCycle(year).expect(200))).toMatchObject({ ceilingDocument: null });
    } finally {
      await setParam('AI_ENABLED', 'ON');
    }
  });

  it('AU-38: ceiling provider failure returns 503 AI.PROVIDER_UNAVAILABLE, marks invocation FAILED, and preserves cycle result', async () => {
    const year = h.year + 41;
    await h.openedCycle(year);
    const attachmentId = await attachCeilingPdf(
      year,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `QUYẾT ĐỊNH NĂM ${year}: Trần 1.200.000.000. Ký 15/01/${year}.`,
        parsed: {
          year: { text: String(year) },
          ceilingAmount: { text: '1.200.000.000' },
          signedOn: { text: `15/01/${year}` },
        },
      }),
    );

    await aiCheck(year).expect(200);
    const before = h.dataOf<{ ceilingDocument: { pdf: unknown } }>(await readCycle(year).expect(200)).ceilingDocument
      .pdf;
    expect(before).not.toBeNull();

    jest
      .spyOn(SimulatedAiServiceClient.prototype, 'readCeilingDecision')
      .mockRejectedValueOnce(new AiServiceUnavailableError(503, 'BUSY'));

    const res = await aiCheck(year).expect(503);
    expect(bodyOf(res).error.code).toBe('AI.PROVIDER_UNAVAILABLE');

    const latestInvocation = await h.ctx.sql.query<{ status: string; error_code: string | null }>(
      `SELECT status, error_code
         FROM ai_invocations
        WHERE feature = 'CEILING_DOCUMENT_READING'
          AND source_revision LIKE $1
        ORDER BY created_at DESC
        LIMIT 1`,
      [`CEILING_PDF:${attachmentId}:%`],
    );
    expect(latestInvocation.rows).toEqual([{ status: 'FAILED', error_code: 'AI.PROVIDER_UNAVAILABLE' }]);

    const after = h.dataOf<{ ceilingDocument: { pdf: unknown } }>(await readCycle(year).expect(200)).ceilingDocument
      .pdf;
    expect(after).toEqual(before);
  });

  it('AU-39: ceiling with CEILING_AI_TRUSTED = OFF reports CEILING_NEEDS_CHECK, CEILING_UNREADABLE, and no warning when unchecked', async () => {
    await setParam('CEILING_AI_TRUSTED', 'OFF');

    // 1. Unchecked cycle -> no PDF warning
    const uncheckedYear = h.year + 42;
    await h.openedCycle(uncheckedYear);
    expect(h.dataOf(await readCycle(uncheckedYear).expect(200))).toMatchObject({ ceilingDocument: null });

    // 2. Readable PDF -> CEILING_NEEDS_CHECK
    const readableYear = h.year + 43;
    await h.openedCycle(readableYear);
    await attachCeilingPdf(
      readableYear,
      pdfWithMarker({
        outcome: 'OK',
        sourceText: `QUYẾT ĐỊNH NĂM ${readableYear}: Trần 1.000.000.000. Ký 15/01/${readableYear}.`,
        parsed: {
          year: { text: String(readableYear) },
          ceilingAmount: { text: '1.000.000.000' },
          signedOn: { text: `15/01/${readableYear}` },
        },
      }),
    );
    await aiCheck(readableYear).expect(200);
    expect(h.dataOf(await readCycle(readableYear).expect(200))).toMatchObject({
      ceilingDocument: {
        warnings: [{ code: 'CEILING_NEEDS_CHECK', expected: null, actual: null }],
      },
    });

    // 3. Unreadable PDF -> CEILING_UNREADABLE
    const unreadableYear = h.year + 44;
    await h.openedCycle(unreadableYear);
    await attachCeilingPdf(unreadableYear, pdfWithMarker({ outcome: 'UNREADABLE' }));
    await aiCheck(unreadableYear).expect(200);
    expect(h.dataOf(await readCycle(unreadableYear).expect(200))).toMatchObject({
      ceilingDocument: {
        warnings: [{ code: 'CEILING_UNREADABLE', expected: null, actual: null }],
      },
    });
  });

  it('AU-37: ceiling AI check returns 429 AI.RATE_LIMITED after exceeding the hourly limit', async () => {
    const missingYear = h.year + 49;
    let limited: request.Response | null = null;
    for (let i = 0; i < 35; i += 1) {
      const res = await aiCheck(missingYear);
      if (res.status === 429) {
        limited = res;
        break;
      }
      expect(res.status).toBe(404);
    }
    expect(limited).not.toBeNull();
    expect(bodyOf(limited!).error.code).toBe('AI.RATE_LIMITED');
  });
});
