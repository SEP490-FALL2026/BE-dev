import { tx, PASS, vnd, candidate, heldSeat, setup } from '../../../../test/support/year-start-batch-harness';

describe('YearStartCommitmentsBatchService term boundaries', () => {
  describe('K1 rolling months at year start', () => {
    it.each([
      ['2026-11-16', '2027-02-15', 600_000n],
      ['2026-10-16', '2027-01-15', 0n],
      ['2026-12-20', null, 7_200_000n],
    ] as const)('counts starts anchored on %s through %s', async (rootValidFrom, expectedEndDate, expected) => {
      const request = candidate({ id: 'r1', termMonths: expectedEndDate === null ? null : 3 });
      const { catalog, service } = setup({
        candidates: [request],
        seats: [{ ...heldSeat({ requestId: request.id, expectedEndDate }), rootValidFrom }],
        price: vnd(600_000n),
      });
      catalog.getPlanRevocationInfo.mockResolvedValue([{ planId: 'plan-1', provisioningType: 'K1' }]);

      const batch = await service.judgeBatch(tx as never, PASS, [request]);

      expect(batch?.items.map(({ amountMinor }) => amountMinor)).toEqual(expected > 0n ? [expected] : []);
    });

    it('keeps the saved R1 amount through its original term when December EXTEND already applied R2', async () => {
      const r1 = candidate({ id: 'r1', termMonths: 3, nextYearAmountMinor: 600_000n });
      const r2 = candidate({ id: 'r2', type: 'RENEWAL', termMonths: 2, renewalPreviousEnd: '2027-02-15' });
      const tail = { assignmentId: 'a2', expectedEndDate: '2027-04-15' };
      const { catalog, service } = setup({
        candidates: [r1, r2],
        seats: [
          { ...heldSeat({ ...tail, requestId: r1.id, laterAssignmentIds: ['a2'] }), rootValidFrom: '2026-11-16' },
          { ...heldSeat({ ...tail, requestId: r2.id }), rootValidFrom: '2027-02-15' },
        ],
        renewalsThatBegan: new Map([['a2', { requestId: r2.id, previousExpectedEndDate: '2027-02-15' }]]),
        price: vnd(600_000n),
      });
      catalog.getPlanRevocationInfo.mockResolvedValue([{ planId: 'plan-1', provisioningType: 'K1' }]);

      const batch = await service.judgeBatch(tx as never, PASS, [r1, r2]);

      expect(batch?.items.map(({ requestId, amountMinor }) => [requestId, amountMinor])).toEqual([
        [r1.id, 600_000n],
        [r2.id, 1_200_000n],
      ]);
    });

    it('keeps the priced renewal anchor when EXTEND completed after the renewal began', async () => {
      const request = candidate({ id: 'r2', type: 'RENEWAL', termMonths: 2, renewalPreviousEnd: '2026-12-15' });
      const { catalog, service } = setup({
        candidates: [request],
        seats: [heldSeat({ requestId: request.id, expectedEndDate: '2027-01-17', rootValidFrom: '2026-12-20' })],
        price: vnd(600_000n),
      });
      catalog.getPlanRevocationInfo.mockResolvedValue([{ planId: 'plan-1', provisioningType: 'K1' }]);

      const batch = await service.judgeBatch(tx as never, PASS, [request]);

      expect(batch?.items.map(({ amountMinor }) => amountMinor)).toEqual([600_000n]);
    });
  });

  it('holds through April when the original term ends on April 1 and EXTEND has already applied', async () => {
    const grant = candidate({ id: 'r1', termMonths: 6 });
    const { service } = setup({
      candidates: [grant],
      seats: [
        heldSeat({
          requestId: grant.id,
          assignmentId: 'a2',
          laterAssignmentIds: ['a2'],
          expectedEndDate: '2027-07-01',
        }),
      ],
      renewalsThatBegan: new Map([['a2', { requestId: 'r2', previousExpectedEndDate: '2027-04-01' }]]),
      price: vnd(600_000n),
    });

    const batch = await service.judgeBatch(tx as never, PASS, [grant]);

    expect(batch?.items[0]?.amountMinor).toBe(2_400_000n);
    expect(batch?.items[0]?.months?.map(({ month }) => month)).toEqual([
      '2027-01-01',
      '2027-02-01',
      '2027-03-01',
      '2027-04-01',
    ]);
  });
});
