import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { SeatCommitment } from '../../budgets/public/budgets.types';
import type { SeatCoverage } from './seat-release.policy';
import { SeatReleaseService } from './seat-release.service';
import { planTransferRelease } from './transfer-release.policy';

describe('planTransferRelease (SPEC 1.7 §4.1, VD-1, VD-5, VD-7b, MUT-1, MUT-2)', () => {
  it('VD-7b (MUT-1): uses fiscalYearOf(effectiveOn) = 2027 when previewing on 31/12/2026 for transfer effective 02/01/2027', () => {
    const commitments: SeatCommitment[] = [
      {
        requestId: 'req-1',
        year: 2026,
        origin: 'APPROVAL',
        seatMonthlyMinor: 600_000n,
        heldMinor: 600_000n,
        transferReleases: [],
      },
      {
        requestId: 'req-1',
        year: 2027,
        origin: 'YEAR_START',
        seatMonthlyMinor: 600_000n,
        heldMinor: 7_200_000n,
        transferReleases: [],
      },
    ];
    const coverage = new Map<string, ReadonlyMap<string, SeatCoverage>>([
      [
        'asgn-1',
        new Map<string, SeatCoverage>([
          ['req-1', { endDate: '2027-12-31', lastMonthBeginsOn: '2027-12-01', budgetYear: 2026, amountMonths: 1 }],
        ]),
      ],
    ]);

    const planned = planTransferRelease({
      rights: [{ assignmentId: 'asgn-1', provisioningType: 'K2' }],
      chains: [
        {
          assignmentId: 'asgn-1',
          grantRequestId: 'req-1',
          chainAssignmentIds: ['asgn-1'],
          personalCommitmentMonths: null,
        },
      ],
      commitments,
      coverage,
      effectiveOn: '2027-01-02',
    });

    expect(planned).toHaveLength(1);
    expect(planned[0].requestId).toBe('req-1');
    expect(planned[0].amounts.map((a) => a.year)).toEqual([2027]);
    expect(planned[0].takeMinor).toBeGreaterThan(0n);
  });

  it('VD-5 (MUT-2): skips K1 12-month annual rights so unusedRightMonths is empty', () => {
    const commitments: SeatCommitment[] = [
      {
        requestId: 'req-k1',
        year: 2026,
        origin: 'APPROVAL',
        seatMonthlyMinor: 500_000n,
        heldMinor: 6_000_000n,
        transferReleases: [],
      },
    ];
    const coverage = new Map<string, ReadonlyMap<string, SeatCoverage>>([
      [
        'asgn-k1',
        new Map<string, SeatCoverage>([
          ['req-k1', { endDate: '2026-12-31', lastMonthBeginsOn: '2026-12-01', budgetYear: 2026, amountMonths: 12 }],
        ]),
      ],
    ]);

    const planned = planTransferRelease({
      rights: [{ assignmentId: 'asgn-k1', provisioningType: 'K1' }],
      chains: [
        {
          assignmentId: 'asgn-k1',
          grantRequestId: 'req-k1',
          chainAssignmentIds: ['asgn-k1'],
          personalCommitmentMonths: 12,
        },
      ],
      commitments,
      coverage,
      effectiveOn: '2026-12-07',
    });

    expect(planned).toEqual([]);
  });

  it('VD-1 math: 3 K2 1-month seats (625k, 420k, 212k) effective 07/12/2026 sum to 1_013_710 minor', () => {
    const seats = [
      { id: 'a1', req: 'r1', price: 625_000n },
      { id: 'a2', req: 'r2', price: 420_000n },
      { id: 'a3', req: 'r3', price: 212_000n },
    ];
    const commitments: SeatCommitment[] = seats.map((s) => ({
      requestId: s.req,
      year: 2026,
      origin: 'APPROVAL',
      seatMonthlyMinor: s.price,
      heldMinor: s.price,
      transferReleases: [],
    }));
    const coverage = new Map<string, ReadonlyMap<string, SeatCoverage>>(
      seats.map((s) => [
        s.id,
        new Map<string, SeatCoverage>([
          [s.req, { endDate: '2026-12-31', lastMonthBeginsOn: '2026-12-01', budgetYear: 2026, amountMonths: 1 }],
        ]),
      ]),
    );

    const planned = planTransferRelease({
      rights: seats.map((s) => ({ assignmentId: s.id, provisioningType: 'K2' as const })),
      chains: seats.map((s) => ({
        assignmentId: s.id,
        grantRequestId: s.req,
        chainAssignmentIds: [s.id],
        personalCommitmentMonths: null,
      })),
      commitments,
      coverage,
      effectiveOn: '2026-12-07',
    });

    const total = planned.reduce((sum, item) => sum + item.takeMinor, 0n);
    expect(total).toBe(1_013_710n);
  });

  it('deducts step (1) alreadyReleasedByRequest from heldMinor before planning step (2) unused right months', () => {
    const commitments: SeatCommitment[] = [
      {
        requestId: 'req-shared',
        year: 2026,
        origin: 'APPROVAL',
        seatMonthlyMinor: 600_000n,
        heldMinor: 600_000n,
        transferReleases: [],
      },
    ];
    const coverage = new Map<string, ReadonlyMap<string, SeatCoverage>>([
      [
        'asgn-1',
        new Map<string, SeatCoverage>([
          ['req-shared', { endDate: '2026-12-31', lastMonthBeginsOn: '2026-12-01', budgetYear: 2026, amountMonths: 1 }],
        ]),
      ],
    ]);

    const planned = planTransferRelease({
      rights: [{ assignmentId: 'asgn-1', provisioningType: 'K2' }],
      chains: [
        {
          assignmentId: 'asgn-1',
          grantRequestId: 'req-shared',
          chainAssignmentIds: ['asgn-1'],
          personalCommitmentMonths: null,
        },
      ],
      commitments,
      coverage,
      effectiveOn: '2026-12-07',
      alreadyReleasedByRequest: new Map([['req-shared', 500_000n]]),
    });

    expect(planned).toHaveLength(1);
    expect(planned[0].takeMinor).toBe(100_000n);
  });

  it('VD-7b service (MUT-1): previewReleaseForTransfer reads commitments from fiscalYearOf(effectiveOn) = 2027, not today 2026-12-31', async () => {
    const readSeatCommitments = jest.fn().mockResolvedValue([
      {
        requestId: 'req-1',
        year: 2027,
        origin: 'YEAR_START',
        seatMonthlyMinor: 600_000n,
        heldMinor: 7_200_000n,
        transferReleases: [],
      },
    ]);
    const service = new SeatReleaseService(
      {
        readSeatCommitments,
        committedByRequests: jest
          .fn()
          .mockResolvedValue([{ requestId: 'req-1', year: 2027, amountMinor: 7_200_000n, currency: 'VND' }]),
      } as never,
      { businessToday: jest.fn().mockResolvedValue('2026-12-31') } as never,
      {
        coverageOf: jest
          .fn()
          .mockResolvedValue(
            new Map([
              ['req-1', { endDate: '2027-12-31', lastMonthBeginsOn: '2027-12-01', budgetYear: 2026, amountMonths: 1 }],
            ]),
          ),
      } as never,
      {
        listRightChainsOf: jest.fn().mockResolvedValue([
          {
            assignmentId: 'asgn-1',
            grantRequestId: 'req-1',
            chainAssignmentIds: ['asgn-1'],
            grantedStartDate: '2026-12-01',
            grantedEndDate: '2027-12-31',
            personalCommitmentMonths: null,
          },
        ]),
      } as never,
      { releaseTermsOf: jest.fn().mockResolvedValue(() => undefined) } as never,
    );

    const preview = await service.previewReleaseForTransfer({} as DbTx, {
      effectiveOn: '2027-01-02',
      rights: [{ assignmentId: 'asgn-1', provisioningType: 'K2' }],
    });

    expect(readSeatCommitments).toHaveBeenCalledWith(['req-1'], 2027, expect.anything());
    expect(preview.released).toHaveLength(1);
    expect(preview.released[0].amountMinor).toBeGreaterThan(0n);
  });
});
