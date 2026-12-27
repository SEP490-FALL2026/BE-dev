import type { DbTx } from '../../src/infrastructure/database/transaction-runner';
import type { AuditApi } from '../../src/modules/audit/public/audit.api';
import type { CatalogPricingApi } from '../../src/modules/catalog/public/catalog-pricing.api';
import type { LicensingSeatMonthApi } from '../../src/modules/licensing/public/licensing-seat-month.api';
import type { SeatOfMonth } from '../../src/modules/licensing/public/licensing-seat-month.types';
import type { OrganizationHistoryApi } from '../../src/modules/organization/public/organization-history.api';
import type { OrganizationReadApi } from '../../src/modules/organization/public/organization-read.api';
import type { CommitmentRepo } from '../../src/modules/budgets/budget/commitment.repo';
import type { CommitmentMonthFacadeService } from '../../src/modules/budgets/commitment/commitment-month-facade.service';
import type { ThresholdAlertService } from '../../src/modules/budgets/threshold/threshold-alert.service';
import { SeatMonthSeatFactsService } from '../../src/modules/budgets/seat-month/seat-month-seat-facts.service';
import type { NewSeatMonthCharge, SeatMonthRepo } from '../../src/modules/budgets/seat-month/seat-month.repo';
import { SeatMonthSubscriptionService } from '../../src/modules/budgets/seat-month/seat-month-subscription.service';

const MONTH = '2026-01-01';
const SUBSCRIPTION = 'sub-1';
const tx = { marker: 'tx' } as unknown as DbTx;

const seat: SeatOfMonth = {
  assignmentId: 'a-1',
  subscriptionId: SUBSCRIPTION,
  planId: 'plan',
  employeeId: 'e-1',
  kind: 'PERSONAL',
  owningDepartmentId: null,
  heldFrom: '2025-12-01',
  heldUntil: null,
  requestId: 'r-1',
  previousRequestId: null,
  renewedEnd: null,
};

/** A row of the month charged before, applied to the commitment `c-2` of the Cost Center `cc-2`, which no seat of the month points at any more. */
const priorRowOfAnotherCommitment = {
  id: 'row-before',
  organizationId: 'org',
  subscriptionId: SUBSCRIPTION,
  assignmentId: 'a-gone',
  employeeId: 'e-gone',
  departmentId: 'd-2',
  costCenterId: 'cc-2',
  month: MONTH,
  days: 31,
  daysInMonth: 31,
  monthlyPriceMinor: 3_000_000n,
  amountMinor: 3_000_000n,
  commitmentId: 'c-2',
  appliedMinor: 3_000_000n,
  computedAt: new Date('2026-01-31T00:00:00Z'),
};

