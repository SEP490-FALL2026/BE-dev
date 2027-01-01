import type { SeatCommitment } from '../../budgets/public/budgets.types';
import {
  coverageEndOf,
  firstMonthOf,
  lastMonthOf,
  lateGrantBreakdown,
  givenAtTransfer,
  lastMonthBeginsOf,
  releasesBeforeGrant,
  k1RevocationOutcome,
  revocationShare,
  transferReleaseEndsOn,
  transferReleaseReference,
  type SeatCoverage,
} from './seat-release.policy';

const commitment = (over: Partial<SeatCommitment> = {}): SeatCommitment => ({
  requestId: 'r1',
  year: 2026,
  origin: 'APPROVAL',
  seatMonthlyMinor: 1500n,
  heldMinor: 4500n,
  transferReleases: [],
  ...over,
});

/** A request whose amount was worked out in 2026 for October to December, with no end. */
const coverage = (over: Partial<SeatCoverage> = {}): SeatCoverage => ({
  endDate: null,
  lastMonthBeginsOn: null,
  budgetYear: 2026,
  amountMonths: 3,
  ...over,
});

describe('seat-release policy (RV-07, M-06, M-10)', () => {
  describe('revocationShare', () => {
    it('uses the days before the day it ends in that month: 16/11 of a month of 30 days at 15.00 a month has used 7.50', () => {
      // October and November and December held (45.00): October used, 15 days of November used (7.50), the rest goes back.
      expect(
        revocationShare({ commitment: commitment(), coverage: coverage(), endsOn: '2026-11-16', currentYear: 2026 }),
      ).toBe(1500n * 2n - 750n);
    });

    it('a right that ends on day 1 has used nothing of that month', () => {
      expect(
        revocationShare({ commitment: commitment(), coverage: coverage(), endsOn: '2026-11-01', currentYear: 2026 }),
      ).toBe(3000n);
    });

    it('rounds the share of the month half up to the smallest unit', () => {
      // 1 unit a month: 15 of 30 days is 0.5, which is 1 used; November and December are 2, so 1 goes back.
      expect(
        revocationShare({
          commitment: commitment({ seatMonthlyMinor: 1n, heldMinor: 3n }),
          coverage: coverage(),
          endsOn: '2026-11-16',
          currentYear: 2026,
        }),
      ).toBe(1n);
      // 10.00 a month: 1 of 31 days of October is 32.26, rounded to 32 used.
      expect(
        revocationShare({
          commitment: commitment({ seatMonthlyMinor: 1000n, heldMinor: 3000n }),
          coverage: coverage(),
          endsOn: '2026-10-02',
          currentYear: 2026,
        }),
      ).toBe(3000n - 32n);
    });

    it('never gives back more than the commitment still holds (part became an expense)', () => {
      expect(
        revocationShare({
          commitment: commitment({ heldMinor: 100n }),
          coverage: coverage(),
          endsOn: '2026-11-01',
          currentYear: 2026,
        }),
      ).toBe(100n);
    });

    it('leaves a commitment of a closed year as it is', () => {
      expect(
        revocationShare({
          commitment: commitment({ year: 2025 }),
          coverage: coverage({ budgetYear: 2025 }),
          endsOn: '2026-01-10',
          currentYear: 2026,
        }),
      ).toBe(0n);
    });

    it('gives nothing back without a price a month kept on the commitment or with nothing held', () => {
      const facts = { coverage: coverage(), endsOn: '2026-11-01', currentYear: 2026 };
      expect(revocationShare({ ...facts, commitment: commitment({ seatMonthlyMinor: null }) })).toBe(0n);
      expect(revocationShare({ ...facts, commitment: commitment({ heldMinor: 0n }) })).toBe(0n);
    });

    it('a time-limited right gives back only the months it covers: to 30/09, ended 15/08', () => {
      // Held July to September (3 × 15.00); 14 of 31 days of August used.
      const limited = coverage({ endDate: '2026-09-30', amountMonths: 3 });
      expect(
        revocationShare({ commitment: commitment(), coverage: limited, endsOn: '2026-08-15', currentYear: 2026 }),
      ).toBe(1500n * 2n - (1500n * 14n * 2n + 31n) / 62n);
      // Ended on the day after its end: nothing is left to give back.
      expect(
        revocationShare({ commitment: commitment(), coverage: limited, endsOn: '2026-10-01', currentYear: 2026 }),
      ).toBe(0n);
    });

    it('a right that ended after the last day paid was used to the end: nothing goes back, whether its months are counted by the day they begin or by the calendar', () => {
      // K1, 15/03 to 14/06, three months held: the revocation is completed on 15/06, after the term.
      const byTheDayTheyBegin = coverage({ endDate: '2026-06-14', lastMonthBeginsOn: '2026-05-15', amountMonths: 3 });
      const byTheCalendar = coverage({ endDate: '2026-06-14', amountMonths: 3 });
      for (const limited of [byTheDayTheyBegin, byTheCalendar]) {
        for (const endsOn of ['2026-06-15', '2026-06-20']) {
          expect(revocationShare({ commitment: commitment(), coverage: limited, endsOn, currentYear: 2026 })).toBe(0n);
        }
      }
    });

    it('R-39: the months of a term are the months that began, 15/03 to 14/06 is March, April and May, and the share runs down to nothing with no step at the end', () => {
      // 1500 a month, 4500 held. The months are those of 15/03, 15/04 and 15/05: first month 3, last month 5.
      const limited = coverage({ endDate: '2026-06-14', lastMonthBeginsOn: '2026-05-15', amountMonths: 3 });
      const share = (endsOn: string) =>
        revocationShare({ commitment: commitment(), coverage: limited, endsOn, currentYear: 2026 });

      expect(firstMonthOf(commitment(), limited)).toBe(3);
      expect(lastMonthOf(2026, limited.lastMonthBeginsOn)).toBe(5);
      // Taken back on 20/04: May and the rest of April, 19 days of 30 of April used (950 of 1500).
      expect(share('2026-04-20')).toBe(2n * 1500n - 950n);
      // Taken back in the month the last month began, 15/05: 14 of 31 days of May used (677 of 1500).
      expect(share('2026-05-15')).toBe(1500n - 677n);
      // No day of June is a day of a month that began: from 01/06 to the last day paid nothing goes back, and there is no step at 15/06.
      expect(share('2026-06-01')).toBe(0n);
      expect(share('2026-06-14')).toBe(0n);
      expect(share('2026-06-15')).toBe(0n);
    });

    it('R-39: a commitment of 01/01 for the months that begin in the year after (7 of 9 from 15/11) goes back from the month of the day the right ends', () => {
      // 600.000 a month scaled to 1500: 9 months from 15/11/2026 end 14/08/2027, the last month began on 15/07; 01/01 holds the 7 of 2027.
      const yearStart = commitment({ year: 2027, origin: 'YEAR_START', heldMinor: 7n * 1500n });
      const limited = coverage({
        endDate: '2027-08-14',
        lastMonthBeginsOn: '2027-07-15',
        budgetYear: 2026,
        amountMonths: 2,
      });
      const share = (endsOn: string) =>
        revocationShare({ commitment: yearStart, coverage: limited, endsOn, currentYear: 2027 });

      // Leaving on 01/02 gives back February to July, six months; January was used. Expiring on 15/08 gives back nothing.
      expect(share('2027-02-01')).toBe(6n * 1500n);
      expect(share('2027-08-15')).toBe(0n);
    });

    it('a request to go on using whose months begin after the end gives back all of them, the one before only its own months', () => {
      // R6 covers March to June, R7 (going on using) July to December; the right ends on 01/05.
      const r6 = coverage({ endDate: '2026-06-30', amountMonths: 4 });
      const r7 = coverage({ endDate: '2026-12-31', amountMonths: 6 });
      expect(
        revocationShare({
          commitment: commitment({ heldMinor: 6000n }),
          coverage: r6,
          endsOn: '2026-05-01',
          currentYear: 2026,
        }),
      ).toBe(3000n);
      expect(
        revocationShare({
          commitment: commitment({ requestId: 'r7', heldMinor: 9000n }),
          coverage: r7,
          endsOn: '2026-05-01',
          currentYear: 2026,
        }),
      ).toBe(9000n);
    });

    it('a commitment of a year after the end gives back every month it covers; one of a year before the end gives nothing', () => {
      const yearStart = commitment({ year: 2027, origin: 'YEAR_START', heldMinor: 18_000n });
      expect(
        revocationShare({ commitment: yearStart, coverage: coverage(), endsOn: '2026-12-20', currentYear: 2026 }),
      ).toBe(18_000n);
      expect(
        revocationShare({ commitment: commitment(), coverage: coverage(), endsOn: '2027-01-05', currentYear: 2026 }),
      ).toBe(0n);
    });
  });

  describe('revocation cutoff', () => {
    it('K2 ends on the day the right ends; K1 on the day after the last day paid for', () => {
      expect(k1RevocationOutcome({ provisioningType: 'K2', endedOn: '2026-11-16', paidThroughOn: null }).endsOn).toBe(
        '2026-11-16',
      );
      expect(
        k1RevocationOutcome({ provisioningType: 'K1', endedOn: '2026-09-10', paidThroughOn: '2026-09-30' }).endsOn,
      ).toBe('2026-10-01');
      expect(k1RevocationOutcome({ provisioningType: 'K1', endedOn: '2026-09-10', paidThroughOn: null }).endsOn).toBe(
        '2026-09-10',
      );
    });

    it('a one-time price (K4) and the other kinds never go back by day', () => {
      expect(
        k1RevocationOutcome({ provisioningType: 'K4', endedOn: '2026-11-16', paidThroughOn: null }).endsOn,
      ).toBeNull();
      expect(
        k1RevocationOutcome({ provisioningType: 'K5', endedOn: '2026-11-16', paidThroughOn: null }).endsOn,
      ).toBeNull();
      expect(
        k1RevocationOutcome({ provisioningType: 'K3', endedOn: '2026-11-16', paidThroughOn: null }).endsOn,
      ).toBeNull();
    });
  });

  describe('release before a late grant', () => {
    // Approved for March to December (10 months) at 1 000 000 a month.
    const approved = coverage({ amountMonths: 10 });
    const held = commitment({ seatMonthlyMinor: 1_000_000n, heldMinor: 10_000_000n });

    it('gives back the months before the month of the grant and the days of that month before it (granted 20/05)', () => {
      // March and April, and 19 of 31 days of May (612 903.2 → 612 903).
      expect(
        lateGrantBreakdown({ commitment: held, coverage: approved, grantedOn: '2026-05-20', currentYear: 2026 })
          .amountMinor,
      ).toBe(2_000_000n + 612_903n);
    });

    it('a grant on day 1 of the first month gives nothing back', () => {
      expect(
        lateGrantBreakdown({ commitment: held, coverage: approved, grantedOn: '2026-03-01', currentYear: 2026 })
          .amountMinor,
      ).toBe(0n);
    });

    it('the commitment of 01/01 counts from January', () => {
      const yearStart = commitment({ year: 2027, origin: 'YEAR_START', seatMonthlyMinor: 3100n, heldMinor: 37_200n });
      expect(
        lateGrantBreakdown({ commitment: yearStart, coverage: approved, grantedOn: '2027-01-15', currentYear: 2027 })
          .amountMinor,
      ).toBe(1400n);
    });

    it('a commitment of another year than the grant, or of a closed year, is left as it is', () => {
      expect(
        lateGrantBreakdown({ commitment: held, coverage: approved, grantedOn: '2027-01-15', currentYear: 2027 })
          .amountMinor,
      ).toBe(0n);
      expect(
        lateGrantBreakdown({ commitment: held, coverage: approved, grantedOn: '2026-05-20', currentYear: 2027 })
          .amountMinor,
      ).toBe(0n);
    });

    it('only a K2 grant gives back the days before it', () => {
      expect(releasesBeforeGrant('K2')).toBe(true);
      expect(releasesBeforeGrant('K1')).toBe(false);
      expect(releasesBeforeGrant('K4')).toBe(false);
    });
  });

  describe('coverageEndOf (B-C1: a request with months of use records no end, the seat its grant made has it)', () => {
    it('a request with months of use ends where the seat its grant made ends', () => {
      expect(coverageEndOf({ recordedEnd: null, termMonths: 3, grantedEnd: '2026-06-14' })).toBe('2026-06-14');
    });

    it('a right with no months of use has no end, whatever seat it made (a long-term right, a one-time price)', () => {
      expect(coverageEndOf({ recordedEnd: null, termMonths: null, grantedEnd: '2026-06-14' })).toBeNull();
      expect(coverageEndOf({ recordedEnd: null, termMonths: 3, grantedEnd: null })).toBeNull();
    });

    it('the end a request records (an older request, one to go on using) is never replaced', () => {
      expect(coverageEndOf({ recordedEnd: '2026-09-30', termMonths: 3, grantedEnd: '2026-06-14' })).toBe('2026-09-30');
    });
  });

  describe('lastMonthBeginsOf (the day the last month of a term of months begins on)', () => {
    const facts = {
      startDate: '2026-03-15',
      endDate: '2026-06-14',
      termMonths: 3,
      byHand: false,
    };

    it('is the last day a month began on, from the start of the seat the grant made to its end', () => {
      expect(lastMonthBeginsOf(facts)).toBe('2026-05-15');
      // A seat cut by the contract on 16/05 had a month begin on 15/05.
      expect(lastMonthBeginsOf({ ...facts, endDate: '2026-05-16' })).toBe('2026-05-15');
    });

    it('is none for a request with no months of use, no end, no start, or an end a person chose by hand (its months are counted by the calendar)', () => {
      expect(lastMonthBeginsOf({ ...facts, termMonths: null })).toBeNull();
      expect(lastMonthBeginsOf({ ...facts, endDate: null })).toBeNull();
      expect(lastMonthBeginsOf({ ...facts, startDate: null })).toBeNull();
      expect(lastMonthBeginsOf({ ...facts, byHand: true })).toBeNull();
    });
  });

  describe('months covered', () => {
    it('the last month is the month of the end in the year, none before the year, December without an end', () => {
      expect(lastMonthOf(2026, '2026-09-30')).toBe(9);
      expect(lastMonthOf(2026, '2025-12-31')).toBe(0);
      expect(lastMonthOf(2026, '2027-03-31')).toBe(12);
      expect(lastMonthOf(2026, null)).toBe(12);
    });

    it('the first month counts the months of the amount back from the last; 01/01 and another year start in January', () => {
      expect(firstMonthOf({ year: 2026, origin: 'APPROVAL' }, coverage({ amountMonths: 10 }))).toBe(3);
      expect(
        firstMonthOf({ year: 2026, origin: 'APPROVAL' }, coverage({ endDate: '2026-06-30', amountMonths: 4 })),
      ).toBe(3);
      expect(firstMonthOf({ year: 2027, origin: 'YEAR_START' }, coverage())).toBe(1);
      expect(firstMonthOf({ year: 2027, origin: 'APPROVAL' }, coverage())).toBe(1);
    });
  });

  describe('transferReleaseEndsOn (QĐ-111bg: the commitment of the old right goes back the day the transfer takes effect)', () => {
    it.each([
      ['K2', '2026-11-16'],
      ['K1', '2026-11-16'],
    ] as const)(
      'a %s right is not paid for by the old department from the day the transfer takes effect',
      (kind, expected) => {
        expect(transferReleaseEndsOn(kind, '2026-11-16')).toBe(expected);
      },
    );

    it('K1 ignores the last day paid for: the old department stops paying the day the person moves, what was spent stays spent', () => {
      expect(transferReleaseEndsOn('K1', '2026-11-16')).toBe('2026-11-16');
      expect(
        k1RevocationOutcome({ provisioningType: 'K1', endedOn: '2026-11-20', paidThroughOn: '2026-11-30' }).endsOn,
      ).toBe('2026-12-01');
    });

    it.each(['K3', 'K4', 'K5'] as const)('a %s right has no price a month: nothing goes back by the day', (kind) => {
      expect(transferReleaseEndsOn(kind, '2026-11-16')).toBeNull();
    });

    it('works out to the same share as a revocation on the same day (the one rule of the release by day)', () => {
      const input = { commitment: commitment(), coverage: coverage(), currentYear: 2026 };

      expect(revocationShare({ ...input, endsOn: transferReleaseEndsOn('K2', '2026-11-16') ?? '' })).toBe(
        revocationShare({ ...input, endsOn: '2026-11-16' }),
      );
    });
  });

  describe('givenAtTransfer (BLK-3, D-86: a commitment goes back once for the transfer, decided by its own ledger)', () => {
    const released = (...references: string[]) => commitment({ transferReleases: references });
    const reference = transferReleaseReference('t1', 'a1');

    it('names a release by the transfer and the right', () => {
      expect(reference).toBe('transfer:t1:assignment:a1');
    });

    it.each([
      ['a release for the right that is taken away', [reference], ['a1'], true],
      [
        'a release for a right the one taken away continues (a renewal carries the right on)',
        [reference],
        ['a2', 'a1'],
        true,
      ],
      ['one of several releases', [transferReleaseReference('t0', 'a9'), reference], ['a1'], true],
      ['a release for another right of the person', [reference], ['a2'], false],
      ['no release at all: a transfer from before the release, or a year that began in the grace', [], ['a1'], false],
      ['a reference that is not the one of a transfer', ['revocationTask:a1'], ['a1'], false],
    ])('%s ⟹ the revocation gives nothing back again: %s', (_name, references, chain, expected) => {
      expect(givenAtTransfer(released(...references), chain)).toBe(expected);
    });
  });
});
