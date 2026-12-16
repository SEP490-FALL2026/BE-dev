import ExcelJS from 'exceljs';
import { integerCell } from '../../../infrastructure/spreadsheet/cells';
import type { DemoRunContext } from '../demo-run.types';
import { person } from '../demo-step-kit';
import { DEFAULT_RESERVE_PERCENT } from './budget-targets';
import { type BudgetLine, type BuiltFile, bm10Workbook, XLSX_TYPE } from './file-builders';

const departmentOf = (ctx: DemoRunContext, code: string) =>
  ctx.fixture.departments.find((candidate) => candidate.code === code);

/**
 * The lines a head can list within the amount asked: the amount is counted from the day of the seed, so it may be smaller than the lines of the
 * fixture add up to. A line that would go over is cut to the months that fit; one that fits no month of all its seats is cut to the seats one month
 * pays for, and left out when not even one seat-month fits; the rest is one balancing line.
 */
export function fitLines(lines: readonly BudgetLine[], amount: number): BudgetLine[] {
  const fitted: BudgetLine[] = [];
  let left = amount;
  for (const line of lines) {
    const month = line.seats * line.monthlyPrice;
    const months = Math.min(line.months, month > 0 ? Math.floor(left / month) : 0);
    if (months >= 1) {
      fitted.push(months === line.months ? line : { ...line, months });
      left -= month * months;
      continue;
    }
    const seats = line.monthlyPrice > 0 ? Math.min(line.seats, Math.floor(left / line.monthlyPrice)) : 0;
    if (seats < 1) continue;
    fitted.push({ ...line, seats, months: 1 });
    left -= seats * line.monthlyPrice;
  }

  return fitted;
}

/** `BM-10` of a department as its head fills it in: the template the head downloads, filled with the lines of the fixture. */
export async function proposalFile(
  ctx: DemoRunContext,
  headEmail: string,
  plan: { department: string; amount: string },
  year: number,
): Promise<BuiltFile> {
  const template = await ctx.api.download(headEmail, '/import-templates/budget-proposal?format=xlsx');
  const head = departmentOf(ctx, plan.department)?.head ?? '';

  return bm10Workbook(
    template,
    fitLines(ctx.fixture.budgetLines[plan.department] ?? [], Number(plan.amount)),
    {
      costCenterCode: departmentOf(ctx, plan.department)?.costCenter?.code ?? plan.department,
      year,
      preparedBy: person(ctx, head).fullName,
      preparedOn: ctx.today,
      requestedAmount: Number(plan.amount),
      reservePercent: DEFAULT_RESERVE_PERCENT,
    },
    `BM-10-${plan.department}-${year}.xlsx`,
  );
}

/** Fits the final amounts of a generated BM-12 worksheet to the approved draft figures. */
export function fitVersionSheet(sheet: ExcelJS.Worksheet, baseMinor: bigint, reason: string): void {
  const firstLine = 9;
  let baseRow = sheet.rowCount - 2;
  let delta = baseMinor;
  for (let row = firstLine; row < baseRow; row++) {
    delta -= integerCell(sheet.getCell(row, 9).value) ?? 0n;
  }

  if (delta > 0n) {
    sheet.insertRow(baseRow, [null, null, 'Điều chỉnh', null, null, null, null, null, Number(delta), reason]);
    baseRow += 1;
  } else {
    for (let row = baseRow - 1; row >= firstLine && delta < 0n; row--) {
      const amount = integerCell(sheet.getCell(row, 9).value) ?? 0n;
      if (amount <= 0n) continue;
      const cut = amount < -delta ? amount : -delta;
      sheet.getCell(row, 9).value = Number(amount - cut);
      sheet.getCell(row, 10).value = reason;
      delta += cut;
    }
  }

  const reserve = integerCell(sheet.getCell(baseRow + 1, 9).value) ?? 0n;
  const firstAmount = Math.min(firstLine, baseRow - 1);
  sheet.getCell(baseRow, 9).value = {
    formula: 'SUM(I' + firstAmount + ':I' + (baseRow - 1) + ')',
    result: Number(baseMinor + (delta < 0n ? -delta : 0n)),
  };
  sheet.getCell(baseRow + 2, 9).value = {
    formula: 'I' + baseRow + '+I' + (baseRow + 1),
    result: Number(baseMinor + (delta < 0n ? -delta : 0n) + reserve),
  };
}

export async function versionFile(
  ctx: DemoRunContext,
  finance: string,
  versionId: string,
  fileName: string,
): Promise<BuiltFile> {
  const path = '/budget-versions/' + versionId;
  const [{ version }, template] = await Promise.all([
    ctx.api.call<{ version: { base: { amount: string }; baseReason: string | null } }>(finance, 'GET', path),
    ctx.api.download(finance, path + '/form-template'),
  ]);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Uint8Array.from(template).buffer);
  fitVersionSheet(book.worksheets[0], BigInt(version.base.amount), version.baseReason ?? 'Theo số chốt của Finance.');
  return { fileName, contentType: XLSX_TYPE, bytes: new Uint8Array(await book.xlsx.writeBuffer()) };
}
