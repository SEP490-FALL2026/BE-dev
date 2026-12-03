import { NEXT, build, group, person, remainingOf, single } from '../../../../test/support/next-year-budget-harness';

/**
 * The figure of the year after that the spending approver reads is the figure of the pass of 01/01 (redesign W8 B1-D1, B1-R1): every request approved as spend and
 * not ended holds what the pass would commit for it, seat by seat, whether it waits for the IT Admin, is being carried out, was granted of long use (`K1`) or
 * renews a right whose new record is not in force yet; the running cost adds only the seats nobody asked for. The service is the real one over the real dry run of
 * the pass and the real reads of the budgets, with stand-ins for the tables and the other modules.
 */

describe('NextYearBudgetService: what other requests hold is what the pass of 01/01 would commit for them, request by request (redesign W8 B1-D1, B1-R1)', () => {
  describe('the seats a request stands for are counted by their share', () => {
    it('Prove-It: a group of 3 for long use at 500.000 a month with one grant failed holds 12.000.000, not the 18.000.000 it was approved for: 30.000.000 - 12.000.000 = 18.000.000 left', async () => {
      const service = build({
        requests: [
          group({ id: 'req-g' }, [
            person('p-1', 'COMPLETED', { granted: true }),
            person('p-2', 'COMPLETED', { granted: true }),
            person('p-3', 'FAILED'),
          ]),
        ],
      });

      expect(await remainingOf(service)).toBe('18000000');
    });

    it('a seat that closes inside the year after holds the months to its close (closes 31/03: 3 months = 1.500.000), not the 6.000.000 it was approved for: 28.500.000 left', async () => {
      const service = build({
        requests: [single({ id: 'req-s' }, { granted: true, validUntil: `${NEXT}-04-01` }, 6_000_000n)],
      });

      expect(await remainingOf(service)).toBe('28500000');
    });

    it('a request granted counts once, as the request, and a seat nobody asked for counts to its last day: 6.000.000 + 12 x 500.000 = 12.000.000 taken, 18.000.000 left', async () => {
      const service = build({
        requests: [single({ id: 'req-s' }, { granted: true }, 6_000_000n)],
        baselineSeats: [{ assignmentId: 'a-base' }],
      });

      expect(await remainingOf(service)).toBe('18000000');
    });
  });

  describe('a request approved and not ended holds its part whatever the stage of its grant (FR-5.8(6), BRD 708)', () => {
    it('includes January of the original right plus February through April of the applied renewal', async () => {
      const oldEnd = `${NEXT}-01-15`;
      const newEnd = `${NEXT}-04-15`;
      const service = build({
        requests: [
          single(
            { id: 'req-original', termMonths: 3, monthlyPriceMinor: 600_000n },
            { granted: true, expectedEndDate: newEnd, laterAssignmentIds: ['a-new'] },
            600_000n,
          ),
          single(
            {
              id: 'req-continued',
              type: 'RENEWAL',
              termMonths: 3,
              amountMonths: 0,
              monthlyPriceMinor: 600_000n,
              renewalPreviousEnd: oldEnd,
              expectedEndDate: newEnd,
              renewalRecord: 'a-new',
            },
            { granted: true, expectedEndDate: newEnd },
            1_800_000n,
          ),
        ],
      });

      expect(await remainingOf(service)).toBe('27600000');
    });

    it('R-1 not yet granted: a single one waiting for the IT Admin 6.000.000 and the two people of a group whose line is approved 2 x 6.000.000 = 18.000.000, so 12.000.000 left', async () => {
      const service = build({
        requests: [
          single({ id: 'req-w', state: 'AWAITING_EXECUTION' }, undefined, 6_000_000n),
          group({ id: 'req-gw', state: 'AWAITING_EXECUTION' }, [
            person('p-1', 'APPROVED'),
            person('p-2', 'APPROVED'),
            person('p-3', 'SPEND_REJECTED'),
          ]),
        ],
      });

      expect(await remainingOf(service)).toBe('12000000');
    });

    it('R-1 being carried out: a single request EXECUTING (the task is open, the seat is not in force yet) holds 4.800.000, so 25.200.000 left (it was 30.000.000)', async () => {
      const service = build({
        requests: [single({ id: 'req-x', state: 'EXECUTING', termMonths: 9 }, { granted: false }, 4_800_000n)],
      });

      expect(await remainingOf(service)).toBe('25200000');
    });

    it('R-1 being carried out: the two people of a group whose grants are EXECUTING hold 2 x 6.000.000, so 18.000.000 left (it was 30.000.000)', async () => {
      const service = build({
        requests: [
          group({ id: 'req-gx', state: 'EXECUTING' }, [
            person('p-1', 'EXECUTING', { granted: false }),
            person('p-2', 'EXECUTING', { granted: false }),
          ]),
        ],
      });

      expect(await remainingOf(service)).toBe('18000000');
    });

    it('R-1 granted of long use: a K1 request COMPLETED keeps 4.200.000 of the year after although the running cost reads no seat of a request, so 25.800.000 left (it was 30.000.000)', async () => {
      const service = build({
        requests: [single({ id: 'req-k1', kind: 'K1', termMonths: 9 }, { granted: false }, 4_200_000n)],
      });

      expect(await remainingOf(service)).toBe('25800000');
    });

    it('R-1 renewed: a renewal COMPLETED whose new record is not in force yet holds 3.500.000, so 26.500.000 left (it was 30.000.000)', async () => {
      const service = build({
        requests: [
          single(
            { id: 'req-r2', type: 'RENEWAL', termMonths: 6, renewalRecord: 'a-new' },
            { granted: false },
            3_500_000n,
          ),
        ],
      });

      expect(await remainingOf(service)).toBe('26500000');
    });
  });
});
