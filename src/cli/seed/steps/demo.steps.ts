import { as, listAll, summarize, tag, yearOf } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import { financePerson, money } from './finance-kit';

/*
 * The data of the council demo that is not a Request: the quarters of the year closed with the latest one waiting for explanations (it waits for
 * the invoices of S4) and a policy published again that people must acknowledge. Each step reads what is there first and writes only what is
 * missing, through the routes and roles the screens use. The adjustments of the year are in `budget-adjustments.steps.ts`.
 */

type Result = { status: StepOutcome['status']; label: string };

const headOfCostCenter = (ctx: DemoRunContext, costCenterCode: string): string | null =>
  ctx.fixture.departments.find((department) => department.costCenter?.code === costCenterCode)?.head ?? null;

interface PeriodRow {
  id: string;
  month: number;
  kind: string;
  state: string;
}

interface PeriodLine {
  costCenter: { id: string; code: string } | null;
  explanationStatus: string;
}

/** The quarters of the year of `today` that have ended, each by its last month: only a quarter is closed (budget-review-v2 R1). */
export function quartersToClose(today: string): number[] {
  return [3, 6, 9].filter((month) => month < Number(today.slice(5, 7)));
}

export function quartersToSign(periods: readonly PeriodRow[]): PeriodRow[] {
  const quarters = periods.filter((period) => period.kind === 'QUARTER').sort((a, b) => a.month - b.month);
  return quarters.slice(0, -1).filter((period) => period.state !== 'SIGNED');
}

export function explanationMove(
  lines: readonly PeriodLine[],
): { kind: 'present' } | { kind: 'limited'; pending: number } | { kind: 'explain'; line: PeriodLine } {
  const explained = lines.filter((line) => line.explanationStatus === 'EXPLAINED').length;
  if (explained >= 2) return { kind: 'present' };
  const pending = lines.filter((line) => line.costCenter !== null && line.explanationStatus === 'PENDING');
  if (pending.length < 3 - explained) return { kind: 'limited', pending: pending.length };
  const line =
    pending.find((row) => row.costCenter?.code === 'CC-FIN') ??
    pending.find((row) => row.costCenter?.code === 'CC-DES') ??
    pending[0];
  return { kind: 'explain', line };
}

/**
 * DEMO-12/13: Finance closes the quarters of the year that have ended (each opens explanations); in the last one closed two heads explain
 * and at least one waits; Finance signs every older quarter with the code mailed to them.
 */
async function reviews(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const year = yearOf(ctx).year;
  const ended = quartersToClose(ctx.today);
  if (ended.length === 0) return { status: 'present', detail: 'chưa có quý nào của năm đã hết' };
  const closed = await listAll<PeriodRow>(ctx, finance, `/budget-review-periods?year=${year}`);
  const results: Result[] = [];
  for (const month of ended) {
    const label = `quý kết thúc tháng ${month}`;
    if (closed.some((period) => period.month === month)) {
      results.push({ status: 'present', label });
      continue;
    }
    if (ctx.mode === 'plan') {
      results.push({ status: 'planned', label });
      continue;
    }
    closed.push(await ctx.api.call<PeriodRow>(finance, 'POST', '/budget-review-periods', { year, month }));
    results.push({ status: 'done', label });
  }
  for (const quarter of quartersToSign(closed)) {
    if (ctx.mode === 'plan') results.push({ status: 'planned', label: `ký quý tháng ${quarter.month}` });
    else {
      await signQuarter(ctx, finance, quarter.id);
      quarter.state = 'SIGNED';
      results.push({ status: 'done', label: `ký quý tháng ${quarter.month}` });
    }
  }
  const quarter = closed
    .filter((period) => period.kind === 'QUARTER' && period.state === 'AWAITING_EXPLANATIONS')
    .sort((a, b) => b.month - a.month)[0];
  if (quarter) results.push(await explainOne(ctx, finance, quarter));

  return summarize(results);
}

