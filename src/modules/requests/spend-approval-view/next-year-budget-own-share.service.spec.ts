import {
  NEXT,
  YEAR,
  asSubject,
  build,
  figuresOf,
  group,
  person,
  remainingOf,
  single,
} from '../../../../test/support/next-year-budget-harness';

/**
 * The request the approver reads takes its own share of the year after (redesign W8 B1-R2): once it is approved and granted, a person whose grant failed holds nothing, a seat
 * that closes or was revoked holds the months to its close or nothing, whatever the request was approved for; one that is still deciding takes what its approval is asked to keep.
 */
describe('NextYearBudgetService: the request that is read takes its own share, as the pass of 01/01 counts it for its seats', () => {
  it('does not count the request that is read among what the others hold, whether it waits for the IT Admin or is not yet a seat', async () => {
    const service = build({
      requests: [single({ id: 'req-probe', state: 'AWAITING_EXECUTION' }, undefined, 1_000_000n)],
    });

    expect(await remainingOf(service)).toBe('30000000');
  });

  it('R-2: a group of 3 x 6.000.000 with one grant failed that is read takes 12.000.000 and not the 18.000.000 it was approved for', async () => {
    const service = build({
      requests: [
        group({ id: 'req-probe' }, [
          person('p-1', 'COMPLETED', { granted: true }),
          person('p-2', 'COMPLETED', { granted: true }),
          person('p-3', 'FAILED'),
        ]),
      ],
    });

    const figures = await figuresOf(service, asSubject('req-probe', 18_000_000n));

    expect(figures?.remaining?.amount).toBe('30000000');
    expect(figures?.remainingAfter?.amount).toBe('18000000');
  });

  it('R-2: a seat that closes on 01/04 of the year after takes the 1.500.000 of its months, not the 6.000.000', async () => {
    const service = build({
      requests: [single({ id: 'req-probe' }, { granted: true, validUntil: `${NEXT}-04-01` }, 6_000_000n)],
    });

    const figures = await figuresOf(service, asSubject('req-probe', 6_000_000n));

    expect(figures?.remainingAfter?.amount).toBe('28500000');
  });

  it('R-2: a seat revoked before 01/01 takes nothing of the year after: the request has no figure', async () => {
    const service = build({
      requests: [single({ id: 'req-probe' }, { granted: true, validUntil: `${YEAR}-12-01` }, 6_000_000n)],
    });

    expect(await figuresOf(service, asSubject('req-probe', 6_000_000n))).toBeNull();
  });
});
