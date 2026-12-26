import { retryOnceOnDeadlock } from './retry-once-on-deadlock';
import { TransientDatabaseError } from './transaction-runner';

const deadlock = () => new TransientDatabaseError('40P01', new Error('deadlock detected'));

describe('retryOnceOnDeadlock', () => {
  it('returns the result of the second complete command', async () => {
    const command = jest.fn<Promise<string>, []>().mockRejectedValueOnce(deadlock()).mockResolvedValue('committed');
    await expect(retryOnceOnDeadlock(command)).resolves.toBe('committed');
    expect(command).toHaveBeenCalledTimes(2);
  });

  it('VD-G9b propagates the second deadlock without trying a third time', async () => {
    const second = deadlock();
    const command = jest
      .fn<Promise<string>, []>()
      .mockRejectedValueOnce(deadlock())
      .mockRejectedValueOnce(second)
      .mockResolvedValueOnce('unexpected third attempt');
    await expect(retryOnceOnDeadlock(command)).rejects.toBe(second);
    expect(command).toHaveBeenCalledTimes(2);
  });

  it('propagates a business refusal from the second attempt', async () => {
    const refusal = new Error('No work to reopen');
    const command = jest.fn<Promise<never>, []>().mockRejectedValueOnce(deadlock()).mockRejectedValue(refusal);
    await expect(retryOnceOnDeadlock(command)).rejects.toBe(refusal);
    expect(command).toHaveBeenCalledTimes(2);
  });

  it.each(['40001', '55P03', '57014', '08006', undefined])(
    'VD-G9c does not retry transient condition %s',
    async (state) => {
      const error = new TransientDatabaseError(state, new Error('retry is not safe here'));
      const command = jest.fn<Promise<never>, []>().mockRejectedValue(error);
      await expect(retryOnceOnDeadlock(command)).rejects.toBe(error);
      expect(command).toHaveBeenCalledTimes(1);
    },
  );

  it('does not retry a business rule refusal', async () => {
    const error = new Error('Task is closed');
    const command = jest.fn<Promise<never>, []>().mockRejectedValue(error);
    await expect(retryOnceOnDeadlock(command)).rejects.toBe(error);
    expect(command).toHaveBeenCalledTimes(1);
  });
});
