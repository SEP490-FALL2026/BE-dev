import ExcelJS from 'exceljs';
import type { Client } from 'pg';
import type { Test } from 'supertest';
import request from 'supertest';
import { fitVersionSheet } from '../../src/cli/seed/steps/budget-files';
import { ceilingFormWorkbook } from '../../src/modules/budgets/budget-forms/ceiling-form.policy';
import { VersionFormTemplateService } from '../../src/modules/budgets/budget-forms/version-form-template.service';
import type { CarriedOverRow } from '../../src/modules/budgets/public/budgets.extension-points';
import type { BudgetAttachmentHarness } from './budget-attachment-harness';
import { afterPreparing } from './budget-files';
import type { FakeObjectStorage } from './fake-object-storage';
import type { HttpTestApp } from './http-test-app';

export const MISSING_FORM_ATTACHMENT_ID = '00000000-0000-4000-8000-000000000000';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface EditForm {
  cells?: Record<string, ExcelJS.CellValue>;
  removeRows?: number[];
  addRows?: ExcelJS.CellValue[][];
  fit?: boolean;
}

type FormContext = Pick<HttpTestApp, 'sql' | 'app'>;

async function baseOf(sql: Client, versionId: string): Promise<bigint> {
  const { rows } = await sql.query<{ base: string }>(
    'SELECT base_minor::text AS base FROM budget_versions WHERE id = $1',
    [versionId],
  );
  return BigInt(rows[0].base);
}

async function versionFormBytes(ctx: FormContext, versionId: string, options: EditForm): Promise<Uint8Array> {
  const template = await ctx.app.get(VersionFormTemplateService, { strict: false }).forVersion(versionId);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Uint8Array.from(template.bytes).buffer);
  const sheet = workbook.worksheets[0];
  for (const row of [...(options.removeRows ?? [])].sort((left, right) => right - left)) sheet.spliceRows(row, 1);
  if (options.addRows?.length) sheet.insertRows(sheet.rowCount - 2, options.addRows);
  for (const [address, value] of Object.entries(options.cells ?? {})) sheet.getCell(address).value = value;
  if (options.fit !== false) fitVersionSheet(sheet, await baseOf(ctx.sql, versionId), 'fit');
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}

/** Supplies an attached cycle form without changing a version's history or running upload routes. */
export async function attachedVersionForm(
  input: EditForm & {
    ctx: FormContext;
    storage: FakeObjectStorage;
    versionId: string;
    employeeId: string;
  },
): Promise<string | null> {
  const { ctx, storage, versionId, employeeId } = input;
  const {
    rows: [target],
  } = await ctx.sql.query<{ organizationId: string; cycleId: string }>(
    `SELECT v.organization_id AS "organizationId", c.id AS "cycleId"
       FROM budget_versions v JOIN budget_cycles c ON c.year = v.year AND c.organization_id = v.organization_id
      WHERE v.id = $1 AND v.state IN ('DRAFT', 'CHANGES_REQUESTED') AND v.detached_at IS NULL`,
    [versionId],
  );
  if (!target) return null;
  const content = await versionFormBytes(ctx, versionId, input);
  const {
    rows: [{ id }],
  } = await ctx.sql.query<{ id: string }>(
    `INSERT INTO budget_attachments (id, organization_id, target, cycle_id, file_name, content_type, size_bytes, object_key, uploaded_by_employee_id)
     VALUES (gen_random_uuid(), $1, 'CYCLE_FORM', $2, 'BM-12.xlsx', $3, $4, 'test/budget/' || gen_random_uuid(), $5) RETURNING id`,
    [target.organizationId, target.cycleId, XLSX, content.byteLength, employeeId],
  );
  const key = `test/budget/final/${id}`;
  storage.put(key, { content, contentLength: content.byteLength, contentType: XLSX });
  await ctx.sql.query(
    `UPDATE budget_attachments SET status = 'ATTACHED', final_object_key = $2, attached_at = now() WHERE id = $1`,
    [id, key],
  );
  return id;
}

export function withVersionForm<T extends Test>(test: T, input: Parameters<typeof attachedVersionForm>[0]): T {
  return afterPreparing(test, async () => {
    test.send({ formAttachmentId: (await attachedVersionForm(input)) ?? MISSING_FORM_ATTACHMENT_ID });
  });
}

