import { K1_TERM_LIMIT_MONTHS } from '../../../../core/term-limit';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { PaymentScheduleFacts } from '../../../catalog/public/subscription-period.types';
import type { SubscriptionLineRecord } from '../../../catalog/subscription-line/subscription-line.types';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { LicensingOpenGrantsApi } from '../../../licensing/public/licensing-open-grants.api';
import type { GrantedSeatOfRequest } from '../../../licensing/public/licensing-open-grants.types';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type {
  PurchaseInvoiceCoverageService,
  SubscriptionPeriodInvoiceFact,
} from '../period-coverage/purchase-invoice-period-coverage.service';
import { PurchaseInvoiceMissingPeriodsQueryService } from '../purchase-invoice-missing-periods-query.service';
import type { PurchaseInvoiceRepo, TermGrantFacts } from '../purchase-invoice.repo';

const finance: AuthenticatedPrincipal = {
  subject: 'u1',
  appUserId: 'u1',
  sessionId: 's1',
  employeeId: 'fin-1',
  directRoles: ['FINANCE'],
  roles: ['FINANCE'],
};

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
  renewalDate: null,
  autoRenew: true,
  endsOn: null,
  invoicedLater: false,
  recordedAt: new Date('2026-10-01T03:00:00Z'),
  ...over,
});

interface World {
  today?: string;
  grants?: TermGrantFacts[];
  kinds?: Record<string, 'K1' | 'K2'>;
  commitments?: Record<string, 1 | 12 | null>;
  seats?: GrantedSeatOfRequest[];
  schedules?: PaymentScheduleFacts[];
  subscriptionLines?: Record<string, Partial<SubscriptionLineRecord>[]>;
  subscriptionInvoices?: Record<string, SubscriptionPeriodInvoiceFact[]>;
  lots?: string[];
  coveredLots?: string[];
  nonWorking?: string[];
  lateInvoiceDays?: number;
}

