import { SUBSCRIPTION, tx, seat, build } from '../../../../test/support/seat-month-subscription-harness';

describe('SeatMonthSubscriptionService renewal slices', () => {
  it.each([
    {
      name: 'shares March with the old right',
      month: '2027-03-01',
      heldFrom: '2027-03-15',
      ownMonth: '2027-04-01',
      oldApplied: 0n,
      expected: [270_968n, 329_032n],
    },
    {
      name: 'uses the new slice in April',
      month: '2027-04-01',
      heldFrom: '2027-03-15',
      ownMonth: '2027-04-01',
      oldApplied: 0n,
      expected: [600_000n],
    },
    {
      name: 'uses its own March slice when both requests have one',
      month: '2027-03-01',
      heldFrom: '2027-03-15',
      ownMonth: '2027-03-01',
      oldApplied: 0n,
      expected: [270_968n, 329_032n],
    },
    {
      name: 'uses December even without a renewal commitment for that year',
      month: '2026-12-01',
      heldFrom: '2026-12-30',
      ownMonth: null,
      oldApplied: 0n,
      expected: [561_290n, 38_710n],
    },
    {
      name: 'caps application to an exhausted old slice',
      month: '2027-03-01',
      heldFrom: '2027-03-15',
      ownMonth: '2027-04-01',
      oldApplied: 600_000n,
      expected: [0n, 0n],
    },
  ])('$name', async ({ month, heldFrom, ownMonth, oldApplied, expected }) => {
    const year = Number(month.slice(0, 4));
    const slice = (commitmentId: string, month: string, appliedMinor: bigint) => ({
      commitmentId,
      month,
      seatCount: 1,
      shareMinor: 600_000n,
      appliedMinor,
      releasedMinor: 0n,
      settledAt: null,
    });
    const { service, licensing, commitments, repo } = build({
      monthlyPriceMinor: 600_000n,
      requestCommitments: { 'r-1': [{ id: 'old', year }], 'r-2': ownMonth ? [{ id: 'new', year }] : [] },
      slicesByCommitment: { old: [slice('old', month, oldApplied)], new: ownMonth ? [slice('new', ownMonth, 0n)] : [] },
    });
    const renewed = {
      ...seat,
      assignmentId: 'a-2',
      requestId: 'r-2',
      previousRequestId: 'r-1',
      heldFrom,
    };
    const old = { ...seat, heldUntil: heldFrom };
    licensing.getSeatsOfMonth.mockResolvedValue(heldFrom < month ? [renewed] : [old, renewed]);

    await service.charge(tx, SUBSCRIPTION, month, new Date());

    expect(commitments.lockOfRequest.mock.calls.map(([, requestId]) => requestId)).toEqual(['r-1', 'r-2']);
    const latest = expected.length === 1 ? expected[0] : expected[1];
    const rows = [
      ...(expected.length === 1 ? [] : [{ assignmentId: 'a-1', appliedMinor: expected[0] }]),
      {
        assignmentId: 'a-2',
        appliedMinor: latest,
        commitmentId: latest === 0n ? null : ownMonth === month ? 'new' : 'old',
      },
    ];
    expect(repo.insertMany.mock.calls[0][1]).toMatchObject(rows);
  });
});
