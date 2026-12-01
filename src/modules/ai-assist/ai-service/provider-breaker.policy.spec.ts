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
});
