import { TransientDatabaseError } from '../../../../infrastructure/database/transaction-runner';
import { ProvisioningGrantService } from './provisioning-grant.service';

describe('grant deadlock retry', () => {
  it('VD-G9d rebuilds the plan and uses the new IT Admin before the second transaction', async () => {
    const first = { inCharge: { itAdminEmployeeId: 'original' } };
    const second = { inCharge: { itAdminEmployeeId: 'successor' } };
    const record = { id: 'task' };
    const actor = {} as never;
    const input = { requestId: 'request' };
    const tx = {} as never;
    const plan = jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const write = jest
      .fn()
      .mockRejectedValueOnce(new TransientDatabaseError('40P01', new Error('deadlock detected')))
      .mockResolvedValueOnce(record);
    const run = jest.fn((work: (transaction: never) => Promise<unknown>) => work(tx));
    const views = jest.fn().mockResolvedValue([record]);
    const service = new ProvisioningGrantService(
      { run } as never,
      { plan } as never,
      { write } as never,
      { views } as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.grant(actor, input)).resolves.toEqual({ task: record, warnings: [] });
    expect(plan.mock.calls).toEqual([
      [actor, input],
      [actor, input],
    ]);
    expect(run).toHaveBeenCalledTimes(2);
    expect(write.mock.calls).toEqual([
      [tx, actor, input, first],
      [tx, actor, input, second],
    ]);
    expect(views.mock.calls).toEqual([[[record]]]);
  });
});
