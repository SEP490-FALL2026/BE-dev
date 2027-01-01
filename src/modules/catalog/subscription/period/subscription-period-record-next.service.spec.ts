import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { FinanceApi } from '../../../finance/public/finance.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { PlanFactsService } from '../../plan/plan-facts.service';
import type { SubscriptionPeriodLinesService } from '../../subscription-line/subscription-period-lines.service';
import type { SubscriptionPoolService } from '../pool/subscription-pool.service';
import { carriedOriginalPrice } from '../subscription.policy';
import { SubscriptionPricingService } from '../subscription-pricing.service';
import type { SubscriptionRepo } from '../subscription.repo';
import type { SubscriptionRecord } from '../subscription.types';
import { SubscriptionWindowsService } from '../subscription-windows.service';
import type { SubscriptionPeriodRepo } from './subscription-period.repo';
import { SubscriptionPeriodService } from './subscription-period.service';

const TODAY = '2026-11-17';

function prevRecord(): SubscriptionRecord {
  return {
    id: 'sub-1',
    planId: 'plan-1',
    planName: 'Team',
    planPricingModel: 'PER_SEAT',
    planProvisioningType: 'K2',
    planHasAdminConsole: false,
    applicationId: 'app-1',
    applicationName: 'Slack',
    applicationLogoUrl: null,
    applicationKind: 'SAAS',
    vendor: { id: 'vendor-1', name: 'Vendor' },
    kind: 'TERM',
    status: 'ACTIVE',
    purchasedQuantity: 14,
    unitPrice: { amountMinor: 500000n, currency: 'VND', recordedOn: '2026-01-01' },
    monthlyUnitPriceMinor: 500000n,
    priceSnapshot: null,
    originalPrice: null,
    billingCycle: 'ANNUAL',
    commitmentTermMonths: 12,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    renewalDate: '2027-01-01',
    noticeDeadline: '2026-12-01',
    noticePeriodDays: null,
    autoRenew: true,
    allowsMidTermReduction: false,
    responsibleItAdminEmployeeId: 'emp-1',
    vendorMinimumSeats: 5,
    isPrimaryForPlan: false,
    renewedFromId: null,
    workspace: { id: 'ws-1', name: 'Slack WS' },
    seatCounting: 'FIXED',
    minimumSeatsTotal: 14,
    invoicedLater: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };
}

it('MUT-N11 does not carry the foreign price from a period without lines', () => {
  const previous = { ...prevRecord(), originalPrice: { amountMinor: 400n, currency: 'USD' } };

  expect(carriedOriginalPrice(previous, 'ANNUAL', [], true)).toBeNull();
});

