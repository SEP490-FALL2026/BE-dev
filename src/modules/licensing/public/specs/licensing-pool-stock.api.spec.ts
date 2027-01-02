import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { SharedPoolService } from '../../shared-pool/shared-pool.service';
import { LicensingPoolStockApi } from '../licensing-pool-stock.api';

describe('LicensingPoolStockApi.getVendorChargeContext (S9)', () => {
  it('forwards startDate from SubscriptionPeriodApi.getPurchaseFacts when renewalDate and endDate are absent', async () => {
    const catalog = {
      findPlanSeatTargets: jest.fn().mockResolvedValue([{ planId: 'plan-1', provisioningType: 'K2' }]),
    } as unknown as CatalogApi;
    const organizationReads = {
      businessToday: jest.fn().mockResolvedValue('2026-12-20'),
    } as unknown as OrganizationReadApi;
    const pool = {
      chosenK2LineContext: jest.fn().mockResolvedValue({
        free: 0,
        chosen: {
          subscriptionId: 'sub-1',
          monthlyUnitPriceMinor: 310_000n,
          minimumSeats: null,
          seatsToday: 5,
        },
      }),
    } as unknown as SharedPoolService;
    const periods = {
      getPurchaseFacts: jest.fn().mockResolvedValue([
        {
          subscriptionId: 'sub-1',
          commitmentTermMonths: 12,
          billingCycle: 'MONTHLY',
          startDate: '2026-11-05',
          renewalDate: null,
          endDate: null,
        },
      ]),
    } as unknown as SubscriptionPeriodApi;

    const api = new LicensingPoolStockApi(pool, organizationReads, catalog, periods);
    const ctx = await api.getVendorChargeContext('plan-1');

    expect(ctx).toEqual({
      today: '2026-12-20',
      free: 0,
      commitmentTermMonths: 12,
      billingCycle: 'MONTHLY',
      startDate: '2026-11-05',
      renewalDate: null,
      endDate: null,
      monthlyUnitPriceMinor: 310_000n,
      minimumSeats: null,
      seatsToday: 5,
    });
  });
});
