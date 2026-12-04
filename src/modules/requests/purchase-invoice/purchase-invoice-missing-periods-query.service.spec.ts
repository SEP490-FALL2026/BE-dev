import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { LicenseLotView } from '../../catalog/public/license-lot.types';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { PaymentScheduleFacts, SubscriptionPurchaseFacts } from '../../catalog/public/subscription-period.types';
import type { SubscriptionLineRecord } from '../../catalog/subscription-line/subscription-line.types';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { LicensingOpenGrantsApi } from '../../licensing/public/licensing-open-grants.api';
import type { GrantedSeatOfRequest } from '../../licensing/public/licensing-open-grants.types';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type {
  PurchaseInvoiceCoverageRepo,
  SubscriptionPeriodInvoiceFact,
} from './purchase-invoice-coverage.repo';
import { PurchaseInvoiceMissingPeriodsQueryService } from './purchase-invoice-missing-periods-query.service';
import type { OpenServiceMonths, PurchaseInvoiceRepo, TermGrantFacts } from './purchase-invoice.repo';

const actor = (roles: string[]): AuthenticatedPrincipal => ({
  subject: 'u1',
  appUserId: 'u1',
  sessionId: 's1',
  employeeId: 'it-1',
  directRoles: roles,
  roles,
});

const grant = (over: Partial<TermGrantFacts> = {}): TermGrantFacts => ({
  id: 'r-1',
  planId: 'plan-k1',
  departmentId: 'd-1',
  // 10/11/2026 at 17:00 in Ho Chi Minh City.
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
const none = (): OpenServiceMonths => ({ byRequest: new Map(), bySubscription: new Map() });

interface World {
  today?: string;
  grants?: TermGrantFacts[];
  kinds?: Record<string, 'K1' | 'K2'>;
  commitments?: Record<string, 1 | 12 | null>;
  seats?: GrantedSeatOfRequest[];
  schedules?: PaymentScheduleFacts[];
  subscriptionLines?: Record<string, Partial<SubscriptionLineRecord>[]>;
  subscriptionInvoices?: Record<string, SubscriptionPeriodInvoiceFact[]>;
  purchaseFacts?: SubscriptionPurchaseFacts[];
  lots?: LicenseLotView[];
  coveredLots?: string[];
  months?: OpenServiceMonths;
  nonWorking?: string[];
  lateInvoiceDays?: number;
  organization?: { timeZone: string } | null;
  scope?: string[];
}

function serviceIn(world: World) {
  const completedTermGrants = jest.fn().mockResolvedValue(world.grants ?? []);
  const openServiceMonths = jest.fn().mockResolvedValue(world.months ?? none());
  const subscriptionPeriodInvoices = jest.fn((ids: readonly string[]) => {
    const map = new Map<string, SubscriptionPeriodInvoiceFact[]>();
    for (const id of ids) {
      if (world.subscriptionInvoices && id in world.subscriptionInvoices) {
        map.set(id, world.subscriptionInvoices[id]);
      } else {
        const legacyMonths = world.months?.bySubscription.get(id);
        if (legacyMonths) {
          map.set(
            id,
            [...legacyMonths].map((serviceMonth) => ({ serviceMonth, subscriptionLineIds: [] })),
          );
        }
      }
    }

    return Promise.resolve(map);
  });
  const coveredLotIds = jest.fn().mockResolvedValue(new Set(world.coveredLots ?? []));
  const requestFactsByIds = jest.fn((ids: readonly string[]) => {
    const map = new Map<string, TermGrantFacts>();
    for (const g of world.grants ?? []) {
      if (ids.includes(g.id)) map.set(g.id, g);
    }

    return Promise.resolve(map);
  });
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
      if (raw) {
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
    }

    return Promise.resolve(map);
  });
  const getPurchaseFacts = jest.fn((ids: readonly string[]) => {
    if (world.purchaseFacts) {
      return Promise.resolve(world.purchaseFacts.filter((f) => ids.includes(f.subscriptionId)));
    }

    return Promise.resolve(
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
    );
  });
  const findLotsByIds = jest.fn((ids: readonly string[]) => {
    const map = new Map<string, LicenseLotView>();
    for (const lot of world.lots ?? []) {
      if (ids.includes(lot.id)) map.set(lot.id, lot);
    }

    return Promise.resolve(map);
  });
  const listHeldSeatsOfRequests = jest.fn().mockResolvedValue(world.seats ?? []);
  const getNonWorkingDates = jest.fn().mockResolvedValue(new Set(world.nonWorking ?? []));
  const getValue = jest.fn().mockResolvedValue(world.lateInvoiceDays ?? 95);
  const getItAdminScope = jest.fn().mockResolvedValue(world.scope ?? ['d-1']);
  const service = new PurchaseInvoiceMissingPeriodsQueryService(
    { completedTermGrants, openServiceMonths } as unknown as PurchaseInvoiceRepo,
    { subscriptionPeriodInvoices, coveredLotIds, requestFactsByIds } as unknown as PurchaseInvoiceCoverageRepo,
    { findPlanSeatTargets, getPlanSummariesWithLogo } as unknown as CatalogApi,
    { listPaymentSchedules, linesOfSubscriptions, getPurchaseFacts } as unknown as SubscriptionPeriodApi,
    { findLotsByIds } as unknown as LicenseLotApi,
    { listHeldSeatsOfRequests } as unknown as LicensingOpenGrantsApi,
    {
      getOrganization: () =>
        Promise.resolve(world.organization === undefined ? { timeZone: 'Asia/Ho_Chi_Minh' } : world.organization),
      businessToday: () => Promise.resolve(world.today ?? '2026-11-18'),
      getItAdminScope,
      getDepartmentBriefs: (ids: readonly string[]) =>
        Promise.resolve(ids.map((id) => ({ id, name: `Department ${id}` }))),
    } as unknown as OrganizationReadApi,
    { findUsableItAdminEmployeeIds: jest.fn() } as unknown as IdentityAccessApi,
    { getNonWorkingDates, getValue } as unknown as OperatingParametersApi,
  );

  return {
    service,
    completedTermGrants,
    openServiceMonths,
    subscriptionPeriodInvoices,
    coveredLotIds,
    findPlanSeatTargets,
    listPaymentSchedules,
    linesOfSubscriptions,
    listHeldSeatsOfRequests,
    getNonWorkingDates,
    getItAdminScope,
  };
}

