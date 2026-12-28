import { DemoApiError } from '../demo-api-client';
import { as, listAll, summarize, tag, yearOf } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoBudgetAdjustment } from '../fixture/demo-fixture.types';
import { financePerson, money } from './finance-kit';

type Result = { status: StepOutcome['status']; label: string };

interface AdjustmentRow {
  id: string;
  reason: string;
}

const textOf = (ctx: DemoRunContext, spec: DemoBudgetAdjustment): string => `${tag(ctx, spec.key)} ${spec.reason}`;

/** What a transfer says, with the Cost Centers of the departments it names. */
export function transferBody(
  ctx: DemoRunContext,
  transfer: { from: string; to: string; amount: string },
  reason: string,
): Record<string, unknown> {
  const unit = (department: string) => ctx.ids.costCenters.get(department) ?? '';

  return {
    year: yearOf(ctx).year,
    kind: 'TRANSFER',
    fromCostCenterId: unit(transfer.from),
    toCostCenterId: unit(transfer.to),
    amount: money(transfer.amount),
    reason,
  };
}

/** Finance makes a transfer as the screen does (budget-review-v2 R3): the code of the mail asked, read from the outbox, and the transfer made with it. */
export async function transferWithCode(
  ctx: DemoRunContext,
  finance: string,
  body: Record<string, unknown>,
): Promise<void> {
  if (!ctx.accounts.readConfirmationCode) {
    throw new Error('DemoAccountsPort.readConfirmationCode is required to transfer budget.');
  }
  const challenge = await ctx.api.call<{ challengeId: string; statement: { version: string } }>(
    finance,
    'POST',
    '/budget-adjustments/confirmation-challenges',
    body,
  );
  await ctx.api.call(finance, 'POST', '/budget-adjustments', {
    ...body,
    challengeId: challenge.challengeId,
    code: await ctx.accounts.readConfirmationCode(challenge.challengeId),
    statementVersion: challenge.statement.version,
    statementAccepted: true,
  });
}

async function oneTransfer(
  ctx: DemoRunContext,
  finance: string,
  existing: readonly AdjustmentRow[],
  spec: DemoBudgetAdjustment,
): Promise<Result> {
  const label = spec.key;
  if (existing.some((row) => row.reason.startsWith(tag(ctx, spec.key)))) return { status: 'present', label };
  if (ctx.mode === 'plan') return { status: 'planned', label };
  try {
    await transferWithCode(ctx, finance, {
      ...transferBody(ctx, spec, textOf(ctx, spec)),
      ...(spec.transferReason ? { transferReason: spec.transferReason } : {}),
    });
  } catch (error) {
    if (error instanceof DemoApiError && error.code === 'BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR') {
      const { floorMinor, afterMinor } = error.details as { floorMinor: string; afterMinor: string };
      return { status: 'conflict', label: `${spec.key} ${spec.from} floor=${floorMinor} after=${afterMinor}` };
    }
    throw error;
  }

  return { status: 'done', label };
}

/**
 * SBF-11: the transfers of the year the fixture names. A transfer is made only of a locked cycle, which the budget steps leave behind once the versions of the year are sent,
 * so a cycle that is not locked is a conflict (the run stopped before it), never a presence.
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
      return { status: 'conflict', detail: `kỳ ngân sách ${year} chưa khóa nên chưa chuyển được ngân sách` };
  }
  const results: Result[] = [];
  for (const spec of specs) results.push(await oneTransfer(ctx, finance, existing, spec));

  return summarize(results);
}

export const BUDGET_ADJUSTMENT_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.budget-adjustments',
    title: 'Finance chuyển ngân sách giữa hai phòng khi kỳ đã khóa, xác nhận bằng mã email (SBF-11)',
    needs: ['budget.year', 'org.approval-roles'],
    run: adjustments,
  },
];
