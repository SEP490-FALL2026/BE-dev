import { CarriedOverContributions } from '../../budgets/public/budgets.extension-points';
import { CarriedOverListener } from './carried-over.listener';

describe('CarriedOverListener (QĐ-111ac, SPEC §4.2.1: single-source carried-over rows)', () => {
  it('registers on module init and derives carriedOverOf from APPROVED rows of CarriedOverRowsService', async () => {
    const contributions = new CarriedOverContributions();
    const carried = { judgeApproved: jest.fn().mockResolvedValue([]) };
    const sampleRows = [
      {
        requestId: 'r-approved',
        costCenterId: 'cc-1',
        group: 'APPROVED' as const,
        amountMinor: 123_000_000n,
        applicationName: 'Figma',
        planName: 'Pro',
        departmentId: 'dept-1',
        state: 'AWAITING_EXECUTION',
      },
      {
        requestId: 'r-pending',
        costCenterId: 'cc-1',
        group: 'PENDING_SPEND' as const,
        amountMinor: 2_000_000n,
        applicationName: 'Slack',
        planName: 'Pro',
        departmentId: 'dept-1',
        state: 'AWAITING_SPEND_DECISION',
      },
    ];
    const rows = { rowsOf: jest.fn().mockResolvedValue(sampleRows) };
    const listener = new CarriedOverListener(contributions, carried as never, rows as never);
    expect(await contributions.totals(['cc-1'], 2027)).toEqual(new Map());

    listener.onModuleInit();

    expect(await contributions.totals(['cc-1'], 2027)).toEqual(new Map([['cc-1', 123_000_000n]]));
    expect(await contributions.rowsOf(2027)).toEqual(sampleRows);
    expect(rows.rowsOf).toHaveBeenCalledWith(2027, expect.any(Function), undefined);
  });

  it('QĐ-111ac: declares the extension point it binds', () => {
    expect(CarriedOverListener.binds).toEqual([CarriedOverContributions]);
  });
});
