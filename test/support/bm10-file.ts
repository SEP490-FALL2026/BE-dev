import ExcelJS from 'exceljs';
import { BUDGET_PROPOSAL_TEMPLATE } from '../../src/modules/budgets/proposal/budget-proposal-template.policy';
import { ImportTemplateService } from '../../src/modules/policies/import-template/import-template.service';
import { ImportTemplateContributions } from '../../src/modules/policies/public/policies.extension-points';

export const BM10_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export async function buildBm10File({
  lines,
  totalMinor,
}: {
  lines: readonly (readonly string[])[];
  totalMinor: bigint;
}): Promise<Uint8Array> {
  const sources = new ImportTemplateContributions();
  sources.add('bm10-test', {
    definitions: () => [{ ...BUDGET_PROPOSAL_TEMPLATE, sampleRows: lines.map((line) => [...line]) }],
  });
  const file = await new ImportTemplateService(sources).build('budget-proposal', undefined, ['MANAGER']);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Uint8Array.from(file.bytes).buffer);
  const sheet = book.getWorksheet('BM-10')!;
  const total = sheet.getRow(8 + lines.length).getCell(6);
  total.value = totalMinor.toString();
  return new Uint8Array(await book.xlsx.writeBuffer());
}

/** Supplies a matching form for a fixture with a valid amount and a real form for an invalid request body. */
export function fixtureMinor(requested: unknown): bigint {
  const amount = (requested as { amount?: unknown } | null | undefined)?.amount;
  return typeof amount === 'string' && /^\d+$/u.test(amount) && BigInt(amount) > 0n ? BigInt(amount) : 1n;
}

export function matchingBm10(requestedMinor: bigint): Promise<Uint8Array> {
  const amount = requestedMinor.toString();
  return buildBm10File({
    lines: [['Test software', '', '1', amount, '1', amount, 'Budget fixture']],
    totalMinor: requestedMinor,
  });
}
