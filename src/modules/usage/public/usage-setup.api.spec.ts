import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { UsageSetupRepo } from '../usage-setup/usage-setup.repo';
import { UsageSetupApi } from './usage-setup.api';

describe('UsageSetupApi.hasUsage', () => {
  it.each([false, true])('returns the usage presence %s', async (exists) => {
    const repo = { hasUsage: jest.fn().mockResolvedValue(exists) };
    const api = new UsageSetupApi(repo as unknown as UsageSetupRepo);

    await expect(api.hasUsage()).resolves.toBe(exists);
    expect(repo.hasUsage).toHaveBeenCalledWith(undefined);
  });

  it('passes the caller transaction through', async () => {
    const tx = {} as DbTx;
    const repo = { hasUsage: jest.fn().mockResolvedValue(true) };
    const api = new UsageSetupApi(repo as unknown as UsageSetupRepo);

    await expect(api.hasUsage(tx)).resolves.toBe(true);
    expect(repo.hasUsage).toHaveBeenCalledWith(tx);
  });
});
