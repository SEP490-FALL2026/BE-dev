import { randomUUID } from 'node:crypto';
import type { DemoRunContext } from '../../../src/cli/seed/demo-run.types';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import { subscriptionBody } from '../../../src/cli/seed/steps/catalog.steps';
import { seedUsageEvidence } from '../ghost-seat-usage-evidence';
import type { FlowWorld } from './flow-world';

/** The one annual subscription the rightsizing flows work on, made by the flow itself (the demo dataset has none: its plans are paid by the month). */
export const ANNUAL = {
  application: 'Flow Studio',
  plan: 'Team',
  /** How the screens and `subscriptionOf` name it: the application and the plan. */
  name: 'Flow Studio Team',
  /** Seats bought for the year. */
  bought: 18,
  /** Days from today to the renewal day; with the 30 days of notice the deadline is 20 days away and the point of adjustment opened 10 days ago. */
  renewalInDays: 50,
} as const;

/** The people who hold a seat of it from the start (the first is NV-DES2, whose seat the head already decided to take back), and the days some seats end in. */
const HOLDERS: { code: string; endInDays?: number }[] = [
  { code: 'NV-DES2' },
  { code: 'NV-DES1' },
  { code: 'NV-DESH' },
  { code: 'NV-ENG2' },
  { code: 'NV-ENGH' },
  { code: 'NV-FIN1' },
  { code: 'NV-FINH' },
  { code: 'NV-ITA1' },
  // These four end before the renewal day: they are in effect today and not needed after it.
  { code: 'NV-ENG1', endInDays: 25 },
  { code: 'NV-CEO', endInDays: 30 },
  { code: 'NV-ENG5', endInDays: 20 },
  { code: 'NV-ITA2', endInDays: 35 },
];

export interface AnnualSubscription {
  subscriptionId: string;
  planId: string;
  /** The seats in effect today (the holders above). */
  held: number;
  /** The id of the revocation task of the seat the head already decided to take back (NV-DES2). */
  decidedRevocationTaskId: string;
}

/** The run the recommendations of a flow hang on (the pass of the rules is not part of what a flow proves). */
async function ruleRun(world: FlowWorld): Promise<string> {
  return (
    await world.facts.one<{ id: string }>(
      `INSERT INTO ghost_seat_rule_runs (organization_id, rule_set, period_key, status, finished_at)
       SELECT id, 'G3_G4', $1, 'COMPLETED', now() FROM organizations RETURNING id`,
      [`flow-annual-${randomUUID()}`],
    )
  ).id;
}

/**
 * A `G4` recommendation of the review tier for the seat a person holds on the subscription, as the weekly pass of `G3`/`G4` makes it; the
 * queue of the head picks it up on the next sweep of `ghostSeatQueue`.
 */
export async function recommendIdleSeat(
  world: FlowWorld,
  subscriptionId: string,
  employeeCode: string,
): Promise<{ id: string; employeeId: string }> {
  const employeeId = await world.facts.employeeId(employeeCode);
  const seat = await world.facts.one<{ id: string; plan_id: string; application_id: string }>(
    `SELECT a.id, a.plan_id, p.application_id FROM license_assignments a JOIN plans p ON p.id = a.plan_id
      WHERE a.employee_id = $1 AND a.kind = 'PERSONAL' AND a.subscription_id = $2`,
    [employeeId, subscriptionId],
  );
  const id = randomUUID();
  await world.ctx.sql.query(
    `INSERT INTO ghost_seat_recommendations (id, organization_id, "group", state, tier, application_id, plan_id, assignment_id,
       seat_chain_id, employee_id, evidence, created_run_id, confidence, activity_status, inactive_days)
     SELECT $1, organization_id, 'G4', 'OPEN', 'REVIEW', $3, $4, $2, $2, $5, $7::jsonb, $6, 'HIGH', 'INACTIVE', 70
       FROM employees WHERE id = $5`,
    [
      id,
      seat.id,
      seat.application_id,
      seat.plan_id,
      employeeId,
      await ruleRun(world),
      JSON.stringify(seedUsageEvidence('G4', employeeId, seat.plan_id)),
    ],
  );

  return { id, employeeId };
}

/** A seat of the subscription for a person, as a finished grant leaves it, from the day the subscription starts and ending on `endInDays`. */
async function holdSeat(world: FlowWorld, subscriptionId: string, code: string, endInDays?: number): Promise<void> {
  const department = SHARED_DEMO_V5.people.find((person) => person.code === code)?.department;
  if (!department) throw new Error(`${code} has no department in the dataset`);
  await world.ctx.sql.query(
    `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
       normalized_account_identifier, valid_from, valid_from_basis, owning_department_id, created_by_app_user_id, expected_end_date)
     SELECT gen_random_uuid(), s.organization_id, 'PERSONAL', 'REQUEST', s.plan_id, s.id, e.id, e.work_email, e.normalized_work_email,
            s.start_date, 'RECORDED', (SELECT id FROM departments WHERE code = $3), $4::uuid, $5::date
       FROM subscriptions s JOIN employees e ON e.employee_code = $2 WHERE s.id = $1`,
    [subscriptionId, code, department, randomUUID(), endInDays === undefined ? null : world.calls.inDays(endInDays)],
  );
}