/** Uploads through the version attachment routes for the suites that exercise BM-12 itself. */
export async function buildVersionForm(
  harness: BudgetAttachmentHarness,
  versionId: string,
  options: EditForm = {},
): Promise<string> {
  const content = await versionFormBytes(harness.ctx, versionId, options);
  return harness.uploaded(
    { fileName: 'BM-12.xlsx', contentType: XLSX, sizeBytes: content.byteLength },
    harness.finance,
    { versionId, content },
  );
}

/** The shared workbook data for C-1 through C-12. Its budget cycle is left open for callers to exercise preview as well. */
export async function versionFormExample(
  harness: BudgetAttachmentHarness,
  suffix: string,
  base = 57_000_000,
  year = harness.next,
) {
  const { department, head } = await harness.departmentWithHead(`BM12-${suffix}`);
  const proposal = await harness.budgetProposed(head, department.unitId, 48_000_000, year);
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
  await harness.ctx.sql.query(
    `UPDATE budget_proposals SET form_lines = form_lines || jsonb_build_object('lines', $2::jsonb) WHERE id = $1`,
    [proposal.id, JSON.stringify(lines)],
  );
  const version = await harness.built(proposal.id, {
    base: harness.money(base),
    reserve: harness.money(5_000_000),
  });
  const fixture = { costCenterId: department.unitId, departmentId: department.id, planName: 'Pro', state: '' };
  const carried: CarriedOverRow[] = [
    { ...fixture, requestId: 'Slack', applicationName: 'Slack', group: 'APPROVED', amountMinor: 6_000_000n },
    { ...fixture, requestId: 'Notion', applicationName: 'Notion', group: 'PENDING_SPEND', amountMinor: 3_000_000n },
  ];
  return { version, department, proposal, head, carried };
}

export async function declareCycleFile(
  harness: BudgetAttachmentHarness,
  year: number,
  purpose: 'CEILING' | 'FORM',
  bytes: Uint8Array,
) {
  const body = {
    purpose,
    fileName: purpose === 'CEILING' ? 'BM-13.xlsx' : 'BM-12.xlsx',
    contentType: XLSX,
    sizeBytes: bytes.length,
  };
  const res = await request(harness.server())
    .post(`/api/v1/budget-cycles/${year}/attachments`)
    .set(harness.as(harness.finance))
    .send(body);
  if (res.status !== 201) throw new Error(`declare cycle file: ${res.status} ${JSON.stringify(res.body)}`);
  const { attachment } = harness.dataOf<{ attachment: { id: string } }>(res);
  await harness.putObject(attachment.id, { content: bytes, contentLength: bytes.length, contentType: XLSX });
  return attachment.id;
}

async function completeCycleFile(harness: BudgetAttachmentHarness, id: string): Promise<string> {
  const completed = await harness.completeAttachment(id);
  if (completed.status !== 200)
    throw new Error(`complete cycle file: ${completed.status} ${JSON.stringify(completed.body)}`);
  return id;
}

export async function buildCycleForm(
  harness: BudgetAttachmentHarness,
  year: number,
  poolReserve?: number,
): Promise<string> {
  const { bytes } = await harness.ctx.app.get(VersionFormTemplateService, { strict: false }).forCycle(year);
  if (poolReserve === undefined)
    return completeCycleFile(harness, await declareCycleFile(harness, year, 'FORM', bytes));

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Uint8Array.from(bytes).buffer);
  workbook.getWorksheet('Kho')!.getCell('B3').value = poolReserve;
  return completeCycleFile(
    harness,
    await declareCycleFile(harness, year, 'FORM', new Uint8Array(await workbook.xlsx.writeBuffer())),
  );
}

export async function buildCeilingForm(
  harness: BudgetAttachmentHarness,
  year: number,
  input: { year: number; ceilingMinor: number; reserveMinor: number },
): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Uint8Array.from(await ceilingFormWorkbook(year)).buffer);
  const sheet = workbook.getWorksheet('BM-13')!;
  sheet.getCell('B3').value = input.year;
  sheet.getCell('B4').value = input.ceilingMinor;
  sheet.getCell('B5').value = input.reserveMinor;
  return completeCycleFile(
    harness,
    await declareCycleFile(harness, year, 'CEILING', new Uint8Array(await workbook.xlsx.writeBuffer())),
  );
}
