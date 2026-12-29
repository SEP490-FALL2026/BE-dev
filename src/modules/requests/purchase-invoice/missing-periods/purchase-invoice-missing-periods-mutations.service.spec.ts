import { K1_TERM_LIMIT_MONTHS } from '../../../../core/term-limit';
import { instantAtWallClock } from '../../../../core/working-days';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { PaymentScheduleFacts } from '../../../catalog/public/subscription-period.types';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { LicensingOpenGrantsApi } from '../../../licensing/public/licensing-open-grants.api';
import type { GrantedSeatOfRequest } from '../../../licensing/public/licensing-open-grants.types';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { nextState } from '../../invoice-task/invoice-task.policy';
import type { PurchaseInvoiceCoverageService } from '../period-coverage/purchase-invoice-period-coverage.service';
import { PurchaseInvoiceMissingPeriodsQueryService } from '../purchase-invoice-missing-periods-query.service';
import type { PurchaseInvoiceRepo, TermGrantFacts } from '../purchase-invoice.repo';

const grant = (over: Partial<TermGrantFacts> = {}): TermGrantFacts => ({
  id: 'r-1',
  planId: 'plan-k1',
  departmentId: 'd-1',
  grantCompletedAt: new Date('2026-11-10T10:00:00Z'),
  termMonths: 3,
  ...over,
});

const seat = (requestId: string, over: Partial<GrantedSeatOfRequest> = {}): GrantedSeatOfRequest => ({
  requestId,
  rootAssignmentId: 'a-1',
  rootValidFrom: '2026-11-01',
  laterAssignmentIds: [],
  assignmentId: 'a-1',
  employeeId: 'e-1',
  planId: 'plan-k1',
  owningDepartmentId: 'd-1',
  expectedEndDate: '2027-02-09',
  validUntil: null,
  ...over,
});

const schedule = (over: Partial<PaymentScheduleFacts> = {}): PaymentScheduleFacts => ({
  renewedFromId: null,
  subscriptionId: 's-1',
  planId: 'plan-k2',
  responsibleItAdminEmployeeId: 'it-1',
  billingCycle: 'MONTHLY',
  startDate: '2026-01-05',
  endDate: null,
  renewalDate: '2026-12-15',
  autoRenew: true,
  endsOn: null,
  invoicedLater: false,
  recordedAt: new Date('2026-10-01T03:00:00Z'),
  ...over,
});

interface World {
  today: string;
  grants?: TermGrantFacts[];
  seats?: GrantedSeatOfRequest[];
  schedules?: PaymentScheduleFacts[];
  subscriptionStatuses?: Record<string, 'ACTIVE' | 'CANCELLED' | 'EXPIRED'>;
}

function buildService(world: World) {
  const completedTermGrants = jest.fn(({ since }: { since: Date }) =>
    Promise.resolve((world.grants ?? []).filter((g) => g.grantCompletedAt >= since)),
  );
  const openServiceMonths = jest.fn().mockResolvedValue({ byRequest: new Map(), bySubscription: new Map() });
  const requestFactsByIds = jest.fn((ids: readonly string[]) =>
    Promise.resolve(new Map((world.grants ?? []).filter((g) => ids.includes(g.id)).map((g) => [g.id, g]))),
  );
  const findPlanSeatTargets = jest.fn((planIds: readonly string[]) =>
    Promise.resolve(planIds.map((planId) => ({ planId, provisioningType: 'K1', referenceCommitmentMonths: null }))),
  );
  const getPurchaseFacts = jest.fn((ids: readonly string[]) =>
    Promise.resolve(
      (world.schedules ?? [])
        .filter((s) => ids.includes(s.subscriptionId))
        .map((s) => ({
          subscriptionId: s.subscriptionId,
          planId: s.planId,
          responsibleItAdminEmployeeId: s.responsibleItAdminEmployeeId,
          kind: 'TERM' as const,
          status: world.subscriptionStatuses?.[s.subscriptionId] ?? ('ACTIVE' as const),
          provisioningType: 'K2' as const,
          commitmentTermMonths: 1 as const,
          billingCycle: s.billingCycle,
          purchasedQuantity: 10,
          monthlyPriceMinor: 100000n,
          cycleMonths: 1,
          startDate: s.startDate,
          endDate: s.endDate,
          endExclusive: null,
          renewalDate: s.renewalDate,
          noticeDeadline: null,
          noticePeriodDays: null,
          autoRenew: s.autoRenew,
          vendorMinimumSeats: null,
          nextPeriodPurchasedQuantity: null,
        })),
    ),
  );
  const service = new PurchaseInvoiceMissingPeriodsQueryService(
    { completedTermGrants, openServiceMonths } as unknown as PurchaseInvoiceRepo,
    {
      subscriptionPeriodInvoices: jest.fn().mockResolvedValue(new Map()),
      unpaidLots: jest.fn().mockResolvedValue([]),
      lotCoverage: jest.fn().mockResolvedValue({ existingIds: new Set(), coveredIds: new Set(), lots: new Map() }),
      requestFactsByIds,
    } as unknown as PurchaseInvoiceCoverageService,
    { findPlanSeatTargets, getPlanSummariesWithLogo: jest.fn().mockResolvedValue([]) } as unknown as CatalogApi,
    {
      listPaymentSchedules: jest.fn().mockResolvedValue(world.schedules ?? []),
      linesOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
      getPurchaseFacts,
    } as unknown as SubscriptionPeriodApi,
    { listHeldSeatsOfRequests: jest.fn().mockResolvedValue(world.seats ?? []) } as unknown as LicensingOpenGrantsApi,
    {
      getOrganization: () => Promise.resolve({ timeZone: 'Asia/Ho_Chi_Minh' }),
      businessToday: () => Promise.resolve(world.today),
      getItAdminScope: jest.fn(),
      getDepartmentBriefs: jest.fn().mockResolvedValue([]),
    } as unknown as OrganizationReadApi,
    { findUsableItAdminEmployeeIds: jest.fn() } as unknown as IdentityAccessApi,
    {
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set()),
      getValue: jest.fn().mockResolvedValue(95),
    } as unknown as OperatingParametersApi,
  );

  return { service, completedTermGrants };
}

