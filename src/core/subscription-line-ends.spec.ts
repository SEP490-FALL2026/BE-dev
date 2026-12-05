import { endsOnOfSubscriptionLines } from './subscription-line-ends';

describe('endsOnOfSubscriptionLines', () => {
  it('returns null when empty, only REMOVED lines, or any non-REMOVED line is still live; otherwise max closedOn', () => {
    expect(endsOnOfSubscriptionLines([])).toBeNull();
    expect(endsOnOfSubscriptionLines([{ closedOn: '2026-11-10', closedReason: 'REMOVED' }])).toBeNull();
    expect(
      endsOnOfSubscriptionLines([
        { closedOn: '2026-11-10', closedReason: 'ENDED' },
        { closedOn: null, closedReason: null },
      ]),
    ).toBeNull();
    expect(
      endsOnOfSubscriptionLines([
        { closedOn: '2026-11-15', closedReason: 'ENDED' },
        { closedOn: '2026-11-20', closedReason: 'RENEWED' },
        { closedOn: '2026-12-31', closedReason: 'REMOVED' },
      ]),
    ).toBe('2026-11-20');
  });
});
