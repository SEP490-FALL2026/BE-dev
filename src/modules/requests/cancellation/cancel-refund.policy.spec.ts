import { cancelRefundOf } from './cancel-refund.policy';

describe('cancelRefundOf (SPEC 1.7 §4.1.2, VD-1b, VD-7e, MUT-4, MUT-22)', () => {
  it('returns held amounts of a whole request from heldByRequest', () => {
    const result = cancelRefundOf(
      { requestId: 'req-1', line: false, state: 'AWAITING_EXECUTION' },
      {
        heldByRequest: new Map([['req-1', [{ currency: 'VND', heldMinor: 500_000n }]]]),
        lineAmountsByRequest: new Map(),
      },
    );

    expect(result).toEqual([{ requestId: 'req-1', currency: 'VND', heldMinor: 500_000n }]);
  });

  it('VD-1b (MUT-4): returns held, unreleased shares for an APPROVED group line and ignores unheld next-year rows', () => {
    const result = cancelRefundOf(
      { requestId: 'req-group', line: true, state: 'APPROVED' },
      {
        heldByRequest: new Map(),
        lineAmountsByRequest: new Map([
          [
            'req-group',
            [
              { budgetYear: 2026, amountMinor: 300_000n, currency: 'VND', held: true, releasedAt: null },
              { budgetYear: 2027, amountMinor: 600_000n, currency: 'VND', held: false, releasedAt: null },
            ],
          ],
        ]),
      },
    );

    expect(result).toEqual([{ requestId: 'req-group', currency: 'VND', heldMinor: 300_000n }]);
  });

  it('VD-7e (MUT-22): returns empty for a group line in AWAITING_NEED because holdsMoney is false', () => {
    const result = cancelRefundOf(
      { requestId: 'req-group', line: true, state: 'AWAITING_NEED' },
      {
        heldByRequest: new Map(),
        lineAmountsByRequest: new Map([
          ['req-group', [{ budgetYear: 2026, amountMinor: 300_000n, currency: 'VND', held: true, releasedAt: null }]],
        ]),
      },
    );

    expect(result).toEqual([]);
  });
});
