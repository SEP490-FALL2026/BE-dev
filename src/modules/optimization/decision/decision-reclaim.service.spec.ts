import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { LicensingGhostSeatApi } from '../../licensing/public/licensing-ghost-seat.api';
import type { LicensingApi } from '../../licensing/public/licensing.api';
import type { NotificationsApi } from '../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { DecisionReclaimService, REVOCATION_DUE_WORKING_DAYS_PARAMETER } from './decision-reclaim.service';

describe('DecisionReclaimService revocation deadline', () => {
  it.each([
    ['2026-12-10', '2026-12-10', 5, [], '2026-12-16'],
    ['2026-12-12', '2026-12-12', 1, [], '2026-12-14'],
    ['2026-12-10', '2026-12-10', 5, ['2026-12-14'], '2026-12-17'],
    ['2026-12-10', '2026-12-16', 1, [], '2026-12-16'],
  ] as const)(
    'sets a deadline from %s (start %s, %s working days, holidays %j)',
    async (notBefore, start, count, holidays, dueOn) => {
      const getValue = jest.fn().mockResolvedValue(count);
      const parameters = { getValue, getNonWorkingDates: jest.fn().mockResolvedValue(new Set(holidays)) };
      const service = new DecisionReclaimService(
        {} as LicensingApi,
        {} as LicensingGhostSeatApi,
        parameters as unknown as OperatingParametersApi,
        {} as NotificationsApi,
      );
      const tx = {} as DbTx;
      await expect(service.revocationTiming(tx, notBefore, start)).resolves.toEqual({ notBefore, dueOn });
      expect(getValue).toHaveBeenCalledWith(REVOCATION_DUE_WORKING_DAYS_PARAMETER, tx);
    },
  );
});
