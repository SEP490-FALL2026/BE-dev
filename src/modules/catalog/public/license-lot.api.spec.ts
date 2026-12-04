import type { LicenseLotCreateService } from '../license-lot/license-lot-create.service';
import type { LicenseLotLockService } from '../license-lot/license-lot-lock.service';
import type { LicenseLotRepo } from '../license-lot/license-lot.repo';
import { LicenseLotApi } from './license-lot.api';

describe('LicenseLotApi.listLotsPurchasedSince (T2.6)', () => {
  it('delegates to LicenseLotRepo.listPurchasedSince with since and tx', async () => {
    const listPurchasedSince = jest.fn().mockResolvedValue([]);
    const api = new LicenseLotApi(
      {} as LicenseLotLockService,
      {} as LicenseLotCreateService,
      { listPurchasedSince } as unknown as LicenseLotRepo,
    );

    expect(await api.listLotsPurchasedSince('2025-12-04')).toEqual([]);
    expect(listPurchasedSince).toHaveBeenCalledWith('2025-12-04', undefined);
  });
});
