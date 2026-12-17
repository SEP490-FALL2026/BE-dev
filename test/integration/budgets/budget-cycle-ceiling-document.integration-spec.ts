import ExcelJS from 'exceljs';
import request from 'supertest';
import { CeilingFormService } from '../../../src/modules/budgets/budget-forms/ceiling-form.service';
import { BudgetAttachmentHarness } from '../../support/budget-attachment-harness';
import { buildCeilingForm } from '../../support/budget-form';

const h = new BudgetAttachmentHarness();

describe('BM-13 ceiling document', () => {
  const path = (year: number) => `/api/v1/budget-cycles/${year}`;
  const read = (year: number) => request(h.server()).get(path(year)).set(h.as(h.finance));
  const check = (year: number) =>
    request(h.server())
      .post(`${path(year)}/ceiling-document-check`)
      .set(h.as(h.finance));

  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('C-36 opens and reads a cycle without a ceiling document', async () => {
    const year = h.year + 12;
    const server = request(h.server());
    await server
      .post('/api/v1/budget-cycles')
      .set(h.as(h.finance))
      .send({
        year,
        submissionDeadline: `${year}-01-01`,
        decisionDeadline: `${year}-02-01`,
        annualCeiling: h.money(1_200_000_000),
        sharedPoolReserve: h.money(50_000_000),
      })
      .expect(201);
    await server
      .post(`${path(year)}/opening`)
      .set(h.as(h.finance))
      .expect(201);
    expect(h.dataOf(await read(year).expect(200))).toMatchObject({ ceilingDocument: null });
  });

  it('C-43 saves BM-13 and shows mismatches against the current cycle figures', async () => {
    const year = h.year + 13;
    await h.openedCycle(year);
    await h.ctx.sql.query(
      'UPDATE budget_cycles SET annual_ceiling_minor = 1200000000, shared_pool_reserve_minor = 50000000 WHERE year = $1',
      [year],
    );
    const attachmentId = await buildCeilingForm(h, year, {
      year,
      ceilingMinor: 1_000_000_000,
      reserveMinor: 60_000_000,
    });
    const xlsx = { attachmentId, unreadable: false, year, ceilingMinor: '1000000000', reserveMinor: '60000000' };
    expect(h.dataOf(await check(year).expect(200))).toMatchObject(xlsx);
    expect(h.dataOf(await read(year).expect(200))).toMatchObject({
      ceilingDocument: {
        xlsx,
        pdf: null,
        warnings: [
          { code: 'CEILING_FILE_AMOUNT_MISMATCH', expected: '1200000000', actual: '1000000000' },
          { code: 'CEILING_FILE_RESERVE_MISMATCH', expected: '50000000', actual: '60000000' },
        ],
      },
    });
  });

  it('C-R4 saves an unreadable check and warns when the workbook has no BM-13 sheet', async () => {
    const year = h.year + 15;
    await h.openedCycle(year);
    const renameSheet = jest.spyOn(ExcelJS.Workbook.prototype, 'getWorksheet');
    const getWorksheet = renameSheet.getMockImplementation()!;
    renameSheet.mockImplementation(function (this: ExcelJS.Workbook, name) {
      const sheet = getWorksheet.call(this, name);
      if (name === 'BM-13' && sheet) sheet.name = 'Other';
      return sheet;
    });
    const attachmentId = await buildCeilingForm(h, year, { year, ceilingMinor: 1_000_000_000, reserveMinor: 0 });
    renameSheet.mockRestore();

    const xlsx = { attachmentId, unreadable: true };
    expect(h.dataOf(await check(year).expect(200))).toMatchObject(xlsx);
    expect(h.dataOf(await read(year).expect(200))).toMatchObject({
      ceilingDocument: {
        xlsx,
        warnings: [{ code: 'CEILING_FILE_UNREADABLE', expected: null, actual: null }],
      },
    });
  });

  it('C-53 detects that BM-13 was removed between parsing the workbook and saving the check', async () => {
    const year = h.year + 14;
    await h.openedCycle(year);
    const id = await buildCeilingForm(h, year, { year, ceilingMinor: 1_000_000_000, reserveMinor: 0 });
    const forms = h.ctx.app.get(CeilingFormService, { strict: false });
    const prepare = forms.prepareForCheck.bind(forms);
    jest.spyOn(forms, 'prepareForCheck').mockImplementationOnce(async (input) => {
      const data = await prepare(input);
      await request(h.server())
        .post(`${path(year)}/attachments/${id}/removal`)
        .set(h.as(h.finance))
        .expect(200);
      return data;
    });
    expect(h.codeOf(await check(year).expect(409))).toBe('BUDGET_CYCLE.CEILING_DOCUMENT_MISSING');
    expect(h.dataOf(await read(year).expect(200))).toMatchObject({ ceilingDocument: null });
  });
});
