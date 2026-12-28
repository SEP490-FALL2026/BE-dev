import { Logger } from '@nestjs/common';
import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { CommitmentRepo } from '../budget/commitment.repo';
import { CommitmentReleaseGuardHook, CommitmentRequestFactsHook } from '../public/budgets.extension-points';
import type { ThresholdAlertService } from '../threshold/threshold-alert.service';
import type { CommitmentMonthService } from './month/commitment-month.service';
import { CommitmentService } from './commitment.service';

const COST_CENTER = '0a1b2c3d-0000-4000-8000-000000000001';
const NOW = new Date('2027-06-15T00:00:00.000Z');
const TX = {} as DbTx;

describe('CommitmentService full release with skewed or empty month slices (S6, F6)', () => {
  function buildReleaseHarness(opts: {
    amountMinor: bigint;
    releasedMinor?: bigint;
    appliedMinor?: bigint;
    slices: Array<{ month: string; shareMinor: bigint; appliedMinor: bigint; releasedMinor: bigint }>;
  }) {
    const row = {
      id: 'c-skew',
      organizationId: 'org-1',
      requestId: 'req-skew',
      costCenterId: COST_CENTER,
      year: 2027,
      amountMinor: opts.amountMinor,
      releasedMinor: opts.releasedMinor ?? 0n,
      appliedMinor: opts.appliedMinor ?? 0n,
      seatMonthlyMinor: 500_000n,
      currency: 'VND',
      state: 'HELD' as const,
      attachedVersionId: 'v-1',
    };
    const releaseRepo = jest.fn(
      (_tx: DbTx, _row: unknown, input: { takeMinor: bigint; reason: string; reasonText: string | null }) =>
        Promise.resolve({
          id: row.id,
          year: row.year,
          currency: row.currency,
          amountMinor: input.takeMinor,
          heldMinor: row.amountMinor - row.releasedMinor - row.appliedMinor - input.takeMinor,
          state: 'RELEASED',
        }),
    );
    const commitments = {
      lockOfRequest: jest.fn().mockResolvedValue([row]),
      existingReleases: jest.fn().mockResolvedValue(new Set<string>()),
      release: releaseRepo,
    };
    const addReleased = jest.fn<Promise<void>, [DbTx, string, string, bigint]>().mockResolvedValue(undefined);
    const commitmentMonths = {
      lockOfCommitment: jest.fn().mockResolvedValue(opts.slices.map((s) => ({ ...s, settledAt: null }))),
      addReleased,
    };
    const service = new CommitmentService(
      {} as TransactionRunner,
      commitments as unknown as CommitmentRepo,
      {} as BudgetFactsService,
      { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditApi,
      new CommitmentReleaseGuardHook(),
      new CommitmentRequestFactsHook(),
      commitmentMonths as unknown as CommitmentMonthService,
      { watch: jest.fn(), settle: jest.fn() } as unknown as ThresholdAlertService,
    );

    return { service, releaseRepo, addReleased };
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('AC1: releases full commitment balance when slices hold less (800k slices vs 1M held) and warns', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, releaseRepo, addReleased } = buildReleaseHarness({
      amountMinor: 1_000_000n,
      slices: [
        { month: '2027-07-01', shareMinor: 500_000n, appliedMinor: 0n, releasedMinor: 0n },
        { month: '2027-08-01', shareMinor: 300_000n, appliedMinor: 0n, releasedMinor: 0n },
      ],
    });

    const released = await service.release(TX, { requestId: 'req-skew', reason: 'REQUEST_WITHDRAWN', now: NOW });

    expect(released).toHaveLength(1);
    expect(addReleased).toHaveBeenCalledTimes(2);
    const sliceSum = addReleased.mock.calls.reduce((sum, call) => sum + call[3], 0n);
    expect(sliceSum).toBe(800_000n);
    expect(releaseRepo).toHaveBeenCalledTimes(1);
    expect(releaseRepo.mock.calls[0]?.[2]).toMatchObject({ takeMinor: 1_000_000n, reason: 'REQUEST_WITHDRAWN' });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(String(warnSpy.mock.calls[0]?.[0] ?? '')).toContain('c-skew');
  });

  it('AC2: releases full commitment balance even when all slices hold 0', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, releaseRepo, addReleased } = buildReleaseHarness({
      amountMinor: 1_000_000n,
      slices: [
        { month: '2027-07-01', shareMinor: 500_000n, appliedMinor: 500_000n, releasedMinor: 0n },
        { month: '2027-08-01', shareMinor: 500_000n, appliedMinor: 500_000n, releasedMinor: 0n },
      ],
    });

    const released = await service.release(TX, { requestId: 'req-skew', reason: 'REQUEST_WITHDRAWN', now: NOW });

    expect(released).toHaveLength(1);
    expect(addReleased).not.toHaveBeenCalled();
    expect(releaseRepo).toHaveBeenCalledTimes(1);
    expect(releaseRepo.mock.calls[0]?.[2]).toMatchObject({ takeMinor: 1_000_000n, reason: 'REQUEST_WITHDRAWN' });
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('AC3: returns empty when commitment holds 0 and slices hold 0', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, releaseRepo, addReleased } = buildReleaseHarness({
      amountMinor: 1_000_000n,
      appliedMinor: 1_000_000n,
      slices: [{ month: '2027-07-01', shareMinor: 1_000_000n, appliedMinor: 1_000_000n, releasedMinor: 0n }],
    });

    const released = await service.release(TX, { requestId: 'req-skew', reason: 'REQUEST_WITHDRAWN', now: NOW });

    expect(released).toEqual([]);
    expect(addReleased).not.toHaveBeenCalled();
    expect(releaseRepo).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('M4: releaseRemainder releases full commitment balance when slices hold less or 0 and warns', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    for (const [slices, expectedSliceSum] of [
      [
        [
          { month: '2027-07-01', shareMinor: 500_000n, appliedMinor: 0n, releasedMinor: 0n },
          { month: '2027-08-01', shareMinor: 300_000n, appliedMinor: 0n, releasedMinor: 0n },
        ],
        800_000n,
      ],
      [[{ month: '2027-07-01', shareMinor: 500_000n, appliedMinor: 500_000n, releasedMinor: 0n }], 0n],
    ] as const) {
      warnSpy.mockClear();
      const row = {
        id: 'c-rem',
        organizationId: 'org-1',
        requestId: 'req-rem',
        costCenterId: COST_CENTER,
        year: 2027,
        amountMinor: 1_000_000n,
        releasedMinor: 0n,
        appliedMinor: 0n,
        seatMonthlyMinor: 500_000n,
        currency: 'VND',
        state: 'HELD' as const,
        attachedVersionId: 'v-1',
      };
      const releaseRepo = jest.fn(
        (_tx: DbTx, _row: unknown, input: { takeMinor: bigint; reason: string; reasonText: string | null }) =>
          Promise.resolve({
            id: row.id,
            year: row.year,
            currency: row.currency,
            amountMinor: input.takeMinor,
            heldMinor: row.amountMinor - input.takeMinor,
            state: 'RELEASED',
          }),
      );
      const addReleased = jest.fn<Promise<void>, [DbTx, string, string, bigint]>().mockResolvedValue(undefined);
      const guard = new CommitmentReleaseGuardHook();
      guard.bind({
        canReleaseRemainder: () => Promise.resolve(true),
        openRequestIdsOf: () => Promise.resolve(new Set()),
      });
      const service = new CommitmentService(
        { run: <T>(fn: (tx: DbTx) => Promise<T>) => fn(TX) } as unknown as TransactionRunner,
        { lockById: jest.fn().mockResolvedValue(row), release: releaseRepo } as unknown as CommitmentRepo,
        {} as BudgetFactsService,
        { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditApi,
        guard,
        new CommitmentRequestFactsHook(),
        {
          lockOfCommitment: jest.fn().mockResolvedValue(slices.map((s) => ({ ...s, settledAt: null }))),
          addReleased,
        } as unknown as CommitmentMonthService,
        { watch: jest.fn(), settle: jest.fn() } as unknown as ThresholdAlertService,
      );
      jest.spyOn(service, 'page').mockResolvedValue({ items: [{ id: 'c-rem' } as never], pagination: {} as never });

      await service.releaseRemainder({ employeeId: 'fin-1' } as never, 'c-rem', 'Manual release');

      const sliceSum = addReleased.mock.calls.reduce((sum, call) => sum + call[3], 0n);
      expect(sliceSum).toBe(expectedSliceSum);
      expect(releaseRepo).toHaveBeenCalledTimes(1);
      expect(releaseRepo.mock.calls[0]?.[2]).toMatchObject({ takeMinor: 1_000_000n, reason: 'REMAINDER' });
      expect(warnSpy).toHaveBeenCalledTimes(1);
    }
  });
});
