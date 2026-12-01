import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { LicenseLotRepo } from '../license-lot/license-lot.repo';
import type { LicenseLotRecord } from '../license-lot/license-lot.types';
import type { PlanFactsService } from '../plan/plan-facts.service';
import type { SubscriptionLineRepo } from '../subscription-line/subscription-line.repo';
import type { SubscriptionLineSeatsService } from '../subscription-line/subscription-line-seats.service';
import type { SubscriptionLineRecord } from '../subscription-line/subscription-line.types';
import { SeatTargetService } from './seat-target.service';
import type { SubscriptionRepo } from './subscription.repo';
import type { SubscriptionRecord } from './subscription.types';

type Type = 'K1' | 'K2' | 'K4';

const plan = (id: string, provisioningType: Type) => ({
  id,
  name: `Plan ${id}`,
  applicationId: 'app-1',
  applicationName: 'App',
  applicationKind: 'SAAS' as const,
  provisioningType,
  keyBinding: provisioningType === 'K4' ? ('ACCOUNT' as const) : null,
  referenceCommitmentMonths: 12 as const,
  applicationStatus: 'APPROVED' as const,
  pricingModel: 'PER_SEAT' as const,
  applicationVendorId: 'vendor-1',
});

const subscription = (provisioningType: Type): SubscriptionRecord =>
  ({
    id: 'sub-b',
    planId: 'plan-b',
    planProvisioningType: provisioningType,
    kind: 'TERM',
    status: 'ACTIVE',
    purchasedQuantity: 10,
    billingCycle: 'ANNUAL',
    startDate: '2026-07-01',
    endDate: '2027-06-30',
    unitPrice: { amountMinor: 6_000_000n, currency: 'VND', recordedOn: '2026-07-01' },
    priceSnapshot: { reportingMinor: 6_000_000n, reportingCurrency: 'VND' },
    allowsMidTermReduction: false,
  }) as unknown as SubscriptionRecord;

const lineOf = (planId: string): SubscriptionLineRecord => ({
  id: `line-${planId}`,
  organizationId: 'org-1',
  subscriptionId: 'sub-b',
  workspaceId: 'ws-1',
  planId,
  monthlyUnitPriceMinor: 500_000n,
  minimumSeats: null,
  ledgerOpenedOn: null,
  renewedFromLineId: null,
  closedOn: null,
  closedReason: null,
  createdAt: new Date('2026-07-01T00:00:00.000Z'),
  updatedAt: new Date('2026-07-01T00:00:00.000Z'),
});

describe('SeatTargetService (the plan asked for against the plan the period serves)', () => {
  const tx = { kind: 'tx' } as unknown as DbTx;
  const lot = { id: 'sub-b', planId: 'plan-b', legacySubscriptionId: 'sub-b', licenseCount: 3 } as LicenseLotRecord;

  const build = (type: Type, lines: Record<string, SubscriptionLineRecord | null>) => {
    const planOf = (id: string) => Promise.resolve(plan(id, type));
    const lockShared = jest.fn((_tx: DbTx, id: string) => planOf(id));
    const lockByPeriodAndPlan = jest.fn((_tx: DbTx, _sub: string, id: string) => Promise.resolve(lines[id] ?? null));
    const findOfPlan = jest.fn((_sub: string, id: string) => Promise.resolve(lines[id] ?? null));
    const service = new SeatTargetService(
      {
        find: jest.fn().mockResolvedValue(subscription(type)),
        lock: jest.fn().mockResolvedValue(subscription(type)),
      } as unknown as SubscriptionRepo,
      {
        lockShared,
        find: jest.fn((id: string) => planOf(id)),
        lookups: jest.fn(async (ids: readonly string[]) => Promise.all(ids.map((id) => planOf(id)))),
      } as unknown as PlanFactsService,
      { lockByPeriodAndPlan, findOfPlan } as unknown as SubscriptionLineRepo,
      { seatsOn: jest.fn().mockResolvedValue(7) } as unknown as SubscriptionLineSeatsService,
      { businessToday: jest.fn().mockResolvedValue('2026-12-01') } as unknown as OrganizationReadApi,
      {
        find: jest.fn().mockResolvedValue(type === 'K4' ? lot : null),
        lock: jest.fn().mockResolvedValue(type === 'K4' ? lot : null),
      } as unknown as LicenseLotRepo,
    );

    return { service, lockShared };
  };

  it('K2 names the plan of the period when it is the plan asked for', async () => {
    const { service } = build('K2', { 'plan-b': lineOf('plan-b') });

    const target = await service.lock(tx, { subscriptionId: 'sub-b', planId: 'plan-b', servingOn: '2026-12-01' });

    expect(target).toMatchObject({ planId: 'plan-b', subscriptionId: 'sub-b', subscriptionLineId: 'line-plan-b' });
  });

  it('K2 names the plan asked for when the period holds a line of it (many lines)', async () => {
    const { service, lockShared } = build('K2', { 'plan-a': lineOf('plan-a'), 'plan-b': lineOf('plan-b') });

    const target = await service.lock(tx, { subscriptionId: 'sub-b', planId: 'plan-a', servingOn: '2026-12-01' });

    expect(target).toMatchObject({ planId: 'plan-a', subscriptionId: 'sub-b', subscriptionLineId: 'line-plan-a' });
    expect(lockShared).toHaveBeenCalledWith(tx, 'plan-a');
  });

  it('K2 names the plan of the period when it has no line of the plan asked for, so the caller reads the mismatch', async () => {
    const { service, lockShared } = build('K2', { 'plan-b': lineOf('plan-b') });

    const target = await service.lock(tx, { subscriptionId: 'sub-b', planId: 'plan-a', servingOn: '2026-12-01' });

    expect(target).toMatchObject({ planId: 'plan-b', subscriptionId: 'sub-b', subscriptionLineId: 'line-plan-b' });
    expect(lockShared).not.toHaveBeenCalledWith(tx, 'plan-a');
  });

  it('K2 reads the same without a lock', async () => {
    const { service } = build('K2', { 'plan-b': lineOf('plan-b') });

    const target = await service.find({ subscriptionId: 'sub-b', planId: 'plan-a', servingOn: '2026-12-01' });

    expect(target?.planId).toBe('plan-b');
  });

  it('K1 always names the plan of the period', async () => {
    const { service } = build('K1', {});

    const target = await service.lock(tx, { subscriptionId: 'sub-b', planId: 'plan-a' });

    expect(target).toMatchObject({ kind: 'PLAN', planId: 'plan-b', subscriptionId: null });
  });

  it('K4 names the plan of the lot, not the plan asked for', async () => {
    const { service } = build('K4', {});

    const byPeriod = await service.lock(tx, { subscriptionId: 'sub-b', planId: 'plan-a' });
    const byLot = await service.lock(tx, { licenseLotId: 'sub-b', planId: 'plan-a' });
    const read = await service.find({ licenseLotId: 'sub-b', planId: 'plan-a' });

    expect(byPeriod?.planId).toBe('plan-b');
    expect(byLot).toMatchObject({ planId: 'plan-b', licenseLotId: 'sub-b' });
    expect(read?.planId).toBe('plan-b');
  });
});