function build(
  options: {
    marked?: boolean;
    attachedVersionId?: string | null;
    priorAttachedVersionId?: string | null;
    requestCommitments?: Record<string, { id: string; year: number }[]>;
    monthlyPriceMinor?: bigint;
    slicesByCommitment?: Record<
      string,
      {
        commitmentId: string;
        month: string;
        seatCount: number;
        shareMinor: bigint;
        appliedMinor: bigint;
        releasedMinor: bigint;
        settledAt: Date | null;
      }[]
    >;
  } = {},
) {
  const calls: string[] = [];
  const watched: { costCenterId: string; year: number }[][] = [];
  const repo = {
    lockMonthOf: jest.fn(() => {
      calls.push('lockMonthOf');
      return Promise.resolve();
    }),
    isCharged: jest.fn(() => Promise.resolve(options.marked ?? false)),
    ofSubscriptionMonth: jest.fn(() =>
      Promise.resolve(options.priorAttachedVersionId === undefined ? [] : [priorRowOfAnotherCommitment]),
    ),
    deleteRows: jest.fn(() => Promise.resolve()),
    insertMany: jest.fn<Promise<void>, [DbTx, readonly NewSeatMonthCharge[]]>().mockResolvedValue(undefined),
    insertReversals: jest.fn(() => Promise.resolve()),
    markCharged: jest.fn(() => Promise.resolve()),
  };
  const licensing = {
    getSeatsOfMonth: jest.fn(() => {
      calls.push('getSeatsOfMonth');
      return Promise.resolve([seat]);
    }),
  };
  const commitments = {
    lockOfRequest: jest.fn((_tx: unknown, requestId: string) =>
      Promise.resolve(
        [
          {
            id: 'c-1',
            year: 2026,
            amountMinor: 100_000_000n,
            releasedMinor: 0n,
            appliedMinor: 0n,
            state: 'HELD',
            organizationId: 'org',
            costCenterId: 'cc-1',
            origin: 'APPROVAL',
            seatMonthlyMinor: 3_000_000n,
            attachedVersionId: options.attachedVersionId === undefined ? 'v-1' : options.attachedVersionId,
          },
        ].flatMap((row) =>
          options.requestCommitments
            ? (options.requestCommitments[requestId] ?? []).map((commitment) => ({ ...row, ...commitment }))
            : [row],
        ),
      ),
    ),
    lockById: jest.fn((_tx: unknown, id: string) =>
      Promise.resolve({
        id,
        requestId: id === 'c-2' ? 'r-gone' : 'r-1',
        year: 2026,
        amountMinor: 100_000_000n,
        releasedMinor: 0n,
        appliedMinor: id === 'c-2' ? 3_000_000n : 0n,
        currency: 'VND',
        state: 'HELD',
        organizationId: 'org',
        costCenterId: id === 'c-2' ? 'cc-2' : 'cc-1',
        attachedVersionId: id === 'c-2' ? options.priorAttachedVersionId || null : 'v-1',
      }),
    ),
    applyInvoice: jest.fn(() => Promise.resolve()),
    giveBackApplied: jest.fn(() => Promise.resolve()),
  };
  const commitmentMonths = {
    lockOfCommitment: jest.fn((_tx: unknown, commitmentId: string) =>
      Promise.resolve(options.slicesByCommitment?.[commitmentId] ?? []),
    ),
    addApplied: jest.fn(() => Promise.resolve()),
    reverseApplied: jest.fn(() => Promise.resolve()),
  };
  const thresholds = {
    watch: jest.fn((_tx: unknown, pairs: { costCenterId: string; year: number }[]) => {
      watched.push(pairs);
      return Promise.resolve({ pairs, usedBefore: new Map() });
    }),
    settle: jest.fn(() => Promise.resolve(0)),
  };
  const service = new SeatMonthSubscriptionService(
    repo as unknown as SeatMonthRepo,
    new SeatMonthSeatFactsService(
      licensing as unknown as LicensingSeatMonthApi,
      {
        getPlacementsBetween: () =>
          Promise.resolve([{ employeeId: 'e-1', departmentId: 'd-1', validFrom: '2025-01-01', validTo: null }]),
      } as unknown as OrganizationHistoryApi,
      { pricesOfMonth: jest.fn().mockResolvedValue(new Map()) } as never,
    ),
    {
      getOrganization: () => Promise.resolve({ id: 'org' }),
      getUnitCostCenterIds: () => Promise.resolve(new Map([['d-1', 'cc-1']])),
    } as unknown as OrganizationReadApi,
    {
      linesOfSubscriptions: () => Promise.resolve(new Map()),
      getPurchaseFacts: () => Promise.resolve([{ monthlyPriceMinor: options.monthlyPriceMinor ?? 3_000_000n }]),
    } as unknown as CatalogPricingApi,
    commitments as unknown as CommitmentRepo,
    commitmentMonths as unknown as CommitmentMonthFacadeService,
    { record: () => Promise.resolve() } as unknown as AuditApi,
    thresholds as unknown as ThresholdAlertService,
  );

  return { service, repo, licensing, commitments, commitmentMonths, calls, watched };
}

export { MONTH, SUBSCRIPTION, tx, seat, build };
