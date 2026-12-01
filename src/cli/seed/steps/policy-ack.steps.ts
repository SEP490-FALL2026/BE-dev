import { as, listAll, summarize } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';

type Result = { status: StepOutcome['status']; label: string };

interface PolicyRow {
  code: string;
  myAcknowledgement: 'PENDING' | 'DONE' | 'NOT_REQUIRED';
}

/** The policies a person still owes an acknowledgement of, read as that person: the list says PENDING, DONE or NOT_REQUIRED for each. */
async function pendingOf(ctx: DemoRunContext, email: string): Promise<string[]> {
  const rows = await listAll<PolicyRow>(ctx, email, '/policies');

  return rows.filter((row) => row.myAcknowledgement === 'PENDING').map((row) => row.code);
}

async function acknowledgeFor(ctx: DemoRunContext, code: string): Promise<Result> {
  const email = await as(ctx, code);
  const pending = await pendingOf(ctx, email);
  if (pending.length === 0) return { status: 'present', label: code };
  if (ctx.mode === 'plan') return { status: 'planned', label: code };
  for (const policy of pending) await ctx.api.call(email, 'POST', `/policies/${policy}/acknowledgements`);

  return { status: 'done', label: code };
}

/**
 * Every demo account reads the policies it owes, except the people the fixture leaves unacknowledged on purpose: they meet the screen that asks
 * for the acknowledgement (SEED-TABLE §3.15). The Super Admin and a person who cannot sign in (a locked or invited account) are left alone.
 */
async function acknowledgements(ctx: DemoRunContext): Promise<StepOutcome> {
  const left = new Set(ctx.fixture.policyUnacknowledged ?? []);
  // A locked account and the person whose access is blocked from today cannot sign in.
  const locked = new Set([
    ...ctx.fixture.accountStates.locked.map((row) => row.employee),
    ...(ctx.fixture.abruptDeparture.kind === 'OFFBOARDING' ? [ctx.fixture.abruptDeparture.employee] : []),
  ]);
  const results: Result[] = [];
  for (const person of ctx.fixture.people) {
    if (person.account === null || left.has(person.code) || locked.has(person.code)) continue;
    results.push(await acknowledgeFor(ctx, person.code));
  }

  return summarize(results);
}

export const POLICY_ACK_STEPS: readonly DemoStep[] = [
  {
    key: 'policy.acknowledgements',
    title: 'Các tài khoản đọc chính sách đang áp, trừ hai người để chờ xác nhận (Người dùng)',
    needs: ['demo.policy-reacknowledgement', 'org.accounts'],
    run: acknowledgements,
  },
];
