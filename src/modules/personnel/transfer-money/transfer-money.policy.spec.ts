import { grantSummaryOf, historyMoneyBackOf, previewMoneyBackOf } from './transfer-money.policy';

describe('transfer-money.policy (SPEC 1.7 §4.1.3–4.1.4, VD-1, VD-2, VD-4, VD-6, VD-7, MUT-3)', () => {
  it('VD-1 (MUT-3): sums cancelledRequests and unusedRightMonths by currency into total', () => {
    const result = previewMoneyBackOf(
      [{ currency: 'VND', amountMinor: '1000000' }],
      [{ currency: 'VND', amountMinor: '1013710' }],
    );

    expect(result).toEqual({
      cancelledRequests: [{ currency: 'VND', amountMinor: '1000000' }],
      unusedRightMonths: [{ currency: 'VND', amountMinor: '1013710' }],
      total: [{ currency: 'VND', amountMinor: '2013710' }],
    });
  });

  it('VD-4: returns three empty arrays when no money is returned', () => {
    expect(previewMoneyBackOf([], [])).toEqual({
      cancelledRequests: [],
      unusedRightMonths: [],
      total: [],
    });
  });

  it('VD-2: historyMoneyBackOf returns three lines for a full snapshot with requestsReleased', () => {
    const result = historyMoneyBackOf(
      {
        commitmentsReleased: [{ currency: 'VND', amountMinor: '1013710' }],
        requestsReleased: [{ currency: 'VND', amountMinor: '1000000' }],
      },
      true,
    );

    expect(result).toEqual({
      cancelledRequests: [{ currency: 'VND', amountMinor: '1000000' }],
      unusedRightMonths: [{ currency: 'VND', amountMinor: '1013710' }],
      total: [{ currency: 'VND', amountMinor: '2013710' }],
    });
  });

  it('VD-6: legacy snapshot without requestsReleased sets cancelledRequests and total to null', () => {
    const result = historyMoneyBackOf(
      {
        commitmentsReleased: [{ currency: 'VND', amountMinor: '1013710' }],
      },
      true,
    );

    expect(result).toEqual({
      cancelledRequests: null,
      unusedRightMonths: [{ currency: 'VND', amountMinor: '1013710' }],
      total: null,
    });
  });

  it('VD-7: returns null for IT Admin (minimal projection) and for pending transfers (null snapshot)', () => {
    expect(
      historyMoneyBackOf(
        {
          commitmentsReleased: [{ currency: 'VND', amountMinor: '1013710' }],
          requestsReleased: [{ currency: 'VND', amountMinor: '1000000' }],
        },
        false,
      ),
    ).toBeNull();
    expect(historyMoneyBackOf(null, true)).toBeNull();
  });

  it('VD-45 summary: counts notApproved, waitingGrant, granting, willCancel, itCheck across both lists', () => {
    const summary = grantSummaryOf(
      [{ grantStage: 'WAITING_GRANT' }, { grantStage: 'WAITING_GRANT' }, { grantStage: 'NOT_APPROVED' }],
      [{ grantStage: 'GRANTING' }, { grantStage: 'WAITING_GRANT' }],
    );

    expect(summary).toEqual({
      notApproved: 1,
      waitingGrant: 3,
      granting: 1,
      willCancel: 3,
      itCheck: 2,
    });
  });
});