function buildService(world: World) {
  const completedTermGrants = jest.fn().mockResolvedValue(world.grants ?? []);
  const openServiceMonths = jest.fn().mockResolvedValue({ byRequest: new Map(), bySubscription: new Map() });
  const subscriptionPeriodInvoices = jest.fn((ids: readonly string[]) => {
    const map = new Map<string, SubscriptionPeriodInvoiceFact[]>();
    for (const id of ids) {
      if (world.subscriptionInvoices && id in world.subscriptionInvoices) map.set(id, world.subscriptionInvoices[id]);
    }
    return Promise.resolve(map);
  });
  const lotCoverage = jest.fn((ids: readonly string[]) =>
    Promise.resolve({
      existingIds: new Set((world.lots ?? []).filter((id) => ids.includes(id))),
      coveredIds: new Set(world.coveredLots ?? []),
    }),
  );
  const requestFactsByIds = jest.fn((ids: readonly string[]) =>
    Promise.resolve(new Map((world.grants ?? []).filter((g) => ids.includes(g.id)).map((g) => [g.id, g]))),
  );
  const findPlanSeatTargets = jest.fn((planIds: readonly string[]) =>
    Promise.resolve(
      planIds.map((planId) => ({
        planId,
        provisioningType: world.kinds?.[planId] ?? 'K1',
        referenceCommitmentMonths: world.commitments?.[planId] ?? null,
      })),
    ),
  );
  const getPlanSummariesWithLogo = jest.fn((ids: readonly string[]) =>
    Promise.resolve(
      ids.map((planId) => ({
        planId,
        planName: `Plan ${planId}`,
        applicationName: `App ${planId}`,
        applicationLogoUrl: null,
      })),
    ),
  );
  const listPaymentSchedules = jest.fn().mockResolvedValue(world.schedules ?? []);
  const linesOfSubscriptions = jest.fn((ids: readonly string[]) => {
    const map = new Map<string, SubscriptionLineRecord[]>();
    for (const id of ids) {
      const raw = world.subscriptionLines?.[id];
      if (!raw) continue;
      map.set(
        id,
        raw.map((line, i) => ({
          id: line.id ?? `line-${i + 1}`,
          organizationId: 'org-1',
          subscriptionId: id,
          workspaceId: 'ws-1',
          planId: 'plan-k2',
          monthlyUnitPriceMinor: 100000n,
          minimumSeats: null,
          ledgerOpenedOn: line.ledgerOpenedOn ?? null,
          renewedFromLineId: null,
          closedOn: line.closedOn ?? null,
          closedReason: line.closedReason ?? null,
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
        })),
      );
    }
    return Promise.resolve(map);
  });
  const getPurchaseFacts = jest.fn((ids: readonly string[]) =>
    Promise.resolve(
      (world.schedules ?? [])
        .filter((s) => ids.includes(s.subscriptionId))
        .map((s) => ({
          subscriptionId: s.subscriptionId,
          planId: s.planId,
          responsibleItAdminEmployeeId: s.responsibleItAdminEmployeeId,
          kind: 'TERM' as const,
          status: 'ACTIVE' as const,
          provisioningType: 'K2' as const,
          commitmentTermMonths: 1 as const,
          billingCycle: s.billingCycle,
          purchasedQuantity: 10,
          monthlyPriceMinor: 100000n,
          cycleMonths: s.billingCycle === 'MONTHLY' ? 1 : s.billingCycle === 'QUARTERLY' ? 3 : 12,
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
  const listHeldSeatsOfRequests = jest.fn().mockResolvedValue(world.seats ?? []);
  const service = new PurchaseInvoiceMissingPeriodsQueryService(
    { completedTermGrants, openServiceMonths } as unknown as PurchaseInvoiceRepo,
    { subscriptionPeriodInvoices, lotCoverage, requestFactsByIds } as unknown as PurchaseInvoiceCoverageService,
    { findPlanSeatTargets, getPlanSummariesWithLogo } as unknown as CatalogApi,
    { listPaymentSchedules, linesOfSubscriptions, getPurchaseFacts } as unknown as SubscriptionPeriodApi,
    { listHeldSeatsOfRequests } as unknown as LicensingOpenGrantsApi,
    {
      getOrganization: () => Promise.resolve({ timeZone: 'Asia/Ho_Chi_Minh' }),
      businessToday: () => Promise.resolve(world.today ?? '2026-11-18'),
      getItAdminScope: jest.fn(),
      getDepartmentBriefs: jest.fn().mockResolvedValue([]),
    } as unknown as OrganizationReadApi,
    { findUsableItAdminEmployeeIds: jest.fn() } as unknown as IdentityAccessApi,
    {
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set(world.nonWorking ?? [])),
      getValue: jest.fn().mockResolvedValue(world.lateInvoiceDays ?? 95),
    } as unknown as OperatingParametersApi,
  );

  return { service, listHeldSeatsOfRequests, completedTermGrants };
}

describe('PurchaseInvoiceMissingPeriodsQueryService HD-1, coverage, invoicedLater, NOT_OWED, K1 annual', () => {
  it('unpaidPeriods returns periods with paymentDate <= today even before dueDate, while missing filters to overdue', async () => {
    const { service } = buildService({ grants: [grant()], seats: [seat('r-1')], today: '2026-11-10' });

    expect(await service.unpaidPeriods()).toEqual([
      expect.objectContaining({
        kind: 'REQUEST',
        subjectId: 'r-1',
        paymentDate: '2026-11-10',
        serviceMonth: '2026-11-01',
        months: 1,
        dueDate: '2026-11-16',
      }),
    ]);
    expect((await service.pageFor(finance, { page: 1, pageSize: 100 })).items).toEqual([]);
  });

  it('requires all live lines to be invoiced for multi-line subscription coverage (F-3)', async () => {
    const sub = schedule({ recordedAt: new Date('2026-11-01T00:00:00Z') });
    const lines = [
      { id: 'l-1', ledgerOpenedOn: '2026-10-01', closedOn: null, closedReason: null },
      { id: 'l-2', ledgerOpenedOn: '2026-10-01', closedOn: null, closedReason: null },
    ];
    const oneLineOnly = buildService({
      schedules: [sub],
      subscriptionLines: { 's-1': lines },
      subscriptionInvoices: { 's-1': [{ serviceMonth: '2026-11', subscriptionLineIds: ['l-1'] }] },
      today: '2026-11-20',
    });
    const bothLines = buildService({
      schedules: [sub],
      subscriptionLines: { 's-1': lines },
      subscriptionInvoices: {
        's-1': [
          { serviceMonth: '2026-11', subscriptionLineIds: ['l-1'] },
          { serviceMonth: '2026-11', subscriptionLineIds: ['l-2'] },
        ],
      },
      today: '2026-11-20',
    });

    expect((await oneLineOnly.service.unpaidPeriods()).map((p) => p.paymentDate)).toEqual(['2026-11-05']);
    expect(await bothLines.service.unpaidPeriods()).toEqual([]);
  });

  it('periodStates evaluates SUBSCRIPTION, REQUEST, and LICENSE_LOT (STOCK & REQUEST) coverage', async () => {
    const sub = schedule({ recordedAt: new Date('2026-10-01T00:00:00Z') });
    const { service } = buildService({
      schedules: [sub],
      subscriptionLines: {
        's-1': [
          { id: 'l-1', ledgerOpenedOn: '2026-10-01', closedOn: null, closedReason: null },
          { id: 'l-2', ledgerOpenedOn: '2026-10-01', closedOn: null, closedReason: null },
        ],
      },
      subscriptionInvoices: {
        's-1': [
          { serviceMonth: '2026-10', subscriptionLineIds: ['l-1', 'l-2'] },
          { serviceMonth: '2026-11', subscriptionLineIds: ['l-1'] },
        ],
      },
      lots: ['lot-stock', 'lot-req', 'lot-unpaid'],
      coveredLots: ['lot-stock', 'lot-req'],
      today: '2026-11-20',
    });

    const states = await service.periodStates([
      { kind: 'SUBSCRIPTION', subjectId: 's-1', paymentDate: '2026-10-05' },
      { kind: 'SUBSCRIPTION', subjectId: 's-1', paymentDate: '2026-11-05' },
      { kind: 'LICENSE_LOT', subjectId: 'lot-stock', paymentDate: '2026-10-15' },
      { kind: 'LICENSE_LOT', subjectId: 'lot-req', paymentDate: '2026-10-16' },
      { kind: 'LICENSE_LOT', subjectId: 'lot-unpaid', paymentDate: '2026-10-17' },
    ]);

    expect(states.get('SUBSCRIPTION:s-1:2026-10-05')).toBe('COVERED');
    expect(states.get('SUBSCRIPTION:s-1:2026-11-05')).toBe('UNPAID');
    expect(states.get('LICENSE_LOT:lot-stock:2026-10-15')).toBe('COVERED');
    expect(states.get('LICENSE_LOT:lot-req:2026-10-16')).toBe('COVERED');
    expect(states.get('LICENSE_LOT:lot-unpaid:2026-10-17')).toBe('UNPAID');
  });

  it('delays missing flag for invoicedLater monthly subscription until 5 working days after next period (AC-2.3)', async () => {
    const figma = schedule({
      subscriptionId: 's-figma',
      billingCycle: 'MONTHLY',
      startDate: '2026-01-27',
      renewalDate: '2026-12-27',
      invoicedLater: true,
      recordedAt: new Date('2026-11-01T00:00:00Z'),
    });
    const onDue = buildService({ schedules: [figma], nonWorking: ['2027-01-01'], today: '2027-01-04' });
    const afterDue = buildService({ schedules: [figma], nonWorking: ['2027-01-01'], today: '2027-01-05' });

    expect((await onDue.service.pageFor(finance, { page: 1, pageSize: 100 })).items).toEqual([]);
    expect(
      (await afterDue.service.pageFor(finance, { page: 1, pageSize: 100 })).items.map((r) => r.servicePeriodMonth),
    ).toEqual(['2026-11']);
  });

  it('marks subscription keys NOT_OWED when off-grid, < startDate, >= stopsAt, > endsOn, or missing (R-7)', async () => {
    const shifted = schedule({
      subscriptionId: 's-shifted',
      startDate: '2026-01-05',
      renewalDate: '2026-12-15',
      autoRenew: true,
    });
    const nonRenewing = schedule({
      subscriptionId: 's-stop',
      startDate: '2026-01-05',
      endDate: '2026-11-05',
      renewalDate: null,
      autoRenew: false,
    });
    const closedLines = schedule({
      subscriptionId: 's-closed',
      startDate: '2026-01-05',
      renewalDate: '2026-12-05',
      autoRenew: true,
    });
    const { service } = buildService({
      schedules: [shifted, nonRenewing, closedLines],
      subscriptionLines: {
        's-closed': [{ id: 'l-1', ledgerOpenedOn: '2026-01-05', closedOn: '2026-10-31', closedReason: 'ENDED' }],
      },
      today: '2026-12-20',
    });

    const states = await service.periodStates([
      { kind: 'SUBSCRIPTION', subjectId: 's-shifted', paymentDate: '2026-11-05' },
      { kind: 'SUBSCRIPTION', subjectId: 's-shifted', paymentDate: '2026-11-15' },
      { kind: 'SUBSCRIPTION', subjectId: 's-shifted', paymentDate: '2025-12-15' },
      { kind: 'SUBSCRIPTION', subjectId: 's-stop', paymentDate: '2026-11-05' },
      { kind: 'SUBSCRIPTION', subjectId: 's-closed', paymentDate: '2026-11-05' },
      { kind: 'SUBSCRIPTION', subjectId: 's-missing', paymentDate: '2026-11-05' },
      { kind: 'LICENSE_LOT', subjectId: 'lot-missing', paymentDate: '2026-11-05' },
    ]);

    expect(states.get('SUBSCRIPTION:s-shifted:2026-11-05')).toBe('NOT_OWED');
    expect(states.get('SUBSCRIPTION:s-shifted:2026-11-15')).toBe('UNPAID');
    expect(states.get('SUBSCRIPTION:s-shifted:2025-12-15')).toBe('NOT_OWED');
    expect(states.get('SUBSCRIPTION:s-stop:2026-11-05')).toBe('NOT_OWED');
    expect(states.get('SUBSCRIPTION:s-closed:2026-11-05')).toBe('NOT_OWED');
    expect(states.get('SUBSCRIPTION:s-missing:2026-11-05')).toBe('NOT_OWED');
    expect(states.get('LICENSE_LOT:lot-missing:2026-11-05')).toBe('NOT_OWED');
  });

  it('K1 N-3: NOT_OWED when request missing or readable lastDay < paymentDate, UNPAID when seat revoked (R54), forwards tx (M-L2-2)', async () => {
    const tx = { __tag: 'tx' } as unknown as DbTx;
    const { service, listHeldSeatsOfRequests } = buildService({
      grants: [grant({ id: 'r-ended' }), grant({ id: 'r-r54' })],
      seats: [seat('r-ended', { expectedEndDate: '2026-12-09' })],
      today: '2026-12-20',
    });

    const states = await service.periodStates(
      [
        { kind: 'REQUEST', subjectId: 'r-missing', paymentDate: '2026-12-10' },
        { kind: 'REQUEST', subjectId: 'r-ended', paymentDate: '2026-12-10' },
        { kind: 'REQUEST', subjectId: 'r-r54', paymentDate: '2026-11-10' },
      ],
      tx,
    );

    expect(states.get('REQUEST:r-missing:2026-12-10')).toBe('NOT_OWED');
    expect(states.get('REQUEST:r-ended:2026-12-10')).toBe('NOT_OWED');
    expect(states.get('REQUEST:r-r54:2026-11-10')).toBe('UNPAID');
    expect(listHeldSeatsOfRequests).toHaveBeenCalledWith(
      { grantRequestIds: ['r-ended', 'r-r54'], namedRoots: [] },
      '2026-12-20',
      tx,
    );
  });

  it('excludes K1 plans with referenceCommitmentMonths = 12 regardless of termMonths (9 or 12) and keeps K1 monthly (S2.4, HD-7)', async () => {
    for (const termMonths of [9, 12]) {
      const { service, listHeldSeatsOfRequests, completedTermGrants } = buildService({
        grants: [grant({ id: 'r-annual', planId: 'plan-k1-annual', termMonths })],
        kinds: { 'plan-k1-annual': 'K1' },
        commitments: { 'plan-k1-annual': 12 },
        seats: [seat('r-annual', { expectedEndDate: null })],
        today: '2027-11-20',
      });

      expect(await service.unpaidPeriods()).toEqual([]);
      expect(completedTermGrants).toHaveBeenCalledWith(
        expect.objectContaining({ maxTermMonths: K1_TERM_LIMIT_MONTHS }),
      );
      expect(listHeldSeatsOfRequests).not.toHaveBeenCalled();
    }

    const { service } = buildService({
      grants: [grant({ id: 'r-monthly', planId: 'plan-k1-monthly', termMonths: 12 })],
      kinds: { 'plan-k1-monthly': 'K1' },
      commitments: { 'plan-k1-monthly': 1 },
      seats: [seat('r-monthly', { expectedEndDate: null })],
      today: '2027-11-20',
    });

    expect(await service.unpaidPeriods()).toHaveLength(12);
  });
});
