import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { LicensingSeatMonthApi } from '../../licensing/public/licensing-seat-month.api';
import type { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import { RunningMonthPoolEstimateService } from './running-month-pool-estimate.service';
import { runningMonthEstimateMinor } from './shared-pool-line.policy';

describe('the shared-pool transfer estimate', () => {
  it('VD-F12c does not deduct a running month for a different budget year', async () => {
    const getSubscriptionsGrantingOn = jest.fn();
    const service = new RunningMonthPoolEstimateService(
      { getSubscriptionsGrantingOn } as unknown as CatalogApi,
      {} as SubscriptionPeriodApi,
      {} as SeatLedgerApi,
      {} as LicensingSeatMonthApi,
      {} as OrganizationHistoryApi,
    );
    await expect(service.ofYear(2027, '2026-11-30', {} as DbTx)).resolves.toBe(0n);
    expect(getSubscriptionsGrantingOn).not.toHaveBeenCalled();
  });

  it('floors each line at zero seats and skips a missing monthly price', () => {
    expect(
      runningMonthEstimateMinor([
        { bought: 5, heldByDepartments: 3, monthlyMinor: 300_000n },
        { bought: 1, heldByDepartments: 2, monthlyMinor: 300_000n },
        { bought: 5, heldByDepartments: 0, monthlyMinor: null },
      ]),
    ).toBe(600_000n);
  });
});
