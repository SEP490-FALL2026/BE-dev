import { as, listAll, summarize, tag, yearOf } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import { financePerson, money } from './finance-kit';

type Result = { status: StepOutcome['status']; label: string };

/** How a request of a head ends: waiting, made into an adjustment (decided or not), or declined. */
type End = 'SUBMITTED' | 'ADJUSTMENT_PENDING' | 'ADJUSTMENT_APPROVED' | 'DECLINED';

interface RequestSpec {
  key: string;
  department: string;
  kind: 'SUPPLEMENT' | 'RETURN';
  amount: string;
  reason: string;
  end: End;
}

/**
 * budget-lite H3: two requests of each end. One waits for each Cost Center at a time, so those that wait come after those Finance answers in the same Cost Center. The amounts are
 * small against the annual ceiling and the base of ENG: a return and a supplement of the demo never touch the tight departments' outcomes.
 */
export const ADJUSTMENT_REQUESTS: readonly RequestSpec[] = [
  {
    key: 'ARQ-1',
    department: 'ENG',
    kind: 'RETURN',
    amount: '1000000',
    reason: 'Trả lại phần chưa dùng của gói công cụ thử nghiệm.',
    end: 'ADJUSTMENT_APPROVED',
  },
  {
    key: 'ARQ-2',
    department: 'DES',
    kind: 'SUPPLEMENT',
    amount: '2000000',
    reason: 'Bổ sung cho thêm một ghế thiết kế trong quý.',
    end: 'ADJUSTMENT_PENDING',
  },
  {
    key: 'ARQ-3',
    department: 'FIN',
    kind: 'SUPPLEMENT',
    amount: '1500000',
    reason: 'Bổ sung cho công cụ đối soát.',
    end: 'DECLINED',
  },
  {
    key: 'ARQ-4',
    department: 'ENG',
    kind: 'SUPPLEMENT',
    amount: '3000000',
    reason: 'Bổ sung cho gói giám sát hệ thống.',
    end: 'DECLINED',
  },
  {
    key: 'ARQ-5',
    department: 'ENG',
    kind: 'SUPPLEMENT',
    amount: '18000000',
    reason: 'Bổ sung cho gia hạn công cụ phát triển năm nay.',
    end: 'SUBMITTED',
  },
  {
    key: 'ARQ-6',
    department: 'DES',
    kind: 'RETURN',
    amount: '500000',
    reason: 'Trả lại khoản dự kiến không còn cần.',
    end: 'SUBMITTED',
  },
];

interface RequestRow {
  id: string;
  reason: string;
  state: string;
  adjustmentId: string | null;
}

interface AdjustmentRow {
  id: string;
  state: string;
}

const textOf = (ctx: DemoRunContext, spec: RequestSpec): string => `${tag(ctx, spec.key)} ${spec.reason}`;

async function headOf(ctx: DemoRunContext, department: string): Promise<string> {
  return as(ctx, ctx.fixture.departments.find((candidate) => candidate.code === department)?.head ?? '');
}

async function send(ctx: DemoRunContext, spec: RequestSpec): Promise<RequestRow> {
  return ctx.api.call<RequestRow>(await headOf(ctx, spec.department), 'POST', '/budget-adjustment-requests', {
    year: yearOf(ctx).year,
    costCenterId: ctx.ids.costCenters.get(spec.department) ?? '',
    kind: spec.kind,
    amount: money(spec.amount),
    reason: textOf(ctx, spec),
  });
}

/** Finance makes the adjustment from the request, on the side its kind names. */
async function adjust(ctx: DemoRunContext, finance: string, spec: RequestSpec, requestId: string): Promise<string> {
  const costCenter = ctx.ids.costCenters.get(spec.department) ?? '';
  const made = await ctx.api.call<AdjustmentRow>(finance, 'POST', '/budget-adjustments', {
    year: yearOf(ctx).year,
    kind: spec.kind,
    ...(spec.kind === 'SUPPLEMENT' ? { toCostCenterId: costCenter } : { fromCostCenterId: costCenter }),
    amount: money(spec.amount),
    reason: textOf(ctx, spec),
    adjustmentRequestId: requestId,
  });

  return made.id;
}

async function approve(ctx: DemoRunContext, adjustmentId: string): Promise<void> {
  const approver = await as(ctx, ctx.fixture.approvalRoles.SPENDING_APPROVER);
  await ctx.api.call(approver, 'POST', `/budget-adjustments/${adjustmentId}/decision`, { decision: 'APPROVE' });
}

/** Takes one request from where an earlier run left it to the end its spec names. */
async function carryOn(
  ctx: DemoRunContext,
  finance: string,
  spec: RequestSpec,
  request: RequestRow,
  pending: ReadonlySet<string>,
): Promise<boolean> {
  if (request.state === 'SUBMITTED') {
    if (spec.end === 'SUBMITTED') return false;
    if (spec.end === 'DECLINED') {
      await ctx.api.call(finance, 'POST', `/budget-adjustment-requests/${request.id}/decline`, {
        reason: `${tag(ctx, spec.key)} Chưa còn phần chưa phân bổ cho khoản này.`,
      });

      return true;
    }
    const adjustmentId = await adjust(ctx, finance, spec, request.id);
    if (spec.end === 'ADJUSTMENT_APPROVED') await approve(ctx, adjustmentId);

    return true;
  }
  if (spec.end === 'ADJUSTMENT_APPROVED' && request.adjustmentId !== null && pending.has(request.adjustmentId)) {
    await approve(ctx, request.adjustmentId);

    return true;
  }

  return false;
}

async function oneRequest(
  ctx: DemoRunContext,
  finance: string,
  spec: RequestSpec,
  known: { requests: readonly RequestRow[]; pending: ReadonlySet<string> },
): Promise<Result> {
  const found = known.requests.find((row) => row.reason.startsWith(tag(ctx, spec.key)));
  if (ctx.mode === 'plan') return { status: found ? 'present' : 'planned', label: spec.key };
  const request = found ?? (await send(ctx, spec));
  const moved = await carryOn(ctx, finance, spec, request, known.pending);

  return { status: found && !moved ? 'present' : 'done', label: spec.key };
}

async function adjustmentRequests(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const year = yearOf(ctx).year;
  const requests = await listAll<RequestRow>(ctx, finance, `/budget-adjustment-requests?year=${year}`);
  const adjustments = await listAll<AdjustmentRow>(ctx, finance, `/budget-adjustments?year=${year}&state=PENDING`);
  const known = { requests, pending: new Set(adjustments.map((row) => row.id)) };
  const results: Result[] = [];
  for (const spec of ADJUSTMENT_REQUESTS) results.push(await oneRequest(ctx, finance, spec, known));

  return summarize(results);
}

export const BUDGET_LITE_ADJUSTMENT_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.budget-lite-adjustment',
    title:
      'Trưởng phòng đề nghị điều chỉnh ngân sách: đang chờ, đã lập điều chỉnh (chờ và đã duyệt), bị từ chối (budget-lite H3)',
    needs: ['budget.year', 'org.approval-roles', 'demo.budget-adjustments'],
    run: adjustmentRequests,
  },
];
