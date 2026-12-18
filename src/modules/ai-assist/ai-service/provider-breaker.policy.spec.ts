import { BREAKER_PAUSE_MS, ProviderBreaker } from './provider-breaker.policy';

describe('AI provider breaker', () => {
  it('opens after five failures, permits one trial and closes after the trial succeeds', () => {
    const notify = jest.fn();
    const breaker = new ProviderBreaker(notify);
    for (let now = 0; now < 5; now += 1) {
      expect(breaker.allows(now)).toBe('CLOSED');
      breaker.recordFailure(now, 'CLOSED');
    }
    expect(breaker.allows(BREAKER_PAUSE_MS + 3)).toBe('DENIED');
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe('TRIAL');
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe('DENIED');
    breaker.recordSuccess('TRIAL');
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe('CLOSED');
    expect(notify.mock.calls).toEqual([['open'], ['closed']]);
  });

  it('does not count failures outside the window or before a successful call', () => {
    const breaker = new ProviderBreaker();
    for (let now = 0; now < 4; now += 1) breaker.recordFailure(now, 'CLOSED');
    const later = 600_010;
    breaker.recordFailure(later, 'CLOSED');
    expect(breaker.allows(later + 1)).toBe('CLOSED');
    breaker.recordSuccess('CLOSED');
    for (let now = later + 1; now < later + 5; now += 1) breaker.recordFailure(now, 'CLOSED');
    expect(breaker.allows(later + 5)).toBe('CLOSED');
  });

  it('makes five calls and one failed trial across ten minutes of continued failures', () => {
    const breaker = new ProviderBreaker();
    const calls: number[] = [];
    for (let tick = 0; tick < 100; tick += 1) {
      const now = tick * 6000;
      const permit = breaker.allows(now);
      if (permit === 'DENIED') continue;
      calls.push(now);
      breaker.recordFailure(now, permit);
    }
    expect(calls).toEqual([0, 6000, 12_000, 18_000, 24_000, 324_000]);
    expect(breaker.allows(623_999)).toBe('DENIED');
    expect(breaker.allows(624_000)).toBe('TRIAL');
    expect(breaker.allows(624_000)).toBe('DENIED');
  });

  it('VD-17c ignores late CLOSED failure and success while breaker is open or in trial', () => {
    const notify = jest.fn();
    const breaker = new ProviderBreaker(notify);
    for (let now = 0; now < 5; now += 1) {
      expect(breaker.allows(now)).toBe('CLOSED');
      breaker.recordFailure(now, 'CLOSED');
    }
    breaker.recordFailure(100_000, 'CLOSED');
    breaker.recordSuccess('CLOSED');
    expect(notify.mock.calls).toEqual([['open']]);
    expect(breaker.allows(BREAKER_PAUSE_MS + 3)).toBe('DENIED');
    expect(breaker.allows(BREAKER_PAUSE_MS + 4)).toBe('TRIAL');

    breaker.recordFailure(BREAKER_PAUSE_MS + 10, 'CLOSED');
    breaker.recordSuccess('CLOSED');
    expect(notify.mock.calls).toEqual([['open']]);
    expect(breaker.allows(BREAKER_PAUSE_MS + 10)).toBe('DENIED');

    breaker.recordSuccess('TRIAL');
    expect(notify.mock.calls).toEqual([['open'], ['closed']]);
    expect(breaker.allows(BREAKER_PAUSE_MS + 11)).toBe('CLOSED');
  });
});
