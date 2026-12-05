import { lastWindowOf } from './usage-employee-view.service';

describe('lastWindowOf', () => {
  const older = { from: '2026-06-01', to: '2026-06-30' };
  const latest = { from: '2026-06-20', to: '2026-07-01' };
  const narrower = { from: '2026-06-22', to: '2026-07-01' };

  it('takes the latest ending window', () => {
    expect(lastWindowOf([latest, older], '2026-06-30')).toEqual(latest);
  });

  it('takes the later starting window when the end dates match', () => {
    expect(lastWindowOf([latest, narrower], null)).toEqual(narrower);
  });

  it('returns null when a dated activity is at least as recent or there are no windows', () => {
    expect(lastWindowOf([latest], latest.to)).toBeNull();
    expect(lastWindowOf([], null)).toBeNull();
  });
});
