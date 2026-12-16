import ExcelJS from 'exceljs';
import request from 'supertest';
import {
  CarriedOverContributions,
  type CarriedOverRow,
} from '../../../src/modules/budgets/public/budgets.extension-points';
import { BudgetHarness } from '../../support/budget-harness';

const h = new BudgetHarness();

describe('download a BM-12 version template', () => {
  let costCenterId: string;
  let departmentId: string;
  let versionId: string;
  let carried: CarriedOverContributions;

  const get = (id = versionId) =>
    request(h.server()).get(`/api/v1/budget-versions/${id}/form-template`).set(h.as(h.finance));

  const source = (requestId: string, applicationName: string, amountMinor: bigint, group: CarriedOverRow['group']) => ({
    requestId,
    costCenterId,
    departmentId,
    applicationName,
    amountMinor,
    group,
    planName: 'Pro',
    state: '',
  });
  const rows = () => [
    source('slack', 'Slack', 6_000_000n, 'APPROVED'),
    source('notion', 'Notion', 3_000_000n, 'PENDING_SPEND'),
  ];

  async function readSheet(id = versionId) {
    const response = await get(id)
      .buffer(true)
      .parse((incoming, done) => {
        const chunks: Buffer[] = [];
        incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
        incoming.once('error', done);
        incoming.once('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Uint8Array.from(response.body as Buffer).buffer);
    return { sheet: workbook.worksheets[0], response };
  }

  beforeAll(async () => {
    await h.start();
    const { department, head } = await h.departmentWithHead('BM12-ENG');
    costCenterId = department.unitId;
    departmentId = department.id;
    await h.ctx.sql.query(`UPDATE cost_centers SET code = 'ENG' WHERE id = $1`, [costCenterId]);
    const proposal = await h.budgetProposed(head, costCenterId, 48_000_000);
    const lines = [
      {
        row: 6,
        software: 'Figma',
        plan: 'Pro',
        seats: 3,
        monthlyPriceMinor: '1000000',
        months: 12,
        amountMinor: '36000000',
        reason: '',
      },
      {
        row: 7,
        software: 'Jira',
        plan: 'Standard',
        seats: 1,
        monthlyPriceMinor: '1000000',
        months: 12,
        amountMinor: '12000000',
        reason: '',
      },
    ];
    await h.ctx.sql.query(
      `UPDATE budget_proposals SET form_lines = form_lines || jsonb_build_object('lines', $2::jsonb) WHERE id = $1`,
      [proposal.id, JSON.stringify(lines)],
    );
    versionId = (
      await h.built(proposal.id, {
        base: h.money(57_000_000),
        baseReason: 'Include the carried amounts',
        reserve: h.money(5_000_000),
      })
    ).id;
    carried = h.ctx.app.get(CarriedOverContributions, { strict: false });
  }, 240_000);

  beforeEach(() => jest.spyOn(carried, 'rowsOf').mockResolvedValue(rows()));
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('C-1 downloads the system rows and cached totals with the correct attachment name', async () => {
    const { sheet, response } = await readSheet();
    expect([9, 10, 11, 12].map((row) => sheet.getCell(row, 1).value)).toEqual([
      'CS-slack',
      'CP-notion',
      'BM10-6',
      'BM10-7',
    ]);
    expect(sheet.getCell('I13').result).toBe(57_000_000);
    expect(sheet.getCell('I14').value).toBe(5_000_000);
    expect(sheet.getCell('I15').result).toBe(62_000_000);
    expect(response.headers['content-disposition']).toContain(`filename="BM-12_ENG_${h.next}.xlsx"`);
  });

  it('C-20 includes only carried rows for a baseline without a proposal', async () => {
    await h.withLockedCycle(async () => {
      const baseline = await h.departmentWithUnit('BM12-BASE');
      jest.spyOn(carried, 'rowsOf').mockResolvedValue(rows().map((row) => ({ ...row, costCenterId: baseline.unitId })));
      const created = await h
        .createVersion({ source: 'BASELINE', costCenterId: baseline.unitId, year: h.next })
        .expect(201);
      const { version } = h.dataOf<{ version: { id: string; origin: string } }>(created);
      expect(version.origin).toBe('BASELINE_NO_PROPOSAL');
      const { sheet } = await readSheet(version.id);
      expect([9, 10, 11].map((row) => sheet.getCell(row, 1).value)).toEqual(['CS-slack', 'CP-notion', null]);
      expect(sheet.getCell('C11').value).toBe('Số cơ sở');
    }, h.next);
  });

  it('C-55 refuses sent versions and templates with 201 lines', async () => {
    jest
      .spyOn(carried, 'rowsOf')
      .mockResolvedValue(
        Array.from({ length: 199 }, (_, index) => source(`request-${index}`, `App ${index}`, 1n, 'APPROVED')),
      );
    expect(h.codeOf(await get().expect(409))).toBe('BUDGET_VERSION.FORM_TOO_MANY_LINES');

    await h.ctx.sql.query(
      `UPDATE budget_versions SET state = 'SENT', sent_at = now(), sent_by_employee_id = $2 WHERE id = $1`,
      [versionId, h.finance.employeeId],
    );
    try {
      expect(h.codeOf(await get().expect(409))).toBe('BUDGET.VERSION_NOT_EDITABLE');
    } finally {
      await h.ctx.sql.query(
        `UPDATE budget_versions SET state = 'DRAFT', sent_at = NULL, sent_by_employee_id = NULL WHERE id = $1`,
        [versionId],
      );
    }
  });
});
