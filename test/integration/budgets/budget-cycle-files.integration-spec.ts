import request from 'supertest';
import { BudgetAttachmentHarness, SAMPLE_PDF } from '../../support/budget-attachment-harness';
import { buildCeilingForm, buildCycleForm, versionFormExample } from '../../support/budget-form';

const h = new BudgetAttachmentHarness();
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('files of a budget cycle', () => {
  let offset = 15;
  let boss: Awaited<ReturnType<BudgetAttachmentHarness['staff']>>;
  const path = (year: number) => `/api/v1/budget-cycles/${year}`;
  const post = (route: string) => request(h.server()).post(route).set(h.as(h.finance));
  const remove = (year: number, id: string) => post(`${path(year)}/attachments/${id}/removal`);
  const list = (year: number) =>
    request(h.server())
      .get(`${path(year)}/attachments`)
      .set(h.as(h.finance));
  const submit = (id: string, formAttachmentId: string) =>
    post(`/api/v1/budget-versions/${id}/submission`).send({ formAttachmentId });

  async function openCycle() {
    const year = h.year + offset++;
    await h.openedCycle(year);
    await h.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = 50000000 WHERE year = $1', [year]);
    return year;
  }

  async function pair() {
    const year = await openCycle();
    const eng = await versionFormExample(h, `ENG${offset}`, 48_000_000, year);
    const des = await versionFormExample(h, `DES${offset}`, 48_000_000, year);
    return { year, eng, des };
  }

  async function pdfOf(year: number): Promise<string> {
    const declared = await post(`${path(year)}/attachments`)
      .send({ ...SAMPLE_PDF, purpose: 'CEILING' })
      .expect(201);
    const { attachment } = h.dataOf<{ attachment: { id: string } }>(declared);
    await h.putObject(attachment.id, { contentLength: SAMPLE_PDF.sizeBytes, contentType: SAMPLE_PDF.contentType });
    await h.completeAttachment(attachment.id).expect(200);
    return attachment.id;
  }

  beforeAll(async () => {
    await h.start();
    const executive = await h.departmentWithUnit('CYC-PDF-MGMT');
    boss = await h.staff(executive, 'CYC-APPROVER');
    await h.makeHead(executive, await h.staff(executive, 'CYC-EXEC-HEAD'));
    await h.setRole('SPENDING_APPROVER', boss);
  }, 240_000);
  afterAll(async () => h.stop());

  it('C-39 and C-56 submit both versions with the same workbook and a matching warehouse reserve', async () => {
    const { year, eng, des } = await pair();
    const id = await buildCycleForm(h, year);
    expect(h.dataOf(await list(year).expect(200))).toMatchObject({
      items: [expect.objectContaining({ id, purpose: 'FORM' })],
    });
    await h.lockedCycle(year);
    for (const version of [eng.version, des.version]) {
      expect(h.dataOf(await submit(version.id, id).expect(200))).toMatchObject({
        version: { formCheck: { attachmentId: id, warnings: [] } },
      });
    }
  });

  it('C-40 warns about a different warehouse reserve and C-41 prevents removal of the form in use', async () => {
    const { year, eng } = await pair();
    const id = await buildCycleForm(h, year, 60_000_000);
    await h.lockedCycle(year);
    expect(h.dataOf(await submit(eng.version.id, id).expect(200))).toMatchObject({
      version: {
        formCheck: {
          warnings: [
            { code: 'POOL_RESERVE_CHANGED', lineCode: null, expected: '50000000', actual: '60000000', reason: null },
          ],
        },
      },
    });
    expect(h.codeOf(await remove(year, id).expect(409))).toBe('BUDGET_ATTACHMENT.IN_USE');
  });

  it('C-48 requires an attached xlsx and refuses to declare a second ceiling workbook', async () => {
    const year = await openCycle();
    expect(h.codeOf(await post(`${path(year)}/ceiling-document-check`).expect(409))).toBe(
      'BUDGET_CYCLE.CEILING_DOCUMENT_MISSING',
    );
    await buildCeilingForm(h, year, { year, ceilingMinor: 1_200_000_000, reserveMinor: 50_000_000 });
    const second = await post(`${path(year)}/attachments`)
      .send({ purpose: 'CEILING', fileName: 'second.xlsx', contentType: XLSX, sizeBytes: 512 })
      .expect(409);
    expect(h.codeOf(second)).toBe('BUDGET_ATTACHMENT.LIMIT_REACHED');
  });

  it('C-50 accepts a second workbook in use by DES and only removes the first after ENG returns to editing', async () => {
    const { year, eng, des } = await pair();
    const first = await buildCycleForm(h, year);
    await h.lockedCycle(year);
    await submit(eng.version.id, first).expect(200);
    const second = await buildCycleForm(h, year);
    await submit(des.version.id, second).expect(200);
    expect(h.codeOf(await remove(year, first).expect(409))).toBe('BUDGET_ATTACHMENT.IN_USE');
    await h.decideVersion(eng.version.id, { decision: 'RETURN', reason: 'Review the base' }, boss.account).expect(200);
    await h.updateVersion(eng.version.id, { base: h.money(47_000_000) }).expect(200);
    await remove(year, first).expect(200);
  });

  it('C-51 enforces the PDF limit, file type, fiscal year and cycle lock', async () => {
    const year = await openCycle();
    const first = await pdfOf(year);
    const declare = (targetYear: number, file: object) =>
      post(`${path(targetYear)}/attachments`).send({ ...file, purpose: 'CEILING' });
    expect(h.codeOf(await declare(year, SAMPLE_PDF).expect(409))).toBe('BUDGET_ATTACHMENT.LIMIT_REACHED');
    const docx = {
      ...SAMPLE_PDF,
      fileName: 'ceiling.docx',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    expect(h.codeOf(await declare(year, docx).expect(422))).toBe('BUDGET_ATTACHMENT.TYPE_NOT_ALLOWED');
    await h.openedCycle(h.year - 1);
    expect(h.codeOf(await declare(h.year - 1, SAMPLE_PDF).expect(422))).toBe('BUDGET.CYCLE_YEAR_PAST');
    await h.lockedCycle(year);
    expect(h.codeOf(await remove(year, first).expect(409))).toBe('BUDGET_CYCLE.LOCKED');
  });

  it('C-52 lets the spending approver download the cycle workbook and refuses a department head', async () => {
    const { year, eng } = await pair();
    const id = await buildCycleForm(h, year);
    expect(h.codeOf(await h.linkAttachment(id, eng.head.account).expect(404))).toBe('BUDGET_ATTACHMENT.NOT_FOUND');
    await h.linkAttachment(id, boss.account).expect(200);
  });

  it('C-54 refuses to delete a draft that has even a pending attachment', async () => {
    const year = h.year + 80;
    await post('/api/v1/budget-cycles')
      .send({
        year,
        submissionDeadline: `${year}-01-01`,
        decisionDeadline: `${year}-02-01`,
        annualCeiling: h.money(1_200_000_000),
        sharedPoolReserve: h.money(50_000_000),
      })
      .expect(201);
    await post(`${path(year)}/attachments`)
      .send({ ...SAMPLE_PDF, purpose: 'CEILING' })
      .expect(201);
    const deleted = await request(h.server()).delete(path(year)).set(h.as(h.finance)).expect(409);
    expect(h.codeOf(deleted)).toBe('BUDGET_CYCLE.HAS_ATTACHMENTS');
  });
});
