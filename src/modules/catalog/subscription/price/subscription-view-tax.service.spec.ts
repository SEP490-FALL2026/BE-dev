import type { FinanceApi } from '../../../finance/public/finance.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { PlanFactsService } from '../../plan/plan-facts.service';
import type { SeatOccupancyHook } from '../../public/catalog.extension-points';
import type { WorkspaceForSubscriptionService } from '../../workspace/workspace-for-subscription.service';
import type { SubscriptionLotResponsibleService } from '../responsible/subscription-lot-responsible.service';
import type { SubscriptionGrantingRepo } from '../subscription-granting.repo';
import type { SubscriptionRecord } from '../subscription.types';
import { SubscriptionViewService } from '../subscription-view.service';
import type { SubscriptionWindowsService } from '../subscription-windows.service';

const baseDate = new Date('2026-11-15T00:00:00.000Z');

const unpricedRecord = (): SubscriptionRecord => ({
  id: 'sub-unpriced',
  planId: 'plan-1',
  planName: 'FigJam',
  planPricingModel: 'PER_SEAT',
  planProvisioningType: 'K2',
  planHasAdminConsole: true,
  applicationId: 'app-1',
  applicationName: 'Figma',
  applicationLogoUrl: null,
  applicationKind: 'SAAS',
  vendor: { id: 'v-1', name: 'Figma' },
  kind: 'TERM',
  status: 'ACTIVE',
  purchasedQuantity: 10,
  unitPrice: null,
  monthlyUnitPriceMinor: null,
  priceSnapshot: null,
  originalPrice: null,
  billingCycle: 'MONTHLY',
  commitmentTermMonths: 1,
  startDate: '2026-11-01',
  endDate: '2027-10-31',
  renewalDate: '2027-11-01',
  noticeDeadline: null,
  noticePeriodDays: null,
  autoRenew: false,
  allowsMidTermReduction: false,
  responsibleItAdminEmployeeId: null,
  vendorMinimumSeats: null,
  isPrimaryForPlan: false,
  renewedFromId: null,
  workspace: { id: 'ws-a', name: 'Figma' },
  seatCounting: 'FIXED',
  minimumSeatsTotal: null,
  invoicedLater: false,
  createdAt: baseDate,
  updatedAt: baseDate,
});

describe('SubscriptionViewService.viewAll (NO_PRICE)', () => {
  it('answers NO_PRICE with zero strings and preserves the declared vendor taxProfile.group when unitPrice is null', async () => {
    const estimateTaxMany = jest.fn().mockResolvedValue([]);
    const emptyMap = () => jest.fn().mockResolvedValue(new Map());
    const emptyArr = () => jest.fn().mockResolvedValue([]);
    const service = new SubscriptionViewService(
      {
        findCurrency: jest.fn().mockResolvedValue({ code: 'VND', minorUnit: 0 }),
        taxProfileGroups: jest.fn().mockResolvedValue(new Map([['v-1', { group: 'T2', version: 1 }]])),
        estimateTaxMany,
      } as unknown as FinanceApi,
      {
        businessToday: jest.fn().mockResolvedValue('2026-11-15'),
        getEmployees: emptyArr(),
      } as unknown as OrganizationReadApi,
      {
        vendorAdminsOf: emptyMap(),
        workingAdminsAmong: jest.fn(),
        lookups: emptyArr(),
      } as unknown as PlanFactsService,
      {
        get: () => ({
          seatsAndPlansOfSubscriptions: jest
            .fn()
            .mockResolvedValue({ bySubscription: new Map(), bySubscriptionPlan: new Map() }),
        }),
      } as unknown as SeatOccupancyHook,
      { idsWithSuccessor: jest.fn().mockResolvedValue(new Set()) } as unknown as SubscriptionGrantingRepo,
      { of: emptyMap() } as unknown as SubscriptionWindowsService,
      {
        withLines: jest.fn().mockResolvedValue(new Set()),
        lotResponsibles: emptyMap(),
        linesForSubscriptions: emptyMap(),
      } as unknown as SubscriptionLotResponsibleService,
      {
        findMany: emptyArr(),
        workingAdminsAmong: jest.fn().mockResolvedValue(new Set()),
      } as unknown as WorkspaceForSubscriptionService,
    );

    const [view] = await service.viewAll([unpricedRecord()]);
    expect(view.taxProfile).toEqual({ status: 'DECLARED', group: 'T2' });
    expect(view.taxEstimate).toEqual({
      basis: 'NO_PRICE',
      label: 'NO_PRICE',
      group: null,
      taxAmount: '0',
      deductibleTaxAmount: '0',
      nonDeductibleTaxAmount: '0',
      estimatedCost: '0',
    });
    expect(estimateTaxMany).toHaveBeenCalledWith([]);
  });
});
