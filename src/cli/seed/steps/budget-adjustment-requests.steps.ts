import { as, listAll, summarize, tag, yearOf } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import { transferBody, transferWithCode } from './budget-adjustments.steps';
import { proposalFile } from './budget-files';
import { uploadBudgetFile } from './file-kit';
import { financePerson, money } from './finance-kit';

type Result = { status: StepOutcome['status']; label: string };

interface RequestSpec {
  key: string;
  /** The department whose head sends it. */
  department: string;
  direction: 'GIVE' | 'ASK';
  /** The department a GIVE would move to. */
  counterpart?: string;
  amount: string;
  reason: string;
  end: 'SUBMITTED' | 'TRANSFERRED' | 'DECLINED';
  /** What Finance transfers from a request that ends TRANSFERRED: the other side and the amount are Finance's. */
  transfer?: { from: string; to: string; amount: string };
}

/**
 * budget-review-v2 R2, SPEC 9: two requests of each end. One waits for each Cost Center at a time, so those that wait come after those Finance answers in the same
 * department. The transfers take little, and from ENG, which has room.
 */
export const ADJUSTMENT_REQUESTS: readonly RequestSpec[] = [
  {
    key: 'ARQ-1',
    department: 'ENG',
    direction: 'GIVE',
    counterpart: 'DES',
    amount: '1500000',
    reason: 'Chuyển phần chưa dùng của gói công cụ thử nghiệm sang phòng Thiết kế.',
    end: 'TRANSFERRED',
    transfer: { from: 'ENG', to: 'DES', amount: '1000000' },
  },
  {
    key: 'ARQ-2',
    department: 'DES',
    direction: 'ASK',
    amount: '1200000',
    reason: 'Xin thêm ngân sách cho một ghế thiết kế trong quý.',
    end: 'TRANSFERRED',
    transfer: { from: 'ENG', to: 'DES', amount: '800000' },
  },
  {
    key: 'ARQ-3',
    department: 'FIN',
    direction: 'ASK',
    amount: '1500000',
    reason: 'Xin thêm cho công cụ đối soát.',
    end: 'DECLINED',
  },
  {
    key: 'ARQ-4',
    department: 'ENG',
    direction: 'GIVE',
    counterpart: 'FIN',
    amount: '600000',
    reason: 'Chuyển khoản dự kiến không dùng sang phòng Tài chính.',
    end: 'DECLINED',
  },
  {
    key: 'ARQ-5',
    department: 'ENG',
    direction: 'GIVE',
    counterpart: 'DES',
    amount: '2000000',
    reason: 'Còn dư gói giám sát hệ thống, đề nghị chuyển cho phòng Thiết kế.',
    end: 'SUBMITTED',
  },
  {
    key: 'ARQ-6',
    department: 'FIN',
    direction: 'ASK',
    amount: '300000',
    reason: 'Xin thêm cho gia hạn phần mềm kế toán.',
    end: 'SUBMITTED',
  },
];

interface RequestRow {
  id: string;
  reason: string;
  state: string;
}

const textOf = (ctx: DemoRunContext, spec: RequestSpec): string => `${tag(ctx, spec.key)} ${spec.reason}`;

async function send(ctx: DemoRunContext, spec: RequestSpec): Promise<RequestRow> {
  const head = ctx.fixture.departments.find((candidate) => candidate.code === spec.department)?.head ?? '';
  const unit = (department: string) => ctx.ids.costCenters.get(department) ?? '';
  const headEmail = await as(ctx, head);
  let askFiles: { attachmentIds: string[]; formAttachmentId: string } | undefined;
  if (spec.direction === 'ASK') {
    const file = await uploadBudgetFile(
      ctx,
      headEmail,
      '/budget-adjustment-requests/attachments',
      await proposalFile(ctx, headEmail, { department: spec.department, amount: spec.amount }, yearOf(ctx).year),
    );
    askFiles = { attachmentIds: [file], formAttachmentId: file };
  }

  return ctx.api.call<RequestRow>(headEmail, 'POST', '/budget-adjustment-requests', {
    year: yearOf(ctx).year,
    costCenterId: unit(spec.department),
    direction: spec.direction,
    ...(spec.counterpart ? { counterpartCostCenterId: unit(spec.counterpart) } : {}),
    amount: money(spec.amount),
    reason: textOf(ctx, spec),
    ...(askFiles ?? {}),
  });
}

/** Finance answers a request that waits as its spec ends: a transfer made from it with the code of the mail, or a refusal with the reason. */
async function answer(ctx: DemoRunContext, finance: string, spec: RequestSpec, requestId: string): Promise<void> {
  if (spec.transfer) {
    await transferWithCode(ctx, finance, {
      ...transferBody(ctx, spec.transfer, textOf(ctx, spec)),
      adjustmentRequestId: requestId,
    });
  } else if (spec.end === 'DECLINED') {
    await ctx.api.call(finance, 'POST', `/budget-adjustment-requests/${requestId}/decline`, {
      reason: `${tag(ctx, spec.key)} Chưa thu xếp được nguồn cho đề nghị này.`,
    });
  }
}

async function oneRequest(
  ctx: DemoRunContext,
  finance: string,
  existing: readonly RequestRow[],
  spec: RequestSpec,
): Promise<Result> {
  const label = spec.key;
  const found = existing.find((row) => row.reason.startsWith(tag(ctx, spec.key)));
  if (found?.state === spec.end) return { status: 'present', label };
  if (found && found.state !== 'SUBMITTED') {
    return { status: 'conflict', label: `${label} đang ${found.state}, fixture cần ${spec.end}` };
  }
  if (ctx.mode === 'plan') return { status: 'planned', label };
  const request = found ?? (await send(ctx, spec));
  await answer(ctx, finance, spec, request.id);

  return { status: 'done', label };
}

/** The requests of the heads, after the transfers of the fixture: some Finance answered, some that still wait for it. */
async function adjustmentRequests(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const existing = await listAll<RequestRow>(ctx, finance, `/budget-adjustment-requests?year=${yearOf(ctx).year}`);
  const results: Result[] = [];
  for (const spec of ADJUSTMENT_REQUESTS) results.push(await oneRequest(ctx, finance, existing, spec));

  return summarize(results);
}

export const BUDGET_ADJUSTMENT_REQUEST_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.budget-adjustment-requests',
    title: 'Trưởng phòng đề nghị chuyển ngân sách: đang chờ, đã được Finance chuyển, bị từ chối (SBF-11)',
    needs: ['budget.year', 'org.approval-roles', 'demo.budget-adjustments'],
    run: adjustmentRequests,
  },
];