describe('PurchaseInvoiceMissingPeriodsQueryService mutation boundary pins', () => {
  it('reads K1 grants completed up to 12 months back: 11 months ago included, 13 months ago excluded (M24)', async () => {
    const grant11m = grant({ id: 'r-11m', grantCompletedAt: new Date('2026-01-20T03:00:00Z'), termMonths: 12 });
    const grant13m = grant({ id: 'r-13m', grantCompletedAt: new Date('2025-11-20T03:00:00Z'), termMonths: 12 });
    const { service, completedTermGrants } = buildService({
      grants: [grant11m, grant13m],
      seats: [seat('r-11m', { expectedEndDate: null }), seat('r-13m', { expectedEndDate: null })],
      today: '2026-12-20',
    });

    const unpaid = await service.unpaidPeriods();

    expect(completedTermGrants).toHaveBeenCalledWith(
      expect.objectContaining({
        maxTermMonths: K1_TERM_LIMIT_MONTHS,
        since: instantAtWallClock({ date: '2025-12-20', msOfDay: 0 }, 'Asia/Ho_Chi_Minh'),
      }),
    );
    expect(unpaid.some((p) => p.subjectId === 'r-11m' && p.paymentDate === '2026-12-20')).toBe(true);
    expect(unpaid.some((p) => p.subjectId === 'r-13m')).toBe(false);
  });

  it('marks keys of a non-ACTIVE (CANCELLED) subscription NOT_OWED so open tasks close ENDED (M21)', async () => {
    const { service } = buildService({
      schedules: [schedule({ subscriptionId: 's-cancelled' })],
      subscriptionStatuses: { 's-cancelled': 'CANCELLED' },
      today: '2026-12-20',
    });

    const states = await service.periodStates([
      { kind: 'SUBSCRIPTION', subjectId: 's-cancelled', paymentDate: '2026-11-15' },
    ]);

    const state = states.get('SUBSCRIPTION:s-cancelled:2026-11-15');
    expect(state).toBe('NOT_OWED');
    expect(nextState({ state: 'OPEN', closedReason: null }, state!)).toBe('CLOSE_ENDED');
  });

  it('keeps a REQUEST period falling exactly on lastDay as UNPAID and marks the next day NOT_OWED (M22)', async () => {
    const { service } = buildService({
      grants: [grant({ id: 'r-exact', grantCompletedAt: new Date('2026-10-05T03:00:00Z'), termMonths: 3 })],
      seats: [seat('r-exact', { expectedEndDate: '2026-11-05' })],
      today: '2026-12-20',
    });

    const states = await service.periodStates([
      { kind: 'REQUEST', subjectId: 'r-exact', paymentDate: '2026-11-05' },
      { kind: 'REQUEST', subjectId: 'r-exact', paymentDate: '2026-11-06' },
    ]);

    expect(states.get('REQUEST:r-exact:2026-11-05')).toBe('UNPAID');
    expect(states.get('REQUEST:r-exact:2026-11-06')).toBe('NOT_OWED');
  });
});