describe('SubscriptionPeriodService.recordNext multi-line ACTIVE pricing', () => {
  /** Renews the two-line period with the lines in the order given and returns what was inserted. */
  async function renewWith(
    lines: { previousLineId: string; quantity: number }[],
    originalPrice: SubscriptionRecord['originalPrice'] = null,
  ) {
    const subscriptions = {
      findMany: jest.fn(),
      find: jest.fn().mockResolvedValue({ ...prevRecord(), originalPrice }),
      lock: jest.fn(),
      successorsOf: jest.fn().mockResolvedValue(new Map()),
      insert: jest.fn((_tx: DbTx, created: Partial<SubscriptionRecord>) =>
        Promise.resolve({ ...prevRecord(), ...created, id: 'sub-2' }),
      ),
    };
    const plans = {
      lockShared: jest.fn().mockResolvedValue({
        applicationKind: 'SAAS',
        provisioningType: 'K2',
        applicationStatus: 'ACTIVE',
      }),
    };
    // The real pricing: the price recorded today and the snapshot of the same currency are what the renewal writes.
    const pricing = new SubscriptionPricingService(
      {} as FinanceApi,
      {
        businessToday: jest.fn().mockResolvedValue(TODAY),
        getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }),
      } as unknown as OrganizationReadApi,
    );
    const audit = { record: jest.fn() };
    const pool = { releasePrimary: jest.fn() };
    const parameters = { getValuesAt: jest.fn().mockResolvedValue([30]) };
    const oldLines = [
      {
        id: 'line-std',
        subscriptionId: 'sub-1',
        workspaceId: 'ws-1',
        monthlyUnitPriceMinor: 500000n,
        minimumSeats: 5,
        closedReason: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        id: 'line-prm',
        subscriptionId: 'sub-1',
        workspaceId: 'ws-1',
        monthlyUnitPriceMinor: 2500000n,
        minimumSeats: null,
        closedReason: null,
        createdAt: new Date('2026-01-02T00:00:00Z'),
      },
    ];
    const periodLines = {
      linesOf: jest.fn().mockResolvedValue(oldLines),
      lockLinesOf: jest.fn().mockResolvedValue(oldLines),
      closeLines: jest.fn(),
      createRenewedLines: jest.fn().mockResolvedValue([]),
      carryEmergencySeats: jest.fn(),
    };
    const service = new SubscriptionPeriodService(
      subscriptions as unknown as SubscriptionRepo,
      {} as SubscriptionPeriodRepo,
      plans as unknown as PlanFactsService,
      pricing,
      audit as unknown as AuditApi,
      pool as unknown as SubscriptionPoolService,
      new SubscriptionWindowsService(parameters as unknown as OperatingParametersApi),
      periodLines as unknown as SubscriptionPeriodLinesService,
    );

    await service.recordNext(
      {} as DbTx,
      { systemCorrelationId: 'auto-sub-2' },
      {
        previousSubscriptionId: 'sub-1',

        carrySeats: [],
        purchasedQuantity: 14,
        billingCycle: 'ANNUAL',
        startDate: '2027-01-01',
        renewalDate: '2028-01-01',
        noticeDeadline: '2027-12-01',
        autoRenew: true,
        allowsMidTermReduction: false,
        renewalId: 'ren-2',
        autoRecorded: true,
        lines,
      },
    );

    return subscriptions.insert.mock.calls[0][1];
  }

  const RATE_ONE = 10n ** 10n;
  const bothLines = [
    { previousLineId: 'line-std', quantity: 12 },
    { previousLineId: 'line-prm', quantity: 2 },
  ];

  it('VD-N11f carries the foreign price only when both unchanged lines keep seats', async () => {
    const originalPrice = { amountMinor: 400n, currency: 'USD' };
    const fewer = await renewWith([{ ...bothLines[0], quantity: 0 }, bothLines[1]], originalPrice);
    expect(fewer.originalPrice).toBeNull();

    const all = await renewWith(bothLines, originalPrice);
    expect(all.originalPrice).toEqual(originalPrice);
  });

  it('prices a two-line ANNUAL period at 12 times the monthly price of its first line, with the snapshot of the same currency (RATE_ONE)', async () => {
    const inserted = await renewWith(bothLines);

    expect(inserted).toMatchObject({
      status: 'ACTIVE',
      unitPrice: { amountMinor: 6_000_000n, currency: 'VND', recordedOn: TODAY },
      priceSnapshot: { reportingMinor: 6_000_000n, rate: RATE_ONE, rateSource: 'SAME_CURRENCY' },
      monthlyUnitPriceMinor: 500000n,
    });
  });

  it('takes the price of the period from the first line it keeps by creation (created_at, id), not from the order the renewal names the lines in', async () => {
    const inserted = await renewWith([...bothLines].reverse());

    expect(inserted).toMatchObject({
      unitPrice: { amountMinor: 6_000_000n, currency: 'VND' },
      priceSnapshot: { reportingMinor: 6_000_000n, rate: RATE_ONE },
      monthlyUnitPriceMinor: 500000n,
    });
  });

  it('skips a line that is no longer kept (no seat): the next kept line by creation prices the period', async () => {
    const inserted = await renewWith([
      { previousLineId: 'line-std', quantity: 0 },
      { previousLineId: 'line-prm', quantity: 2 },
    ]);

    expect(inserted).toMatchObject({
      unitPrice: { amountMinor: 30_000_000n, currency: 'VND' },
      priceSnapshot: { reportingMinor: 30_000_000n, rate: RATE_ONE },
      monthlyUnitPriceMinor: 2_500_000n,
    });
  });
});
