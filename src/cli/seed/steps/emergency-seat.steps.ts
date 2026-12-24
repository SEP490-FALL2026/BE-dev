import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import { as, summarize } from '../demo-step-kit';

const ACCOUNTS = [
  { subscription: 'google-workspace', plan: 'gws-business-standard', holder: 'NV-ITA1', selectLine: true },
  { subscription: 'canva', plan: 'canva-teams', holder: 'NV-ITA2', selectLine: false },
] as const;

interface Subscription {
  workspace: { id: string } | null;
  lines: Array<{ id: string; plan: { id: string }; closedOn: string | null }>;
}

interface Workspace {
  updatedAt: string;
  ownerLimit: number | null;
  adminLimit: number | null;
  ownerTransferProcedure: string | null;
  ownerAccountEmail: string | null;
  adminNote: string | null;
  responsibleItAdmin: { employeeId: string } | null;
  primaryOwner: { employeeId: string } | null;
  admins: Array<{ employeeId: string; role: 'OWNER' | 'ADMIN' }>;
  emergencyAccount: {
    identity: string;
    occupiesSeat: boolean;
    holder: { employeeId: string };
    seatState: 'NOT_OCCUPYING' | 'LINE_NOT_CHOSEN' | 'OCCUPYING';
    subscriptionLine: { id: string } | null;
  } | null;
}

interface EmergencyAccountTarget {
  identity: string;
  holderEmployeeId: string;
  planId: string;
  subscriptionLineId: string | null;
}

function accountMatches(account: NonNullable<Workspace['emergencyAccount']>, target: EmergencyAccountTarget): boolean {
  const seatState = target.subscriptionLineId === null ? 'LINE_NOT_CHOSEN' : 'OCCUPYING';
  return (
    account.identity === target.identity &&
    account.occupiesSeat &&
    account.holder.employeeId === target.holderEmployeeId &&
    account.seatState === seatState &&
    (account.subscriptionLine?.id ?? null) === target.subscriptionLineId
  );
}

async function applyAccount(ctx: DemoRunContext, spec: (typeof ACCOUNTS)[number]): Promise<StepOutcome['status']> {
  const subscriptionId = ctx.ids.subscriptions.get(spec.subscription);
  const planId = ctx.ids.plans.get(spec.plan);
  const holderEmployeeId = ctx.ids.employees.get(spec.holder);
  if (!subscriptionId || !planId || !holderEmployeeId) return ctx.mode === 'plan' ? 'planned' : 'conflict';

  const reader = await as(ctx, spec.holder);
  const subscription = await ctx.api.call<Subscription>(reader, 'GET', `/subscriptions/${subscriptionId}`);
  if (!subscription.workspace) return 'conflict';
  const line = spec.selectLine
    ? subscription.lines.find((row) => row.plan.id === planId && row.closedOn === null)
    : null;
  if (spec.selectLine && !line) return 'conflict';

  const path = `/workspaces/${subscription.workspace.id}`;
  const workspace = await ctx.api.call<Workspace>(reader, 'GET', path);
  const target = {
    planId,
    holderEmployeeId,
    identity: `emergency-${spec.plan}@${ctx.fixture.emailDomain}`,
    subscriptionLineId: line?.id ?? null,
  };
  return reconcileAccount(ctx, path, workspace, target);
}

async function reconcileAccount(
  ctx: DemoRunContext,
  path: string,
  workspace: Workspace,
  target: EmergencyAccountTarget,
): Promise<StepOutcome['status']> {
  if (workspace.emergencyAccount) return accountMatches(workspace.emergencyAccount, target) ? 'present' : 'conflict';
  if (ctx.mode === 'plan') return 'planned';

  const responsible = ctx.fixture.people.find(
    (person) => ctx.ids.employees.get(person.code) === workspace.responsibleItAdmin?.employeeId,
  );
  if (!responsible) return 'conflict';
  const writer = await as(ctx, responsible.code);
  const { identity, holderEmployeeId, planId, subscriptionLineId } = target;
  const emergencyAccount = { identity, occupiesSeat: true, holderEmployeeId, lastReviewedOn: ctx.today };
  if (subscriptionLineId !== null) {
    await ctx.api.call(writer, 'PATCH', path, {
      expectedUpdatedAt: workspace.updatedAt,
      emergencyAccount: { ...emergencyAccount, subscriptionLineId },
    });
  } else {
    if (!workspace.primaryOwner) return 'conflict';
    const { ownerLimit, adminLimit, ownerTransferProcedure, ownerAccountEmail, adminNote } = workspace;
    await ctx.api.call(writer, 'PUT', `/plans/${planId}/workspace-profile`, {
      primaryOwnerEmployeeId: workspace.primaryOwner.employeeId,
      members: workspace.admins.map(({ employeeId, role }) => ({ employeeId, role })),
      ownerLimit,
      adminLimit,
      ownerTransferProcedure,
      ownerAccountEmail,
      adminNote,
      emergencyAccount,
    });
  }
  return 'done';
}

export const EMERGENCY_SEAT_STEP: DemoStep = {
  key: 'demo.emergency-seats',
  title: 'Khai tài khoản khẩn cấp cho Google Workspace và Canva',
  needs: ['catalog.subscriptions', 'requests.R58', 'requests.R59'],
  run: async (ctx) => {
    const results = [];
    for (const spec of ACCOUNTS) results.push({ status: await applyAccount(ctx, spec), label: spec.plan });
    return summarize(results);
  },
};
