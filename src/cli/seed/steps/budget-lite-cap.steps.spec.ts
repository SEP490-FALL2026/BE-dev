import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { checksOf, expectedOf, tightPlanFor } from './budget-targets';
import { BUDGET_LITE_CAP_REQUESTS, budgetLiteCapSteps } from './budget-lite-cap.steps';

const days = Array.from({ length: 365 }, (_, offset) =>
  new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10),
);

describe('the two Requests blocked by the cap of the reserve (budget-lite H2, SPEC §9)', () => {
  const withCap = { ...F, requests: [...F.requests, ...BUDGET_LITE_CAP_REQUESTS] };

  it('are one request sent alone and the second item of a ticket whose first item passes, all of the tight department', () => {
    const [alone, first, second] = BUDGET_LITE_CAP_REQUESTS;

    expect(alone).toMatchObject({ target: 'BLOCKED' });
    expect(alone.ticket).toBeUndefined();
    expect(first).toMatchObject({ target: 'AWAITING_SPEND_DECISION', confirmReserve: true });
    expect(second).toMatchObject({ target: 'BLOCKED', ticket: first.ticket, requester: first.requester });
    for (const scenario of BUDGET_LITE_CAP_REQUESTS) {
      expect(F.people.find((person) => person.code === scenario.requester)?.department).toBe('DES');
      expect(F.requests.map((request) => request.key)).not.toContain(scenario.key);
      expect(F.requests.map((request) => request.ticket)).not.toContain(scenario.ticket ?? 'no ticket');
    }
  });

  // They are registered beside the fixture, so the cap of the week the dataset holds every person to is asked of them together with its own; their plan is
  // one the sender neither holds nor has a Request still open for (a FAILED Request has ended: NV-DES2 asks Jira again after R45).
  it('keep their senders within 8 Requests of the week and ask no plan the sender holds or has open (SEED-TABLE §0, §3.1)', () => {
    const scenarios = withCap.requests.filter((request) => !request.phase);
    const planOf = (subscription: string) => F.subscriptions.find((s) => s.key === subscription)?.plan;
    const taken = F.seats.map((seat) => `${seat.holder}:${planOf(seat.subscription)}`);
    const named = new Map<string, number>();
    for (const scenario of scenarios) {
      for (const person of scenario.beneficiaries ?? [scenario.requester])
        named.set(person, (named.get(person) ?? 0) + 1);
    }
    for (const scenario of BUDGET_LITE_CAP_REQUESTS) {
      expect({ person: scenario.requester, within: named.get(scenario.requester)! <= 8 }).toEqual({
        person: scenario.requester,
        within: true,
      });
      const id = `${scenario.requester}:${scenario.plan}`;
      const asked = scenarios.filter(
        (other) =>
          !['FAILED', 'WITHDRAWN', 'WITHDRAWN_AFTER_RETURN'].includes(other.target) &&
          (other.beneficiaries ?? [other.requester]).some((person) => `${person}:${other.plan}` === id),
      );
      expect({ id, held: taken.includes(id), asked: asked.length }).toEqual({ id, held: false, asked: 1 });
    }
  });

  it('take more of the reserve than its cap on every day of the year, the first item of the ticket within it, none over the reserve', () => {
    for (const today of days) {
      const plan = tightPlanFor(F, 'DES', today)!;
      const expected = expectedOf(F, 'DES', today);
      const room = plan.base - (expected.spentThrough + expected.runningUncommitted);
      const reserve = Math.round((plan.base * plan.reservePercent) / 100);
      const cap = Math.floor(reserve / 5);
      const counted = checksOf(F, today, 'DES').reduce((sum, check) => sum + check.stays, 0);
      const cost = new Map(checksOf(withCap, today, 'DES').map((check) => [check.key, check.cost]));
      const [alone, first, second] = BUDGET_LITE_CAP_REQUESTS.map((scenario) => cost.get(scenario.key)!);
      /** What the first check of a request of `own` takes, with `before` waiting and `ofTicket` passed before it in its ticket. */
      const check = (own: number, before = 0, ofTicket = 0) => {
        const over = counted + before + own - room;

        return { draw: Math.min(own + ofTicket, over), withinReserve: over <= reserve };
      };

      expect([today, check(alone).withinReserve, check(alone).draw > cap]).toEqual([today, true, true]);
      expect([today, check(first).withinReserve, check(first).draw <= cap]).toEqual([today, true, true]);
      expect([today, check(second, first, first).withinReserve, check(second, first, first).draw > cap]).toEqual([
        today,
        true,
        true,
      ]);
    }
  });

  it('come after the Requests that fill the budget, the second item after the first', () => {
    const steps = budgetLiteCapSteps();

    expect(steps.map((step) => step.key)).toEqual(BUDGET_LITE_CAP_REQUESTS.map((s) => `requests.${s.key}`));
    for (const step of steps) expect(step.needs).toContain('requests.R20');
    expect(steps[2].needs).toContain(steps[1].key);
  });
});
