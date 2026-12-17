import request from 'supertest';
import { SimulatedAiServiceClient } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated-client.service';
import { simulatedCeilingAnswer } from '../../../src/modules/ai-assist/ai-service/ai-service-simulated.policy';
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
      year: { value: year, status: 'VERIFIED' },
      ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' },
      signedOn: { value: `${year}-01-15`, status: 'VERIFIED' },
    });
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
});
