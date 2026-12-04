import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { endsOnOfLines, listPaidTermsInDb } from './subscription-paid-term.repo';

describe('subscription-paid-term.repo (F-4 endsOn)', () => {
  it('computes endsOn as max(closedOn) when subscription has >=1 line and all lines are closed', () => {
    expect(
      endsOnOfLines([
        { closedOn: '2026-11-15' },
        { closedOn: '2026-11-30' },
      ]),
    ).toBe('2026-11-30');
  });

  it('returns endsOn = null when any line is still open or subscription has no lines', () => {
    expect(endsOnOfLines([{ closedOn: '2026-11-30' }, { closedOn: null }])).toBeNull();
    expect(endsOnOfLines([])).toBeNull();
  });

  it('queries active unrenewed TERM subscriptions with lines.closedOn', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'sub-1',
        planId: 'plan-1',
        responsibleItAdminEmployeeId: 'it-1',
        billingCycle: 'MONTHLY',
        startDate: new Date('2026-01-27T00:00:00Z'),
        endDate: null,
        renewalDate: new Date('2026-12-27T00:00:00Z'),
        autoRenew: true,
        invoicedLater: false,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        lines: [{ closedOn: new Date('2026-11-30T00:00:00Z') }],
      },
    ]);
    const rows = await listPaidTermsInDb({ subscription: { findMany } } as unknown as DbTx);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          lines: { select: { closedOn: true } },
        }),
      }),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].endsOn).toBe('2026-11-30');
  });
});
