import { SubscriptionLineRepo } from '../../../src/modules/catalog/subscription-line/subscription-line.repo';
import { Barrier } from '../../support/concurrency-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RenewalHarness } from '../../support/renewal-harness';
import { lineWorld } from '../../support/w3-lines-world';

const h = new RenewalHarness();
const oldStart = '2026-09-01';
const oldEnd = '2026-11-30';
const nextStart = '2026-12-01';

async function competingPeriods(twoPlans = false) {
  const world = await lineWorld(h.ctx.sql);
  const { vendorId, workspaceId } = await world.vendor('Figma');
  const plan = await world.plan(vendorId, 'Figma X');
  const other = twoPlans ? await world.plan(vendorId, 'Figma Y') : undefined;
  await h.ctx.sql.query('UPDATE workspaces SET responsible_it_admin_employee_id = $2 WHERE id = $1', [
    workspaceId,
    h.it1.employeeId,
  ]);

  async function period(label: string, plans: string[]) {
    const id = await world.period(plans[0], workspaceId, {
      startDate: oldStart,
      endDate: oldEnd,
      quantity: plans.length,
    });
    await h.ctx.sql.query(
      `UPDATE subscriptions SET responsible_it_admin_employee_id = $2, billing_cycle = 'ANNUAL', commitment_term_months = 12,
         renewal_date = $3, notice_deadline = '2026-11-25' WHERE id = $1`,
      [id, h.it1.employeeId, oldEnd],
    );
    const lines: string[] = [];
    for (const [index, planId] of plans.entries()) {
      const line = await world.line(id, workspaceId, planId, {
        ledgerOpenedOn: oldStart,
        closedOn: oldEnd,
        closedReason: 'ENDED',
      });
      await world.adjust(line, oldStart, 1);
      await world.seat(id, planId, await world.person(`${label}-${index}`), oldStart);
      lines.push(line);
    }
    return { id, lines };
  }

  const first = await period('FIRST', other ? [plan, other] : [plan]);
  const second = await period('SECOND', other ? [other, plan] : [plan]);
  return { plan, other, workspaceId, first, second };
}

function renew(period: { id: string; lines: string[] }) {
  const price = { amount: '375000', currency: 'VND' };
  return h.propose({
    subscriptionId: period.id,
    lines: period.lines.map((subscriptionLineId) => ({ subscriptionLineId, quantity: 1 })),
    outcome: 'AS_DECIDED',
    nextPeriod: {
      lines: period.lines.map((subscriptionLineId) => ({ subscriptionLineId, quantity: 1, monthlyUnitPrice: price })),
      billingCycle: 'ANNUAL',
      startDate: nextStart,
      endDate: '2027-11-30',
      noticeDeadline: '2027-11-20',
      autoRenew: true,
      allowsMidTermReduction: false,
    },
  });
}

async function newPeriods(...previous: string[]) {
  return (
    await h.ctx.sql.query<{ id: string; renewed_from_id: string }>(
      'SELECT id, renewed_from_id FROM subscriptions WHERE renewed_from_id = ANY($1::uuid[])',
      [previous],
    )
  ).rows;
}

describe('renewals that compete to serve the same workspace plan (PostgreSQL)', () => {
  beforeAll(async () => h.start(), 240000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-G7d gives a conflict naming the subscription that already serves the plan', async () => {
    const { first, second, plan } = await competingPeriods();
    pretendBusinessToday(h.ctx.app, '2026-12-15');
    await renew(first).expect(201);
    const [winner] = await newPeriods(first.id);
    const refused = await renew(second);
    expect({ status: refused.status, code: h.codeOf(refused) }).toEqual({
      status: 409,
      code: 'SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED',
    });
    expect(h.detailsOf(refused)).toEqual({ planId: plan, subscriptionId: winner.id });
    expect(await newPeriods(first.id, second.id)).toEqual([winner]);
    const { rows } = await h.ctx.sql.query(
      'SELECT closed_on::text AS day, closed_reason AS reason FROM subscription_lines WHERE id = $1',
      [second.lines[0]],
    );
    expect(rows).toEqual([{ day: oldEnd, reason: 'ENDED' }]);
  });

  it.each([false, true])(
    'VD-G7e resolves concurrent continuations (two plans in opposite order = %s)',
    async (twoPlans) => {
      const fixture = await competingPeriods(twoPlans);
      const { first, second, workspaceId } = fixture;
      pretendBusinessToday(h.ctx.app, '2026-12-15');
      const lines = h.ctx.app.get(SubscriptionLineRepo);
      const original = lines.insert.bind(lines);
      const barrier = new Barrier(2);
      const firstOldLines = new Set([first.lines[0], second.lines[0]]);
      const spy = jest.spyOn(lines, 'insert').mockImplementation(async (tx, input) => {
        if (
          input.workspaceId !== workspaceId ||
          !input.renewedFromLineId ||
          !firstOldLines.has(input.renewedFromLineId)
        ) {
          return original(tx, input);
        }
        if (!twoPlans) await barrier.wait();
        const result = await original(tx, input);
        if (twoPlans) await barrier.wait();
        return result;
      });

      const responses = await Promise.all([renew(first), renew(second)]);
      spy.mockRestore();
      const results = responses.map((response) => response.status).sort();
      expect(results[0]).toBe(201);
      expect(twoPlans ? [409, 503] : [409]).toContain(results[1]);
      const [winner] = await newPeriods(first.id, second.id);
      expect(await newPeriods(first.id, second.id)).toHaveLength(1);
      const losingResponse = responses.find((response) => response.status !== 201);
      if (!losingResponse) throw new Error('Both renewals succeeded');
      const loser = winner.renewed_from_id === first.id ? second : first;
      const conflict = losingResponse.status === 503 ? await renew(loser) : losingResponse;
      expect(conflict.status).toBe(409);
      expect(h.codeOf(conflict)).toBe('SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED');
      const details = h.detailsOf(conflict);
      expect([fixture.plan, fixture.other]).toContain(details.planId);
      expect([winner.id, null]).toContain(details.subscriptionId);
      const { rows } = await h.ctx.sql.query<{ id: string }>(
        'SELECT id FROM subscription_lines WHERE workspace_id = $1 AND closed_reason IS NULL',
        [workspaceId],
      );
      expect(rows).toHaveLength(twoPlans ? 2 : 1);
    },
    90000,
  );
});