const finance = actor(['FINANCE']);
const itAdmin = actor(['IT_ADMIN']);
const all = { page: 1, pageSize: 100 };
const monthsOf = async (world: World, who = finance) =>
  (await serviceIn(world).service.pageFor(who, all)).items.map((row) => row.servicePeriodMonth);

describe('PurchaseInvoiceMissingPeriodsQueryService (PI-2, QĐ-111x, R-30)', () => {
  describe('the right a request granted', () => {
    const running: World = { grants: [grant()], seats: [seat('r-1')] };

    it('is marked on 17/11/2026 for a payment on Tuesday 10/11/2026 and not on 16/11: the payment day is the first of the five working days (T-PI, QĐ-104k(2))', async () => {
      expect(await monthsOf({ ...running, today: '2026-11-16' })).toEqual([]);
      expect(await monthsOf({ ...running, today: '2026-11-17' })).toEqual(['2026-11']);
    });

    it('gives the period what the IT Admin needs to find it: the request, the month, the days, the plan and the department', async () => {
      const { service } = serviceIn(running);

      const { items } = await service.pageFor(finance, all);

      expect(items).toEqual([
        {
          linkKind: 'REQUEST',
          requestId: 'r-1',
          subscriptionId: null,
          label: 'NEW_PURCHASE',
          servicePeriodMonth: '2026-11',
          periodIndex: 1,
          periodCount: 3,
          paymentDate: '2026-11-10',
          dueDate: '2026-11-16',
          plan: { planId: 'plan-k1', planName: 'Plan plan-k1', applicationName: 'App plan-k1', logoUrl: null },
          department: { id: 'd-1', name: 'Department d-1' },
        },
      ]);
    });

    it('counts the days nobody works: with 12/11 a holiday the same payment is on time on 17/11', async () => {
      expect(await monthsOf({ ...running, nonWorking: ['2026-11-12'], today: '2026-11-17' })).toEqual([]);
      expect(await monthsOf({ ...running, nonWorking: ['2026-11-12'], today: '2026-11-18' })).toEqual(['2026-11']);
    });

    it('reads the days nobody works from the earliest payment through the lookahead window, once (R-6)', async () => {
      const world = serviceIn(running);

      await world.service.pageFor(finance, all);

      expect(world.getNonWorkingDates).toHaveBeenCalledTimes(1);
      expect(world.getNonWorkingDates).toHaveBeenCalledWith('2026-11-10', '2027-04-02');
    });

    it('is marked for each month that came and passed its due day, and not for the months to come', async () => {
      expect(await monthsOf({ ...running, today: '2026-12-17' })).toEqual(['2026-11', '2026-12']);
      expect(await monthsOf({ ...running, today: '2026-12-16' })).toEqual(['2026-11']);
    });

    it('is not marked for a month that has an invoice that was not returned, and is for one that has none', async () => {
      const months = none();
      months.byRequest.set('r-1', new Set(['2026-11']));

      expect(await monthsOf({ ...running, months, today: '2026-12-18' })).toEqual(['2026-12']);
    });

    it('is called a period, not a new purchase, once the request has another invoice', async () => {
      const months = none();
      months.byRequest.set('r-1', new Set(['2026-12']));
      const { service } = serviceIn({ ...running, months, today: '2026-12-18' });

      const [row] = (await service.pageFor(finance, all)).items;

      expect(row).toMatchObject({ servicePeriodMonth: '2026-11', label: 'PERIOD', periodIndex: 1, periodCount: 3 });
    });

    it('stops where the seat stops: a seat that ends on 09/12 pays no month on the 10th', async () => {
      const world = { ...running, seats: [seat('r-1', { expectedEndDate: '2026-12-09' })], today: '2026-12-30' };

      expect(await monthsOf(world)).toEqual(['2026-11']);
    });

    it('is not a right that is paying once no seat of the request is held: nothing is marked', async () => {
      expect(await monthsOf({ ...running, seats: [] })).toEqual([]);
    });

    it('is not asked about a plan that is not paid by the month: a request for a K2 seat has no month', async () => {
      const { service, listHeldSeatsOfRequests } = serviceIn({ ...running, kinds: { 'plan-k1': 'K2' } });

      expect((await service.pageFor(finance, all)).items).toEqual([]);
      expect(listHeldSeatsOfRequests).not.toHaveBeenCalled();
    });

    it('asks for the seats of the requests of the plans paid by the month, on the day the organization is on', async () => {
      const { service, listHeldSeatsOfRequests } = serviceIn({
        grants: [grant(), grant({ id: 'r-2', planId: 'plan-k2' })],
        kinds: { 'plan-k1': 'K1', 'plan-k2': 'K2' },
        seats: [seat('r-1')],
      });

      await service.pageFor(finance, all);

      expect(listHeldSeatsOfRequests).toHaveBeenCalledWith({ grantRequestIds: ['r-1'], namedRoots: [] }, '2026-11-18');
    });

    it('reads the grant day in the calendar of the organization, not in UTC: 18:00 UTC on 09/11 is already 10/11 in Ho Chi Minh City', async () => {
      const world = { ...running, grants: [grant({ grantCompletedAt: new Date('2026-11-09T18:00:00Z') })] };

      expect((await serviceIn(world).service.pageFor(finance, all)).items[0].paymentDate).toBe('2026-11-10');
    });
  });

  describe('the subscription an IT Admin answers for', () => {
    const owned: World = { schedules: [schedule()], today: '2026-12-14' };

    it('is marked for each payment day from the day the system knew it, with the due day of each', async () => {
      const { service } = serviceIn(owned);

      const { items } = await service.pageFor(finance, all);

      expect(items.map((row) => [row.servicePeriodMonth, row.paymentDate, row.dueDate, row.label])).toEqual([
        ['2026-10', '2026-10-05', '2026-10-09', 'RENEWAL'],
        ['2026-11', '2026-11-05', '2026-11-11', 'RENEWAL'],
        ['2026-12', '2026-12-05', '2026-12-11', 'RENEWAL'],
      ]);
      expect(items[0]).toMatchObject({ linkKind: 'SUBSCRIPTION', requestId: null, subscriptionId: 's-1' });
    });

    it('is not marked for a month an invoice of the subscription names', async () => {
      const months = none();
      months.bySubscription.set('s-1', new Set(['2026-11']));

      expect(await monthsOf({ ...owned, months })).toEqual(['2026-10', '2026-12']);
    });

    it('is paid once for the months of its cycle: an invoice of any of the three months of a quarter pays the quarter', async () => {
      const quarterly = schedule({
        billingCycle: 'QUARTERLY',
        startDate: '2026-10-05',
        recordedAt: new Date('2026-10-01T03:00:00Z'),
      });
      const months = none();

      expect(await monthsOf({ schedules: [quarterly], today: '2026-12-14', months })).toEqual(['2026-10']);
      months.bySubscription.set('s-1', new Set(['2026-12']));
      expect(await monthsOf({ schedules: [quarterly], today: '2026-12-14', months })).toEqual([]);
    });
  });

  describe('the subscription periods an IT Admin sees', () => {
    const pooled: World = { schedules: [schedule({})], today: '2026-12-14' };

    it('are those of the subscriptions the caller answers for, with no department; Finance sees every subscription', async () => {
      const forFinance = await serviceIn(pooled).service.pageFor(finance, all);
      const forItAdmin = await serviceIn({ ...pooled, scope: ['d-9'] }).service.pageFor(itAdmin, all);

      expect(forFinance.items.map((row) => row.servicePeriodMonth)).toEqual(['2026-10', '2026-11', '2026-12']);
      expect(forFinance.items.map((row) => row.department)).toEqual([null, null, null]);
      expect(forItAdmin.items).toEqual(forFinance.items);
    });

    it('leave out the subscriptions another IT Admin or nobody answers for, and the count follows', async () => {
      const world: World = {
        today: '2026-12-14',
        schedules: [
          schedule({ subscriptionId: 's-mine' }),
          schedule({ subscriptionId: 's-other', responsibleItAdminEmployeeId: 'it-2' }),
          schedule({ subscriptionId: 's-none', responsibleItAdminEmployeeId: null }),
        ],
      };
      const { service } = serviceIn(world);

      const mine = await service.pageFor(itAdmin, all);
      const everything = await service.pageFor(finance, all);

      expect(new Set(mine.items.map((row) => row.subscriptionId))).toEqual(new Set(['s-mine']));
      expect(new Set(everything.items.map((row) => row.subscriptionId))).toEqual(
        new Set(['s-mine', 's-other', 's-none']),
      );
      expect(
        await service.countOf({ kind: 'DEPARTMENTS', departmentIds: [], responsibleItAdminEmployeeId: 'it-2' }),
      ).toBe(3);
    });

    it('reads no department name for a subscription period: it has no owning department', async () => {
      const mixed: World = {
        schedules: [schedule({}), schedule({ subscriptionId: 's-2' })],
        today: '2026-12-14',
      };
      const { items } = await serviceIn(mixed).service.pageFor(finance, all);

      expect(items.filter((row) => row.subscriptionId === 's-1').map((row) => row.department)).toEqual([
        null,
        null,
        null,
      ]);
      expect(items.filter((row) => row.subscriptionId === 's-2').map((row) => row.department)).toEqual([
        null,
        null,
        null,
      ]);
    });
  });

  describe('whose periods are read, how they are ordered and paged', () => {
    it('reads the departments the IT Admin works and every owner for Finance', async () => {
      const forIt = serviceIn({ scope: ['d-1', 'd-2'] });
      const forFinance = serviceIn({});

      await forIt.service.pageFor(itAdmin, all);
      await forFinance.service.pageFor(finance, all);

      expect(forIt.getItAdminScope).toHaveBeenCalledWith('it-1', expect.any(Function));
      expect(forIt.completedTermGrants).toHaveBeenCalledWith(
        expect.objectContaining({ departmentIds: ['d-1', 'd-2'] }),
      );
      expect(forIt.listPaymentSchedules).toHaveBeenCalledWith();
      expect(forFinance.getItAdminScope).not.toHaveBeenCalled();
      expect(forFinance.completedTermGrants).toHaveBeenCalledWith(expect.objectContaining({ departmentIds: null }));
      expect(forFinance.listPaymentSchedules).toHaveBeenCalledWith();
    });

    it('counts the periods of the departments it is given: the total the list answers for them', async () => {
      const world = serviceIn({
        grants: [grant()],
        seats: [seat('r-1')],
        schedules: [schedule()],
        today: '2026-12-14',
      });

      expect(
        await world.service.countOf({
          kind: 'DEPARTMENTS',
          departmentIds: ['d-1'],
          responsibleItAdminEmployeeId: 'it-1',
        }),
      ).toBe(4);
      expect(world.listPaymentSchedules).toHaveBeenCalledWith();
    });

    it('puts the oldest due day first, then the link and the month, and pages after the count', async () => {
      const world = {
        grants: [grant({ id: 'r-2', grantCompletedAt: new Date('2026-11-12T10:00:00Z') }), grant({ id: 'r-1' })],
        seats: [seat('r-1'), seat('r-2')],
        schedules: [schedule()],
        today: '2026-11-30',
      };

      const first = await serviceIn(world).service.pageFor(finance, { page: 1, pageSize: 2 });
      const second = await serviceIn(world).service.pageFor(finance, { page: 2, pageSize: 2 });

      expect(first.pagination).toEqual({ page: 1, pageSize: 2, totalItems: 4, totalPages: 2 });
      expect(first.items.map((row) => [row.requestId ?? row.subscriptionId, row.dueDate])).toEqual([
        ['s-1', '2026-10-09'],
        ['s-1', '2026-11-11'],
      ]);
      expect(second.items.map((row) => [row.requestId ?? row.subscriptionId, row.dueDate])).toEqual([
        ['r-1', '2026-11-16'],
        ['r-2', '2026-11-18'],
      ]);
    });

    it('answers nothing before the installation, and reads no names for an empty page', async () => {
      expect(await monthsOf({ organization: null, grants: [grant()], seats: [seat('r-1')] })).toEqual([]);
      const empty = serviceIn({ today: '2026-11-16', grants: [grant()], seats: [seat('r-1')] });

      expect((await empty.service.pageFor(finance, all)).pagination.totalItems).toBe(0);
    });
  });

  describe('unpaidPeriods and periodStates (HD-1, S2.1, F-2, F-3)', () => {
    it('unpaidPeriods returns periods with paymentDate <= today even before dueDate, while missing filters to overdue', async () => {
      const world = serviceIn({
        grants: [grant()],
        seats: [seat('r-1')],
        today: '2026-11-10',
      });

      const unpaid = await world.service.unpaidPeriods();
      const missing = await world.service.pageFor(finance, all);

      expect(unpaid).toEqual([
        expect.objectContaining({
          kind: 'REQUEST',
          subjectId: 'r-1',
          paymentDate: '2026-11-10',
          serviceMonth: '2026-11-01',
          months: 1,
          dueDate: '2026-11-16',
        }),
      ]);
      expect(missing.items).toEqual([]);
    });

    it('requires all live lines to be invoiced for multi-line subscription coverage (F-3)', async () => {
      const sub = schedule({ recordedAt: new Date('2026-11-01T00:00:00Z') });
      const lines = [
        { id: 'l-1', ledgerOpenedOn: '2026-10-01', closedOn: null, closedReason: null },
        { id: 'l-2', ledgerOpenedOn: '2026-10-01', closedOn: null, closedReason: null },
      ];
      const oneLineOnly = serviceIn({
        schedules: [sub],
        subscriptionLines: { 's-1': lines },
        subscriptionInvoices: { 's-1': [{ serviceMonth: '2026-11', subscriptionLineIds: ['l-1'] }] },
        today: '2026-11-20',
      });
      const bothLines = serviceIn({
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
      const stockLot = {
        id: 'lot-stock',
        purpose: 'STOCK',
        requestId: null,
        purchasedOn: '2026-10-15',
      } as unknown as LicenseLotView;
      const reqLot = {
        id: 'lot-req',
        purpose: 'REQUEST',
        requestId: 'r-lot',
        purchasedOn: '2026-10-16',
      } as unknown as LicenseLotView;
      const unpaidLot = {
        id: 'lot-unpaid',
        purpose: 'STOCK',
        requestId: null,
        purchasedOn: '2026-10-17',
      } as unknown as LicenseLotView;
      const { service } = serviceIn({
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
        lots: [stockLot, reqLot, unpaidLot],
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
      // Period 2026-11-27 -> next period 2026-12-27 (Sun) -> due 2027-01-01; with holiday 2027-01-01 -> due 2027-01-04
      expect(
        await monthsOf({
          schedules: [figma],
          nonWorking: ['2027-01-01'],
          today: '2027-01-04',
        }),
      ).toEqual([]);
      expect(
        await monthsOf({
          schedules: [figma],
          nonWorking: ['2027-01-01'],
          today: '2027-01-05',
        }),
      ).toEqual(['2026-11']);
    });
  });

  describe('periodStates NOT_OWED rules (R-7, N-3, R54)', () => {
    it('marks subscription keys NOT_OWED when off-grid after renewalDate change, < startDate, >= stopsAt, > endsOn, or missing', async () => {
      const shifted = schedule({
        subscriptionId: 's-shifted',
        startDate: '2026-01-05',
        renewalDate: '2026-12-15', // changed from 5th to 15th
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
      const { service } = serviceIn({
        schedules: [shifted, nonRenewing, closedLines],
        subscriptionLines: {
          's-closed': [{ id: 'l-1', ledgerOpenedOn: '2026-01-05', closedOn: '2026-10-31', closedReason: 'ENDED' }],
        },
        today: '2026-12-20',
      });

      const states = await service.periodStates([
        { kind: 'SUBSCRIPTION', subjectId: 's-shifted', paymentDate: '2026-11-05' }, // off-grid
        { kind: 'SUBSCRIPTION', subjectId: 's-shifted', paymentDate: '2026-11-15' }, // on-grid
        { kind: 'SUBSCRIPTION', subjectId: 's-shifted', paymentDate: '2025-12-15' }, // < startDate
        { kind: 'SUBSCRIPTION', subjectId: 's-stop', paymentDate: '2026-11-05' }, // >= stopsAt
        { kind: 'SUBSCRIPTION', subjectId: 's-closed', paymentDate: '2026-11-05' }, // > endsOn
        { kind: 'SUBSCRIPTION', subjectId: 's-missing', paymentDate: '2026-11-05' }, // missing
        { kind: 'LICENSE_LOT', subjectId: 'lot-missing', paymentDate: '2026-11-05' }, // missing lot
      ]);

      expect(states.get('SUBSCRIPTION:s-shifted:2026-11-05')).toBe('NOT_OWED');
      expect(states.get('SUBSCRIPTION:s-shifted:2026-11-15')).toBe('UNPAID');
      expect(states.get('SUBSCRIPTION:s-shifted:2025-12-15')).toBe('NOT_OWED');
      expect(states.get('SUBSCRIPTION:s-stop:2026-11-05')).toBe('NOT_OWED');
      expect(states.get('SUBSCRIPTION:s-closed:2026-11-05')).toBe('NOT_OWED');
      expect(states.get('SUBSCRIPTION:s-missing:2026-11-05')).toBe('NOT_OWED');
      expect(states.get('LICENSE_LOT:lot-missing:2026-11-05')).toBe('NOT_OWED');
    });

    it('K1 N-3: NOT_OWED when request missing or readable lastDay < paymentDate, but UNPAID when seat already revoked (R54)', async () => {
      const { service } = serviceIn({
        grants: [
          grant({ id: 'r-ended' }),
          grant({ id: 'r-r54' }),
        ],
        seats: [
          // r-ended has held seat ending 2026-12-09 (< paymentDate 2026-12-10)
          seat('r-ended', { expectedEndDate: '2026-12-09' }),
          // r-r54 has NO held seats (already revoked after paymentDate) -> lastDay unreadable -> NOT NOT_OWED!
        ],
        today: '2026-12-20',
      });

      const states = await service.periodStates([
        { kind: 'REQUEST', subjectId: 'r-missing', paymentDate: '2026-12-10' },
        { kind: 'REQUEST', subjectId: 'r-ended', paymentDate: '2026-12-10' },
        { kind: 'REQUEST', subjectId: 'r-r54', paymentDate: '2026-11-10' },
      ]);

      expect(states.get('REQUEST:r-missing:2026-12-10')).toBe('NOT_OWED');
      expect(states.get('REQUEST:r-ended:2026-12-10')).toBe('NOT_OWED');
      expect(states.get('REQUEST:r-r54:2026-11-10')).toBe('UNPAID');
    });
  });

  describe('K1 annual plan exclusion (S2.4, HD-7)', () => {
    it('excludes K1 plans with referenceCommitmentMonths = 12 regardless of termMonths (9 or 12)', async () => {
      for (const termMonths of [9, 12]) {
        const { service, listHeldSeatsOfRequests } = serviceIn({
          grants: [grant({ id: 'r-annual', planId: 'plan-k1-annual', termMonths })],
          kinds: { 'plan-k1-annual': 'K1' },
          commitments: { 'plan-k1-annual': 12 },
          seats: [seat('r-annual', { expectedEndDate: null })],
          today: '2027-11-20',
        });

        expect(await service.unpaidPeriods()).toEqual([]);
        expect(listHeldSeatsOfRequests).not.toHaveBeenCalled();
      }
    });

    it('keeps 12 monthly periods for a K1 monthly plan with a 12-month request', async () => {
      const { service } = serviceIn({
        grants: [grant({ id: 'r-monthly', planId: 'plan-k1-monthly', termMonths: 12 })],
        kinds: { 'plan-k1-monthly': 'K1' },
        commitments: { 'plan-k1-monthly': 1 },
        seats: [seat('r-monthly', { expectedEndDate: null })],
        today: '2027-11-20',
      });

      expect(await service.unpaidPeriods()).toHaveLength(12);
    });
  });
});
