import { as, listAll, summarize, tag, yearOf } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoBudgetAdjustment } from '../fixture/demo-fixture.types';
import { financePerson, money } from './finance-kit';

type Result = { status: StepOutcome['status']; label: string };

interface AdjustmentRow {
  id: string;
  reason: string;
  state: string;
}

const textOf = (ctx: DemoRunContext, spec: DemoBudgetAdjustment): string => `${tag(ctx, spec.key)} ${spec.reason}`;

/** The spending approver approves an adjustment Finance asked. */
async function approve(ctx: DemoRunContext, adjustmentId: string): Promise<void> {
  const approver = await as(ctx, ctx.fixture.approvalRoles.SPENDING_APPROVER);
  await ctx.api.call(approver, 'POST', `/budget-adjustments/${adjustmentId}/decision`, { decision: 'APPROVE' });
}

async function oneAdjustment(
  ctx: DemoRunContext,
  finance: string,
  existing: readonly AdjustmentRow[],
  spec: DemoBudgetAdjustment,
): Promise<Result> {
  const label = spec.key;
  const found = existing.find((row) => row.reason.startsWith(tag(ctx, spec.key)));
  if (found) {
    if (spec.decision !== 'APPROVE' || found.state !== 'PENDING') return { status: 'present', label };
    if (ctx.mode === 'plan') return { status: 'planned', label };
    await approve(ctx, found.id);

    return { status: 'done', label };
  }
  if (ctx.mode === 'plan') return { status: 'planned', label };
  const unit = (department: string) => ctx.ids.costCenters.get(department) ?? '';
  const created = await ctx.api.call<{ id: string }>(finance, 'POST', '/budget-adjustments', {
    year: yearOf(ctx).year,
    kind: spec.kind,
    ...(spec.from ? { fromCostCenterId: unit(spec.from) } : {}),
    toCostCenterId: unit(spec.to),
    amount: money(spec.amount),
    reason: textOf(ctx, spec),
  });
  if (spec.decision === 'APPROVE') await approve(ctx, created.id);

  return { status: 'done', label };
}

/**
 * SBF-11: the adjustments of the year the fixture names. An adjustment is asked only of a locked cycle, which the budget steps leave behind once
 * the versions of the year are sent, so a cycle that is not locked is a conflict (the run stopped before it), never a presence.
 */
async function adjustments(ctx: DemoRunContext): Promise<StepOutcome> {
  const specs = ctx.fixture.budgetAdjustments;
  if (specs.length === 0) return { status: 'present', detail: 'fixture không có điều chỉnh' };
  const finance = await as(ctx, financePerson(ctx));
  const year = yearOf(ctx).year;
  const existing = await listAll<AdjustmentRow>(ctx, finance, `/budget-adjustments?year=${year}`);
  const missing = specs.filter((spec) => !existing.some((row) => row.reason.startsWith(tag(ctx, spec.key))));
  if (missing.length > 0 && ctx.mode === 'apply') {
    const cycle = await ctx.api.call<{ status: string }>(finance, 'GET', `/budget-cycles/${year}`);
    if (cycle.status !== 'LOCKED')
      return { status: 'conflict', detail: `kỳ ngân sách ${year} chưa khóa nên chưa xin được điều chỉnh` };
  }
  const results: Result[] = [];
  for (const spec of specs) results.push(await oneAdjustment(ctx, finance, existing, spec));

  return summarize(results);
}

export const BUDGET_ADJUSTMENT_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.budget-adjustments',
    title: 'Điều chỉnh ngân sách năm khi kỳ đã khóa: Bổ sung chờ Người duyệt chi, Chuyển đã duyệt (SBF-11)',
    needs: ['budget.year', 'org.approval-roles'],
    run: adjustments,
  },
];
