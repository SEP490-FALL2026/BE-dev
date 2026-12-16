import ExcelJS from 'exceljs';
import request from 'supertest';
import {
  CarriedOverContributions,
  type CarriedOverRow,
} from '../../../src/modules/budgets/public/budgets.extension-points';
import { BudgetHarness } from '../../support/budget-harness';
import { BudgetAttachmentHarness } from '../../support/budget-attachment-harness';
import { buildCycleForm, versionFormExample } from '../../support/budget-form';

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

describe('download a combined BM-12 template', () => {
  const cycles = new BudgetAttachmentHarness();

  beforeAll(async () => cycles.start(), 240_000);
  afterAll(async () => cycles.stop());

  async function workbookOf(year: number) {
    const response = await request(cycles.server())
      .get(`/api/v1/budget-cycles/${year}/form-template`)
      .set(cycles.as(cycles.finance))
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
    return workbook;
  }

  async function draft(year: number, code: string, suffix: string) {
    const example = await versionFormExample(cycles, suffix, 48_000_000, year);
    await cycles.ctx.sql.query('UPDATE cost_centers SET code = $2 WHERE id = $1', [example.department.unitId, code]);
    return example;
  }

  it('C-38 orders the two department sheets and appends the warehouse reserve', async () => {
    const year = cycles.year + 6;
    await cycles.openedCycle(year);
    await cycles.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = 50000000 WHERE year = $1', [year]);
    await draft(year, 'ENG', 'C38E');
    await draft(year, 'DES', 'C38D');
    const workbook = await workbookOf(year);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['BM-12 DES', 'BM-12 ENG', 'Kho']);
    expect(workbook.getWorksheet('Kho')?.getCell('B3').value).toBe(50_000_000);
  });

  it('C-47 resolves truncated sheet names and submits the second version by its Cost Center cell', async () => {
    const year = cycles.year + 7;
    await cycles.openedCycle(year);
    await draft(year, 'ENGINEERING-PLATFORM-SERVICES1', 'C47A');
    const second = await draft(year, 'ENGINEERING-PLATFORM-SERVICES2', 'C47B');
    const book = await workbookOf(year);
    expect(book.worksheets.slice(0, 2).map((sheet) => sheet.name.length)).toEqual([31, 31]);
    expect(book.worksheets[1].name).toMatch(/~2$/u);
    const form = await buildCycleForm(cycles, year);
    await cycles.lockedCycle(year);
    await request(cycles.server())
      .post(`/api/v1/budget-versions/${second.version.id}/submission`)
      .set(cycles.as(cycles.finance))
      .send({ formAttachmentId: form })
      .expect(200);
  });

  it('C-63 excludes detached drafts and revisions left by earlier releases', async () => {
    const year = cycles.year + 8;
    await cycles.openedCycle(year);
    const { version: active } = await draft(year, 'ENG-LEGACY', 'C63E');
    const { version: legacy, proposal } = await draft(year, 'DES-LEGACY', 'C63D');
    const sql = cycles.ctx.sql;
    await sql.query(
      `INSERT INTO budget_versions
      SELECT (jsonb_populate_record(NULL::budget_versions, to_jsonb(v) || jsonb_build_object(
        'id', gen_random_uuid(), 'number', v.number + 1, 'detached_at', now(), 'proposal_id', null, 'origin', 'BASELINE_NO_PROPOSAL'
      ))).*
      FROM budget_versions v WHERE id = $1`,
      [active.id],
    );
    // Recreate a legacy row only in this disposable database. The live constraint forbids new revisions.
    await sql.query('ALTER TABLE budget_versions DROP CONSTRAINT budget_versions_initial_only');
    try {
      await sql.query(
        "UPDATE budget_versions SET kind = 'REVISION', based_on_version_id = id, proposal_id = NULL WHERE id = $1",
        [legacy.id],
      );
      const book = await workbookOf(year);
      expect(book.worksheets.map((sheet) => sheet.name)).toEqual(['BM-12 ENG-LEGACY', 'Kho']);
    } finally {
      await sql.query(
        "UPDATE budget_versions SET kind = 'INITIAL', based_on_version_id = NULL, proposal_id = $2 WHERE id = $1",
        [legacy.id, proposal.id],
      );
      await sql.query(
        "ALTER TABLE budget_versions ADD CONSTRAINT budget_versions_initial_only CHECK (kind = 'INITIAL' AND based_on_version_id IS NULL) NOT VALID",
      );
    }
  });
});
