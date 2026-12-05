import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { LocalDemoSubscriptionApi } from './local-demo-subscription.api';

describe('LocalDemoSubscriptionApi', () => {
  const tx = {} as DbTx;

  function make(createdAt: Date | null, updated = true) {
    const findCreatedAt = jest.fn().mockResolvedValue(createdAt);
    const backdate = jest.fn().mockResolvedValue(updated);
    const api = new LocalDemoSubscriptionApi({ findCreatedAt, backdate });
    return { api, findCreatedAt, backdate };
  }

  it('throws RangeError when days <= 0 or non-integer, without touching the database', async () => {
    const { api, findCreatedAt, backdate } = make(new Date('2026-12-07T08:00:00.000Z'));

    await expect(api.backdateCreatedAt(tx, { subscriptionId: 'sub-1', today: '2026-12-07', days: 0 })).rejects.toThrow(
      RangeError,
    );
    await expect(api.backdateCreatedAt(tx, { subscriptionId: 'sub-1', today: '2026-12-07', days: -5 })).rejects.toThrow(
      RangeError,
    );
    expect(findCreatedAt).not.toHaveBeenCalled();
    expect(backdate).not.toHaveBeenCalled();
  });

  it('refuses NOT_FOUND when the subscription does not exist', async () => {
    const { api, backdate } = make(null);

    await expect(
      api.backdateCreatedAt(tx, { subscriptionId: 'sub-1', today: '2026-12-07', days: 80 }),
    ).resolves.toEqual({ refused: 'NOT_FOUND' });
    expect(backdate).not.toHaveBeenCalled();
  });

  it('refuses NOT_CREATED_TODAY and writes nothing when createdAt is not on today', async () => {
    const { api, backdate } = make(new Date('2026-12-06T08:00:00.000Z'));

    await expect(
      api.backdateCreatedAt(tx, { subscriptionId: 'sub-1', today: '2026-12-07', days: 80 }),
    ).resolves.toEqual({ refused: 'NOT_CREATED_TODAY' });
    expect(backdate).not.toHaveBeenCalled();
  });

  it('moves createdAt back by days when created on today and returns previous and current', async () => {
    const previous = new Date('2026-12-07T08:00:00.000Z');
    const expected = new Date(previous.getTime() - 80 * 86_400_000);
    const { api, backdate } = make(previous, true);

    await expect(
      api.backdateCreatedAt(tx, { subscriptionId: 'sub-1', today: '2026-12-07', days: 80 }),
    ).resolves.toEqual({ previous, current: expected });
    expect(backdate).toHaveBeenCalledWith(tx, 'sub-1', previous, expected);
  });

  it('evaluates createdAt in the given organization timeZone', async () => {
    // 2026-12-06T18:00:00Z is 2026-12-07T01:00:00+07:00 in Asia/Ho_Chi_Minh.
    const previous = new Date('2026-12-06T18:00:00.000Z');
    const expected = new Date(previous.getTime() - 80 * 86_400_000);
    const { api } = make(previous, true);

    await expect(
      api.backdateCreatedAt(tx, {
        subscriptionId: 'sub-1',
        today: '2026-12-07',
        days: 80,
        timeZone: 'Asia/Ho_Chi_Minh',
      }),
    ).resolves.toEqual({ previous, current: expected });
  });
});