/** The signature of a quarter: Finance asks for the code, the run reads it from the mail, and signs with the statement accepted. */
async function signQuarter(ctx: DemoRunContext, finance: string, id: string): Promise<void> {
  const challenge = await ctx.api.call<{ challengeId: string; statement: { version: string } }>(
    finance,
    'POST',
    `/budget-review-periods/${id}/confirmation-challenges`,
  );
  if (!ctx.accounts.readConfirmationCode) {
    throw new Error('DemoAccountsPort.readConfirmationCode is required to sign a quarterly review.');
  }
  const code = await ctx.accounts.readConfirmationCode(challenge.challengeId);
  await ctx.api.call(finance, 'POST', `/budget-review-periods/${id}/signature`, {
    note: `${tag(ctx, 'REVIEW')} Ký kỳ quý đã qua.`,
    challengeId: challenge.challengeId,
    code,
    statementVersion: challenge.statement.version,
    statementAccepted: true,
  });
}

async function explainOne(ctx: DemoRunContext, finance: string, quarter: PeriodRow): Promise<Result> {
  const label = `giải trình quý (tháng ${quarter.month})`;
  const written: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const detail = await ctx.api.call<{ items: PeriodLine[] }>(
      finance,
      'GET',
      `/budget-review-periods/${quarter.id}?pageSize=100`,
    );
    const lines = detail.items.filter((line) => line.costCenter && headOfCostCenter(ctx, line.costCenter.code));
    const move = explanationMove(lines);
    if (move.kind === 'present') return { status: written.length ? 'done' : 'present', label };
    if (move.kind === 'limited')
      return {
        status: 'present',
        label: `${label}: ${move.pending} dòng chờ, không đủ hai giải trình và một dòng còn chờ`,
      };
    if (ctx.mode === 'plan') return { status: 'planned', label };
    await explainLine(ctx, quarter.id, move.line);
    written.push(move.line.costCenter?.code ?? '?');
  }
  return { status: 'done', label: `${label}: ${written.join(', ')}` };
}

async function explainLine(ctx: DemoRunContext, quarterId: string, line: PeriodLine): Promise<void> {
  const head = await as(ctx, headOfCostCenter(ctx, line.costCenter?.code ?? '') ?? '');
  await ctx.api.call(head, 'PUT', `/budget-review-periods/${quarterId}/lines/${line.costCenter?.id}/explanation`, {
    cause: 'Mua thêm ghế cho người mới vào giữa quý, chưa có trong số đề xuất đầu năm.',
    persistence: 'ONE_OFF',
    action: 'Rà soát ghế không dùng trong tháng tới và thu hồi trước kỳ gia hạn.',
    knownNeedsToYearEnd: { amount: money('0'), note: 'Không có nhu cầu mới tới cuối năm.' },
  });
}

/** The policy published again with a re-acknowledgement asked (SPEC Z2 "1 bản chờ xác nhận"): every person it applies to must read it. */
const REPUBLISHED_POLICY = 'POL-MF2';

async function policyAgain(ctx: DemoRunContext): Promise<StepOutcome> {
  const admin = ctx.superAdminEmail;
  const current = await ctx.api.call<{ versionNumber: number; applicableRoles: string[] }>(
    admin,
    'GET',
    `/policies/${REPUBLISHED_POLICY}`,
  );
  if (current.versionNumber > 1)
    return { status: 'present', detail: `${REPUBLISHED_POLICY} bản ${current.versionNumber}` };
  if (ctx.mode === 'plan') return { status: 'planned', detail: `xuất bản lại ${REPUBLISHED_POLICY}` };
  await ctx.api.call(admin, 'PUT', `/policies/${REPUBLISHED_POLICY}/draft`, {});
  await ctx.api.call(admin, 'POST', `/policies/${REPUBLISHED_POLICY}/draft/publish`, {
    changeNote: 'Làm rõ hạn thu hồi quyền khi nghỉ việc: tính theo ngày làm việc sau ngày làm việc cuối.',
    applicableRoles: current.applicableRoles,
    requiresReacknowledgement: true,
  });

  return { status: 'done', detail: `${REPUBLISHED_POLICY} bản 2, chờ xác nhận lại` };
}

export const DEMO_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.policy-reacknowledgement',
    title: 'Một chính sách xuất bản lại, chờ xác nhận lại (Super Admin)',
    needs: ['org.accounts'],
    run: policyAgain,
  },
  {
    key: 'demo.budget-reviews',
    title: 'Đóng kỳ rà soát các quý đã hết, ký quý cũ bằng mã và hai giải trình ở quý mới nhất (Finance, trưởng phòng)',
    needs: ['budget.year', 'demo.purchase-invoices'],
    run: reviews,
  },
];
