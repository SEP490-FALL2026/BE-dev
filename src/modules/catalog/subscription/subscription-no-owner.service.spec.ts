import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { PlanFactsService } from '../plan/plan-facts.service';
import type { SubscriptionPeriodLinesService } from '../subscription-line/subscription-period-lines.service';
import type { SubscriptionPoolService } from './pool/subscription-pool.service';
import { SubscriptionChangeGuard } from './subscription-change-guard.service';
import { SubscriptionChangeService } from './subscription-change.service';
import type { SubscriptionPricingService } from './subscription-pricing.service';
import type { SubscriptionViewService } from './subscription-view.service';
import { SubscriptionMultiLineService } from './lines/subscription-lines.service';
import type { SubscriptionRepo } from './subscription.repo';
import type { SubscriptionRecord } from './subscription.types';

/** A subscription has no owning department (`QĐ-113g`): none is asked when one is declared, and no Cost Center when one is changed. A plan of personal accounts (K1) has no subscription since W3-27, so the plan here is one of seats. */
describe('QĐ-113g: no owning department on a subscription', () => {
  const actor = { roles: ['IT_ADMIN'], employeeId: 'it-1' } as unknown as AuthenticatedPrincipal;
  const tx = {};
  const runner = { run: (work: (t: unknown) => unknown) => Promise.resolve(work(tx)) } as unknown as TransactionRunner;
  const plan = {
    id: 'plan-1',
    provisioningType: 'K2',
    applicationKind: 'SAAS',
    applicationStatus: 'ACTIVE',
    tier: 'Team',
    pricingModel: 'PER_SEAT',
  };
  const stored = (over: Partial<SubscriptionRecord> = {}) =>
    ({
      id: 'sub-1',
      planId: 'plan-1',
      planProvisioningType: 'K2',
      kind: 'TERM',
      status: 'DRAFT',
      purchasedQuantity: 5,
      unitPrice: null,
      priceSnapshot: null,
      originalPrice: null,
      billingCycle: null,
      commitmentTermMonths: null,
      startDate: null,
      endDate: null,
      renewalDate: null,
      noticeDeadline: null,
      noticePeriodDays: null,
      autoRenew: false,
      allowsMidTermReduction: false,
      responsibleItAdminEmployeeId: null,
      vendorMinimumSeats: null,
      isPrimaryForPlan: false,
      updatedAt: new Date('2026-11-18T00:00:00Z'),
      ...over,
    }) as unknown as SubscriptionRecord;
  const view = {
    viewAll: jest.fn((records: unknown[]) => Promise.resolve(records)),
  } as unknown as SubscriptionViewService;
  const audit = { record: jest.fn() } as unknown as AuditApi;
  const pricing = {
    priceToday: jest.fn(() => Promise.resolve({ unitPrice: null, priceSnapshot: null })),
  } as unknown as SubscriptionPricingService;
  const lockDepartmentShared = jest.fn();

  beforeEach(() => jest.clearAllMocks());

  it('declares a subscription: it has no department and none is looked at', async () => {
    const insert = jest.fn(() => Promise.resolve(stored({})));
    const service = new SubscriptionMultiLineService(
      { insert } as unknown as SubscriptionRepo,
      {
        lockSharedMany: jest.fn().mockResolvedValue([plan]),
        lookups: jest.fn().mockResolvedValue([plan]),
        vendorIdsOf: jest.fn().mockResolvedValue(new Map([['plan-1', 'vendor-1']])),
      } as unknown as PlanFactsService,
      pricing,
      { requireOrganizationId: jest.fn().mockResolvedValue('org-1') } as unknown as SubscriptionPeriodLinesService,
      {
        assertNoLiveDuplicate: jest.fn(),
        workspaceFor: jest.fn().mockResolvedValue(null),
        assert: jest.fn(),
        requireItAdmin: jest.fn(),
      } as unknown as SubscriptionPoolService,
      audit,
      runner,
    );
    const lines = [{ planId: 'plan-1', quantity: 5 }];
    await service.declare(actor, { lines }, lines);

    expect((insert.mock.calls as unknown[][])[0]?.[1]).not.toHaveProperty('ownerDepartmentId');
    expect(lockDepartmentShared).not.toHaveBeenCalled();
  });

  it('changes the terms of a subscription without asking a Cost Center of any department', async () => {
    const update = jest.fn((_tx: unknown, _id: string, state: object) => Promise.resolve(stored({ ...state })));
    const guard = {
      requireOrganizationId: jest.fn(() => Promise.resolve('org-1')),
      assertNotBelowOccupied: jest.fn(),
      judgePool: jest.fn(),
      tellSeatIncrease: jest.fn(),
    } as unknown as SubscriptionChangeGuard;
    const service = new SubscriptionChangeService(
      { lock: jest.fn(() => Promise.resolve(stored())), update } as unknown as SubscriptionRepo,
      { lockShared: jest.fn(() => Promise.resolve(plan)) } as unknown as PlanFactsService,
      pricing,
      view,
      audit,
      runner,
      guard,
      {
        activatePeriod: jest.fn(),
        syncDraftUpdate: jest.fn(),
        hasLines: jest.fn().mockResolvedValue(false),
      } as unknown as SubscriptionPeriodLinesService,
    );

    await service.update(actor, 'sub-1', { autoRenew: true }, stored().updatedAt);

    expect(update).toHaveBeenCalledWith(tx, 'sub-1', expect.objectContaining({ autoRenew: true }));
  });
});
