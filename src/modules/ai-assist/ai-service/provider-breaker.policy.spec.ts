import { BREAKER_PAUSE_MS, ProviderBreaker } from './provider-breaker.policy';

describe('AI provider breaker', () => {
  it('opens after five failures, permits one trial and closes after the trial succeeds', () => {
    const notify = jest.fn();
    const breaker = new ProviderBreaker(notify);
    for (let now = 0; now < 5; now += 1) {
      expect(breaker.allows(now)).toBe(true);
      breaker.recordFailure(now);
    }
    expect(breaker.allows(BREAKER_PAUSE_MS + 3)).toBe(false);
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe(true);
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe(false);
    breaker.recordSuccess();
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe(true);
    expect(notify.mock.calls).toEqual([['open'], ['closed']]);
  });

  it('does not count failures outside the window or before a successful call', () => {
    const breaker = new ProviderBreaker();
    for (let now = 0; now < 4; now += 1) breaker.recordFailure(now);
    const later = 600_010;
    breaker.recordFailure(later);
    expect(breaker.allows(later + 1)).toBe(true);
    breaker.recordSuccess();
    for (let now = later + 1; now < later + 5; now += 1) breaker.recordFailure(now);
    expect(breaker.allows(later + 5)).toBe(true);
  });

  it('makes five calls and one failed trial across ten minutes of continued failures', () => {
    const breaker = new ProviderBreaker();
    const calls: number[] = [];
    for (let tick = 0; tick < 100; tick += 1) {
      const now = tick * 6000;
      if (!breaker.allows(now)) continue;
      calls.push(now);
      breaker.recordFailure(now);
    }
    expect(calls).toEqual([0, 6000, 12_000, 18_000, 24_000, 324_000]);
    expect(breaker.allows(623_999)).toBe(false);
    expect(breaker.allows(624_000)).toBe(true);
    expect(breaker.allows(624_000)).toBe(false);
  });
});
