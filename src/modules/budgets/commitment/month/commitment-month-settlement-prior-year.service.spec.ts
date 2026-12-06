import { Logger } from '@nestjs/common';
import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { BudgetFactsRepo } from '../../budget/budget-facts.repo';
import type { CommitmentRepo } from '../../budget/commitment.repo';
import type { CommitmentRequestFactsHook } from '../../public/budgets.extension-points';
import type { CommitmentMonthRepo } from './commitment-month.repo';
import { CommitmentMonthSettlementService } from './commitment-month-settlement.service';

const ORG = 'org-1';
const NOW = new Date('2027-02-03T01:00:00.000Z');
const TX = { __tx: true } as unknown as DbTx;

interface MockCommitment {
  id: string;
  requestId: string;
  year: number;
  amountMinor: bigint;
  releasedMinor: bigint;
  appliedMinor: bigint;
  currency: string;
  state: 'HELD' | 'RELEASED' | 'EXPENSED';
  organizationId: string;
  costCenterId: string;
  attachedVersionId: string | null;
}

function setup(opts: {
  heldYearsBefore: number[];
  commitmentsById: Record<string, MockCommitment>;
  heldByYear: Record<number, MockCommitment[]>;
  planKindByRequest: Record<string, 'K1' | 'K2' | 'K4'>;
}) {
  const runner = {
    run: jest.fn(<T>(fn: (tx: DbTx) => Promise<T>) => fn(TX)),
  } as unknown as TransactionRunner;
  const commitments = {
    lockById: jest.fn((_tx: DbTx, id: string) => Promise.resolve(opts.commitmentsById[id] ?? null)),
    release: jest.fn(() => Promise.resolve({ id: 'rel-1', heldMinor: 0n })),
  };
  const budgetFacts = {
    listHeldYearsBefore: jest.fn(() => Promise.resolve(opts.heldYearsBefore)),
    listHeldByYear: jest.fn((_org: string, year: number) => Promise.resolve(opts.heldByYear[year] ?? [])),
  };
  const commitmentMonths = {
    lockOrganizationMonth: jest.fn(() => Promise.resolve()),
    listUnsettledForMonth: jest.fn(() => Promise.resolve([])),
    listUnsettledYearsBefore: jest.fn(() => Promise.resolve([])),
    listUnsettledMonthsInYear: jest.fn(() => Promise.resolve([])),
    lockOfCommitment: jest.fn(() => Promise.resolve([])),
    markSettled: jest.fn(() => Promise.resolve()),
    addReleased: jest.fn(() => Promise.resolve()),
  };
  const yearLock = { lock: jest.fn(() => Promise.resolve()) };
  const audit = { record: jest.fn(() => Promise.resolve()) };
  const catalog = {
    getPlanRevocationInfo: jest.fn((planIds: readonly string[]) =>
      Promise.resolve(
        planIds.map((planId) => ({
          planId,
          provisioningType: opts.planKindByRequest[planId.replace('plan-', '')] ?? 'K2',
        })),
      ),
    ),
  };
  const requestFacts = {
    get: () => ({
      factsOf: jest.fn((requestIds: readonly string[]) => {
        const m = new Map<string, { planId: string }>();
        for (const id of requestIds) m.set(id, { planId: `plan-${id}` });
        return Promise.resolve(m);
      }),
    }),
  };
  const service = new CommitmentMonthSettlementService(
    runner,
    commitments as unknown as CommitmentRepo,
    budgetFacts as unknown as BudgetFactsRepo,
    commitmentMonths as unknown as CommitmentMonthRepo,
    yearLock,
    audit as unknown as AuditApi,
    catalog as unknown as CatalogApi,
    requestFacts as unknown as CommitmentRequestFactsHook,
  );

  return { service, commitments };
}

describe('CommitmentMonthSettlementService prior-year gating (Q2 = A)', () => {
  const held2026: Record<string, MockCommitment> = {
    'c-k2': {
      id: 'c-k2',
      requestId: 'req-k2',
      year: 2026,
      amountMinor: 1_000_000n,
      releasedMinor: 0n,
      appliedMinor: 700_000n,
      currency: 'VND',
      state: 'HELD',
      organizationId: ORG,
      costCenterId: 'cc-1',
      attachedVersionId: 'v-1',
    },
    'c-k1': {
      id: 'c-k1',
      requestId: 'req-k1',
      year: 2026,
      amountMinor: 1_000_000n,
      releasedMinor: 0n,
      appliedMinor: 0n,
      currency: 'VND',
      state: 'HELD',
      organizationId: ORG,
      costCenterId: 'cc-1',
      attachedVersionId: 'v-1',
    },
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('on >= 02-01 without priorDecemberReady, does not sweep prior year and warns once per business day', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, commitments } = setup({
      heldYearsBefore: [2026],
      commitmentsById: held2026,
      heldByYear: { 2026: [held2026['c-k2'], held2026['c-k1']] },
      planKindByRequest: { 'req-k2': 'K2', 'req-k1': 'K1' },
    });

    const first = await service.runPass({
      organizationId: ORG,
      today: '2027-02-03',
      now: NOW,
      readyMonths: [],
      priorDecemberReady: false,
      priorDecemberMissingSubscriptionIds: ['sub-1', 'sub-2'],
    });
    const second = await service.runPass({
      organizationId: ORG,
      today: '2027-02-03',
      now: NOW,
      readyMonths: [],
      priorDecemberReady: false,
      priorDecemberMissingSubscriptionIds: ['sub-1', 'sub-2'],
    });

    expect(first.sweptCommitments).toBe(0);
    expect(second.sweptCommitments).toBe(0);
    expect(commitments.release).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const warned = String(warnSpy.mock.calls[0]?.[0] ?? '');
    expect(warned).toContain('2026');
    expect(warned).toContain('2 missing');
    expect(warned).toContain('sub-1');
    expect(warned).toContain('sub-2');
  });

  it('sweeps prior-year K2 commitments once priorDecemberReady is true, leaving K1 untouched', async () => {
    const { service, commitments } = setup({
      heldYearsBefore: [2026],
      commitmentsById: held2026,
      heldByYear: { 2026: [held2026['c-k2'], held2026['c-k1']] },
      planKindByRequest: { 'req-k2': 'K2', 'req-k1': 'K1' },
    });

    const swept = await service.runPass({
      organizationId: ORG,
      today: '2027-02-03',
      now: NOW,
      readyMonths: [],
      priorDecemberReady: true,
    });

    expect(swept.sweptCommitments).toBe(1);
    expect(swept.releasedMinor).toBe(300_000n);
    expect(commitments.release).toHaveBeenCalledTimes(1);
    expect(commitments.release).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ id: 'c-k2' }),
      expect.objectContaining({
        takeMinor: 300_000n,
        reason: 'YEAR_END_SEAT_MONTHS',
        reasonText: 'year:2026',
      }),
    );
  });

  it('still sweeps years older than currentYear - 1 even when priorDecemberReady is false', async () => {
    const held2025: MockCommitment = { ...held2026['c-k2'], id: 'c-k2-2025', year: 2025 };
    const { service, commitments } = setup({
      heldYearsBefore: [2025],
      commitmentsById: { 'c-k2-2025': held2025 },
      heldByYear: { 2025: [held2025] },
      planKindByRequest: { 'req-k2': 'K2' },
    });

    const swept = await service.runPass({
      organizationId: ORG,
      today: '2027-02-03',
      now: NOW,
      readyMonths: [],
      priorDecemberReady: false,
    });

    expect(swept.sweptCommitments).toBe(1);
    expect(commitments.release).toHaveBeenCalledTimes(1);
  });
});
