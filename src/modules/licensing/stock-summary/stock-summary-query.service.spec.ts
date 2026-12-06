import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { LicenseKeyRepo } from '../license-key/license-key.repo';
import type { SharedPoolCapacityRepo } from '../shared-pool/shared-pool-capacity.repo';
import { StockSummaryQueryService } from './stock-summary-query.service';

describe('StockSummaryQueryService — Task 4: per-(subscription, plan) occupancy on multi-line subscriptions', () => {
  it('VD-16: multi-line subscription (Standard 4 seats/3 assigned, Premium 2 seats/1 assigned) keeps each plan separate without mixing', async () => {
    const occupancyOfMany = jest.fn().mockResolvedValue(new Map([['sub-1', { occupied: 4, inRevocation: 0 }]]));
    const occupancyOfPlanPairs = jest.fn().mockResolvedValue(
      new Map([
        ['sub-1:plan-std', { occupied: 3, inRevocation: 0 }],
        ['sub-1:plan-prem', { occupied: 1, inRevocation: 0 }],
      ]),
    );
    const service = new StockSummaryQueryService(
      {
        getStockPlans: jest.fn().mockResolvedValue({
          items: [
            {
              planId: 'plan-std',
              planName: 'Team (Standard)',
              provisioningType: 'K2',
              keyBinding: null,
              applicationId: 'app-claude',
              applicationName: 'Claude',
              applicationLogoUrl: null,
              subscriptions: [{ subscriptionId: 'sub-1', purchasedQuantity: 4 }],
            },
            {
              planId: 'plan-prem',
              planName: 'Team (Premium)',
              provisioningType: 'K2',
              keyBinding: null,
              applicationId: 'app-claude',
              applicationName: 'Claude',
              applicationLogoUrl: null,
              subscriptions: [{ subscriptionId: 'sub-1', purchasedQuantity: 2 }],
            },
          ],
          total: 2,
        }),
      } as unknown as CatalogApi,
      { businessToday: jest.fn().mockResolvedValue('2026-12-06') } as unknown as OrganizationReadApi,
      { occupancyOfMany, occupancyOfPlanPairs } as unknown as SharedPoolCapacityRepo,
      {
        countsOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
        deviceOccupiedOfMany: jest.fn().mockResolvedValue(new Map()),
      } as unknown as LicenseKeyRepo,
    );

    const page = await service.list({ page: 1, pageSize: 20 }, 'it-1');

    expect(occupancyOfPlanPairs).toHaveBeenCalledWith(
      [
        { subscriptionId: 'sub-1', planId: 'plan-std' },
        { subscriptionId: 'sub-1', planId: 'plan-prem' },
      ],
      '2026-12-06',
    );
    expect(page.items).toMatchObject([
      {
        plan: { planId: 'plan-std' },
        stock: { kind: 'SEATS', purchased: 4, assigned: 3, free: 1, revoking: 0 },
      },
      {
        plan: { planId: 'plan-prem' },
        stock: { kind: 'SEATS', purchased: 2, assigned: 1, free: 1, revoking: 0 },
      },
    ]);
  });
});
