import type { DemoRunContext } from '../demo-run.types';
import { person } from '../demo-step-kit';
import { DEFAULT_RESERVE_PERCENT } from './budget-targets';
import { type BudgetLine, type BuiltFile, bm10Workbook, versionWorkbook } from './file-builders';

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

/** The share of the base a reserve amount is, to one decimal, for the explaining file (a version records no share). */
const shareOf = (reserve: number, base: number): number => (base === 0 ? 0 : Math.round((reserve * 1000) / base) / 10);

interface Money {
  amount: string;
}

interface VersionView {
  costCenter: { code: string };
  year: number;
  number: number;
  proposalId: string | null;
  base: Money;
  reserve: Money;
  reserveReason: string | null;
  baseReason: string | null;
}

/**
 * The file Finance attaches to a draft version: the figures are the ones the system holds right now (`GET /budget-versions/{id}`, and the
 * proposal it came from), so every number in the file is a number of the system (SPEC S23 section 3, Q-E).
 */
export async function versionFile(
  ctx: DemoRunContext,
  finance: string,
  versionId: string,
  fileName: string,
): Promise<BuiltFile> {
  const { version } = await ctx.api.call<{ version: VersionView }>(finance, 'GET', `/budget-versions/${versionId}`);
  const agreedBase = Number(version.base.amount);
  const requested = version.proposalId
    ? Number(
        (
          await ctx.api.call<{ proposal: { requestedAmount: Money } }>(
            finance,
            'GET',
            `/budget-proposals/${version.proposalId}`,
          )
        ).proposal.requestedAmount.amount,
      )
    : agreedBase;

  return versionWorkbook(
    {
      costCenterCode: version.costCenter.code,
      year: version.year,
      versionNumber: version.number,
      proposedBase: requested,
      proposedPercent: DEFAULT_RESERVE_PERCENT,
      agreedBase,
      agreedReserve: Number(version.reserve.amount),
      agreedPercent: shareOf(Number(version.reserve.amount), agreedBase),
      reason: version.reserveReason ?? version.baseReason ?? 'Số đã chốt đi theo đề xuất của trưởng phòng.',
    },
    fileName,
  );
}