/**
 * Makes the annual subscription of the rightsizing flows through the routes the IT Admin uses (an application with its plan, the two people who
 * administer it at the vendor, the subscription with its notice), puts the seats of its holders in the pool as a finished grant does, and has the head
 * of Design decide to take back the seat of NV-DES2 (a revocation waits for its grace). Returns what the scenarios read. The IT Admin in charge is NV-ITA2.
 */
export async function buildAnnualSubscription(world: FlowWorld): Promise<AnnualSubscription> {
  const { calls, facts } = world;
  const owner = 'NV-ITA2';
  const groups = calls.data<{ items: { id: string; name: string }[] }>(await calls.get(owner, '/functional-groups'));
  const group = groups.items.find((item) => item.name === 'Thiết kế & sáng tạo');
  if (!group) throw new Error('The installation has no functional group of design');
  const application = await calls.post(owner, '/applications', {
    name: ANNUAL.application,
    functionalGroupId: group.id,
    vendorName: 'Flow Vendor',
    dataSensitivity: 'MEDIUM',
    plan: {
      name: ANNUAL.plan,
      provisioningType: 'K2',
      dataLossOnRemoval: false,
      controlLevel: 'FULL',
      sharingPolicy: 'NOT_ALLOWED',
      referencePrice: { amount: '375000', currency: 'VND' },
      referenceCommitmentMonths: 12,
    },
  });
  if (application.status !== 201) throw new Error(`application answered ${application.status}`);
  const planId = (
    await facts.one<{ id: string }>(
      `SELECT p.id FROM plans p JOIN applications a ON a.id = p.application_id WHERE a.name = $1 AND p.name = $2`,
      [ANNUAL.application, ANNUAL.plan],
    )
  ).id;
  // The company administers the plan at the vendor: two IT Admins on its workspace before a subscription of it is active.
  const [primary, other] = [await facts.employeeId(owner), await facts.employeeId('NV-ITA1')];
  const profile = await calls.put(owner, `/plans/${planId}/workspace-profile`, {
    primaryOwnerEmployeeId: primary,
    members: [
      { employeeId: primary, role: 'OWNER' },
      { employeeId: other, role: 'ADMIN' },
    ],
    ownerAccountEmail: 'it-flow-studio@saoviet.example',
  });
  if (profile.status >= 300) throw new Error(`workspace profile answered ${profile.status}`);

  // The body is the one the seed writes for an annual subscription (`subscriptionBody`), so the two never drift apart.
  const context = {
    today: calls.today(),
    fixture: { seats: [] },
    ids: { plans: new Map() },
  } as unknown as DemoRunContext;
  const created = await calls.post(
    owner,
    '/subscriptions',
    subscriptionBody(
      context,
      {
        key: 'flow-annual',
        plan: 'flow-studio-team',
        kind: 'TERM',
        unitPrice: { amount: '4500000', currency: 'VND' },
        billingCycle: 'ANNUAL',
        termMonths: 12,
        noticePeriodDays: 30,
        renewalInDays: ANNUAL.renewalInDays,
        responsible: owner,
        freeAfterBaseline: 0,
        quantity: ANNUAL.bought,
      },
      planId,
    ),
  );
  if (created.status !== 201)
    throw new Error(`subscription answered ${created.status}: ${JSON.stringify(created.body)}`);
  const subscription = calls.data<{ id: string; status: string; updatedAt: string }>(created);
  if (subscription.status !== 'ACTIVE') {
    const completed = await calls.post(owner, `/subscriptions/${subscription.id}/completions`);
    if (completed.status >= 300) throw new Error(`completion answered ${completed.status}`);
  }

  for (const holder of HOLDERS) await holdSeat(world, subscription.id, holder.code, holder.endInDays);

  // The head of Design already decided to take back their own seat (NV-DESH), since NV-DES2 is on long leave in v6: its revocation waits for the grace.
  const decided = await recommendIdleSeat(world, subscription.id, 'NV-DESH');
  await world.clock.sweep('ghostSeatQueue');
  const decision = await calls.post('NV-DESH', '/ghost-seat-decisions', {
    items: [{ recommendationId: decided.id }],
    choice: 'RECLAIM',
    reason: 'Không dùng từ hơn hai tháng',
  });
  if (decision.status !== 201)
    throw new Error(`decision answered ${decision.status}: ${JSON.stringify(decision.body)}`);
  const [item] = calls.data<{ items: { revocationTaskId: string }[] }>(decision).items;

  return {
    subscriptionId: subscription.id,
    planId,
    held: HOLDERS.length,
    decidedRevocationTaskId: item.revocationTaskId,
  };
}
