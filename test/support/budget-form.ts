import ExcelJS from 'exceljs';
import type { Client } from 'pg';
import type { Test } from 'supertest';
import { fitVersionSheet } from '../../src/cli/seed/steps/budget-files';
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
export async function versionFormExample(harness: BudgetAttachmentHarness, suffix: string, base = 57_000_000) {
  const { department, head } = await harness.departmentWithHead(`BM12-${suffix}`);
  const proposal = await harness.budgetProposed(head, department.unitId, 48_000_000);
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
    baseReason: 'Set BM-12 base',
    reserve: harness.money(5_000_000),
  });
  const fixture = { costCenterId: department.unitId, departmentId: department.id, planName: 'Pro', state: '' };
  const carried: CarriedOverRow[] = [
    { ...fixture, requestId: 'Slack', applicationName: 'Slack', group: 'APPROVED', amountMinor: 6_000_000n },
    { ...fixture, requestId: 'Notion', applicationName: 'Notion', group: 'PENDING_SPEND', amountMinor: 3_000_000n },
  ];
  return { version, department, proposal, head, carried };
}
