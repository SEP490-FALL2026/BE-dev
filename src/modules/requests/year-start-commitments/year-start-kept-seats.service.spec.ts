import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { KeptSeat } from '../../budgets/public/budgets.extension-points';
import type { YearStartCandidate } from './year-start-commitments.repo';
import { YearStartKeptSeatsService } from './year-start-kept-seats.service';

/**
 * What the approval kept of the year after for each seat that stands, by the rule of the pass of 01/01 (redesign W8 B1-R1, B1-R2): the share of the
 * person for a group, nothing for a seat that ends before 01/01, the months to the close for a seat that closes in the year.
 */

const TX = { tag: 'tx' } as unknown as DbTx;
const CC = 'cc-eng';

const request = (over: Partial<YearStartCandidate & { costCenterId: string | null }> = {}) => ({
  id: 'req-1',
  type: 'GRANT' as const,
  state: 'COMPLETED' as const,
  planId: 'plan-1',
  departmentId: 'dept-1',
  expectedEndDate: null,
  termMonths: null,
  budgetYear: 2026,
  nextYearAmountMinor: 6_000_000n,
  amountCurrency: 'VND',
  unitPriceMinor: 500_000n,
  monthlyPriceMinor: 500_000n,
  billingCycle: 'MONTHLY' as const,
  costCenterId: CC as string | null,
  ...over,
});

const seat = (over: Partial<KeptSeat> = {}): KeptSeat => ({
  assignmentId: 'a-1',
  requestId: 'req-1',
  employeeId: 'p-1',
  validUntil: null,
  expectedEndOn: null,
  ...over,
});

function build(requests: ReturnType<typeof request>[], groupLines: Record<string, Record<string, bigint>> = {}) {
  const repo = {
    candidatesOfRequests: jest.fn().mockResolvedValue(requests),
    keptNextYearOfLines: jest
      .fn()
      .mockResolvedValue(
        new Map(Object.entries(groupLines).map(([id, lines]) => [id, new Map(Object.entries(lines))])),
      ),
    keptPerpetualLines: jest.fn().mockResolvedValue(new Map()),
  };
  const runner = { run: jest.fn(<T>(work: (tx: DbTx) => Promise<T>) => work(TX)) };
  const service = new YearStartKeptSeatsService(
    runner as unknown as TransactionRunner,
    repo as never,
    noSettledNextYear,
    { businessToday: () => Promise.resolve('2026-12-01') } as never,
  );

  return { service, repo };
}

const amounts = (kept: Map<string, { costCenterId: string; amountMinor: bigint }>): Record<string, bigint> =>
  Object.fromEntries([...kept].map(([id, entry]) => [id, entry.amountMinor]));

describe('YearStartKeptSeatsService', () => {
  it('Prove-It: a group of 3 for long use at 500.000 a month with one grant failed holds the shares of the two seats that stand = 12.000.000', async () => {
    const { service } = build([request({ id: 'req-g', type: 'GROUP_GRANT', nextYearAmountMinor: 18_000_000n })], {
      'req-g': { 'p-1': 6_000_000n, 'p-2': 6_000_000n, 'p-3': 6_000_000n },
    });
    const seats = [
      seat({ assignmentId: 'a-1', requestId: 'req-g', employeeId: 'p-1' }),
      seat({ assignmentId: 'a-2', requestId: 'req-g', employeeId: 'p-2' }),
    ];

    const kept = amounts(await service.keptOfSeats(seats, 2027, TX));

    expect(kept).toEqual({ 'a-1': 6_000_000n, 'a-2': 6_000_000n });
    expect(Object.values(kept).reduce((sum, amount) => sum + amount, 0n)).toBe(12_000_000n);
  });

  it('gives a person of a group who has no share of their own nothing', async () => {
    const { service } = build([request({ id: 'req-g', type: 'GROUP_GRANT' })], { 'req-g': { 'p-1': 6_000_000n } });

    const kept = await service.keptOfSeats([seat({ requestId: 'req-g', employeeId: 'p-9' })], 2027, TX);

    expect(kept.size).toBe(0);
  });

  it('keeps the number of a single request, in the Cost Center of the request', async () => {
    const { service } = build([request()]);

    const kept = await service.keptOfSeats([seat()], 2027, TX);

    expect(kept.get('a-1')).toEqual({ costCenterId: CC, amountMinor: 6_000_000n });
  });

  it('holds nothing for a seat whose last day is before 01/01 of the year after (ends 09/12 of this year), whichever of the end day or the close', async () => {
    const { service } = build([request()]);

    const kept = amounts(
      await service.keptOfSeats(
        [
          seat({ assignmentId: 'a-end', expectedEndOn: '2026-12-09' }),
          seat({ assignmentId: 'a-close', validUntil: '2026-12-10' }),
        ],
        2027,
        TX,
      ),
    );

    expect(kept).toEqual({ 'a-end': 0n, 'a-close': 0n });
  });

  it('holds the months to the close for a seat whose period closes inside the year after: closes 31/03 = 3 months at the price of the approval = 1.500.000', async () => {
    const { service } = build([request()]);

    const kept = await service.keptOfSeats([seat({ validUntil: '2027-04-01' })], 2027, TX);

    expect(kept.get('a-1')?.amountMinor).toBe(1_500_000n);
  });

  it('leaves out what is not a number kept in dong for this year: another currency, a request approved for another year, a request with no Cost Center, a request not found', async () => {
    const foreign = request({ id: 'r-foreign', amountCurrency: 'USD' });
    const old = request({ id: 'r-old', termMonths: 6, budgetYear: 2024 });
    const noCostCenter = request({ id: 'r-cc', costCenterId: null });
    const { service } = build([foreign, old, noCostCenter]);

    const kept = await service.keptOfSeats(
      [
        seat({ assignmentId: 'a-f', requestId: 'r-foreign' }),
        seat({ assignmentId: 'a-o', requestId: 'r-old' }),
        seat({ assignmentId: 'a-c', requestId: 'r-cc' }),
        seat({ assignmentId: 'a-m', requestId: 'r-missing' }),
      ],
      2027,
      TX,
    );

    expect(kept.size).toBe(0);
  });

  it('works in a transaction of its own when the caller has none', async () => {
    const { service } = build([request()]);

    const kept = await service.keptOfSeats([seat()], 2027);

    expect(kept.size).toBe(1);
  });
});
import { noSettledNextYear } from '../../../../test/support/year-start-batch-harness';
