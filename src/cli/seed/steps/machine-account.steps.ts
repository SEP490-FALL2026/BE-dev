import { as, listAll } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';

async function flagTrap(ctx: DemoRunContext): Promise<StepOutcome> {
  if (!ctx.fixture.seats.some((seat) => seat.subscription === 'jira' && seat.holder === 'NV-ITA2'))
    return { status: 'present', detail: 'No Jira machine-account trap in this fixture' };
  const employeeId = ctx.ids.employees.get('NV-ITA2');
  const subscriptionId = ctx.ids.subscriptions.get('jira');
  if (!employeeId || !subscriptionId) return { status: 'conflict', detail: 'Jira or ITA2 is missing' };
  const email = await as(ctx, 'NV-ITA1');
  const seats = await listAll<{ id: string; employeeId: string; isMachineAccount: boolean }>(
    ctx,
    email,
    `/license-assignments?subscriptionId=${subscriptionId}&employeeId=${employeeId}`,
  );
  if (seats.length !== 1 || seats[0].employeeId !== employeeId)
    return { status: 'conflict', detail: 'Expected exactly one Jira seat held by ITA2' };
  if (seats[0].isMachineAccount) return { status: 'present', detail: 'ITA2 Jira machine-account flag is set' };
  if (ctx.mode === 'plan') return { status: 'planned', detail: 'Flag ITA2 Jira as a machine account' };
  await ctx.api.call(email, 'POST', `/license-assignments/${seats[0].id}/machine-account`, {
    isMachineAccount: true,
    note: `[${ctx.fixture.marker}] TC-2: Jira seat used by the IT automation account`,
  });
  return { status: 'done', detail: 'ITA1 flagged ITA2 Jira as a machine account' };
}

export const MACHINE_ACCOUNT_STEPS: readonly DemoStep[] = [
  {
    key: 'machine-accounts.traps',
    title: 'TC-2: ITA1 flags the Jira machine account held by ITA2',
    needs: ['catalog.baseline-close', 'org.accounts', 'org.it-admins'],
    run: flagTrap,
  },
];
