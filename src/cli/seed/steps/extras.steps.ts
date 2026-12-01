import { as, listAll, summarize, tag } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoDraft } from '../fixture/demo-fixture.types';
import { termBody } from './request.steps';

async function draft(ctx: DemoRunContext): Promise<StepOutcome> {
  const spec = ctx.fixture.draft;
  const email = await as(ctx, spec.requester);
  const planId = ctx.ids.plans.get(spec.plan);
  const drafts = await listAll<{ planId: string | null; kind: string }>(ctx, email, '/access-requests/drafts');
  if (drafts.some((row) => row.planId === planId && row.kind === 'INDIVIDUAL'))
    return { status: 'present', detail: spec.requester };
  if (ctx.mode === 'plan') return { status: 'planned', detail: `lưu nháp của ${spec.requester}` };
  await ctx.api.call(email, 'POST', '/access-requests/drafts', {
    kind: 'INDIVIDUAL',
    planId,
    businessReason: `${tag(ctx, 'DRAFT')} Bản nháp chưa gửi: phòng chưa có Cost Center nên chưa gửi được.`,
    ...termBody(spec.termMonths),
  });

  return { status: 'done', detail: spec.requester };
}

/** The drafts of the dataset, saved by their owners; a draft is the dataset's when one of its kind, plan and number of people is on the list (D01, D02, G04). */
async function saveDraft(
  ctx: DemoRunContext,
  spec: DemoDraft,
): Promise<{ status: StepOutcome['status']; label: string }> {
  const email = await as(ctx, spec.requester);
  const planId = ctx.ids.plans.get(spec.plan);
  const people = spec.beneficiaries?.length ?? 1;
  const drafts = await listAll<{ planId: string; kind: string; beneficiaryCount: number }>(
    ctx,
    email,
    '/access-requests/drafts',
  );
  if (drafts.some((row) => row.planId === planId && row.kind === spec.kind && row.beneficiaryCount === people))
    return { status: 'present', label: spec.key };
  if (ctx.mode === 'plan') return { status: 'planned', label: spec.key };
  await ctx.api.call(email, 'POST', '/access-requests/drafts', {
    kind: spec.kind,
    planId,
    ...(spec.kind === 'GROUP'
      ? { lines: (spec.beneficiaries ?? []).map((code) => ({ employeeId: ctx.ids.employees.get(code) })) }
      : {}),
    businessReason: `${tag(ctx, spec.key)} ${spec.reason}`,
    ...termBody(spec.termMonths),
  });

  return { status: 'done', label: spec.key };
}

async function drafts(ctx: DemoRunContext): Promise<StepOutcome> {
  const results = [];
  for (const spec of ctx.fixture.drafts ?? []) results.push(await saveDraft(ctx, spec));

  return summarize(results);
}

export function draftSteps(): DemoStep[] {
  return [
    {
      key: 'requests.drafts',
      title: 'Bản nháp chưa gửi: hai đơn lẻ và một nhóm (người xin, trưởng phòng)',
      needs: ['catalog.plans', 'org.accounts', 'finance.cost-centers', 'org.heads'],
      run: drafts,
    },
  ];
}

export function extraSteps(): DemoStep[] {
  return [
    {
      key: 'requests.draft',
      title: 'Bản nháp yêu cầu chưa gửi',
      needs: ['catalog.plans', 'org.accounts', 'finance.cost-centers'],
      run: draft,
    },
  ];
}
