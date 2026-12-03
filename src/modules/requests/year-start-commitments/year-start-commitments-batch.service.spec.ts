import { tx, PASS, vnd, candidate, heldSeat, setup, keptBy } from '../../../../test/support/year-start-batch-harness';

describe('YearStartCommitmentsBatchService (BR-MF1-09e, FR-5.8(6): one batch of the pass of 01/01)', () => {
  describe('a right a renewal extended is the renewal’s', () => {
    it('BR-MF1-09e: the renewal holds the year of the record that follows the renewed one; the request that first granted it holds nothing', async () => {
      const grant = candidate({ id: 'r-grant' });
      const renewal = candidate({ id: 'r-renewal', type: 'RENEWAL' });
      const { service, grants, held, skipped } = setup({
        candidates: [grant, renewal],
        renewals: [{ requestId: 'r-renewal', assignmentId: 'a-2' }],
        // The grant's record a-1 was followed by a-2, which the renewal began; a-2 runs to 30/06.
        seats: [
          heldSeat({
            requestId: 'r-grant',
            rootAssignmentId: 'a-1',
            laterAssignmentIds: ['a-2'],
            assignmentId: 'a-2',
            expectedEndDate: '2027-06-30',
          }),
          heldSeat({
            requestId: 'r-renewal',
            rootAssignmentId: 'a-2',
            assignmentId: 'a-2',
            expectedEndDate: '2027-06-30',
          }),
        ],
        renewalsThatBegan: new Map([['a-2', { requestId: 'r-renewal', previousExpectedEndDate: '2026-12-31' }]]),
      });

      expect(await service.commitBatch(tx as never, PASS, null)).toEqual({
        lastId: 'r-renewal',
        created: 1,
        skipped: 0,
      });

      expect(grants.listHeldSeatsOfRequests).toHaveBeenCalledWith(
        { grantRequestIds: ['r-grant'], namedRoots: [{ requestId: 'r-renewal', assignmentId: 'a-2' }] },
        '2027-01-01',
        tx,
      );
      expect(held()).toEqual([
        expect.objectContaining({
          requestId: 'r-renewal',
          amountMinor: 6_000_000n,
          currency: 'VND',
          costCenterId: 'cc-dep-request',
        }),
      ]);
      // Nothing of the grant is left out with an event: it has nothing to commit.
      expect(skipped()).toEqual([]);
    });

    it.each([false, true])('keeps the old portions when renewals have begun (third renewal: %s)', async (hasThird) => {
      const payment = {
        type: 'RENEWAL' as const,
        termMonths: 3,
        amountMonths: 0,
        nextYearAmountMinor: 1_800_000n,
        monthlyPriceMinor: 600_000n,
      };
      const grant = candidate({ id: 'r1', termMonths: 3, nextYearAmountMinor: 600_000n });
      const r2 = candidate({
        ...payment,
        id: 'r2',
        expectedEndDate: '2027-04-15',
        renewalPreviousEnd: '2027-01-15',
      });
      const r3 = candidate({
        ...payment,
        id: 'r3',
        expectedEndDate: '2027-07-15',
        renewalPreviousEnd: '2027-04-15',
      });
      const tail = hasThird
        ? { assignmentId: 'a3', expectedEndDate: r3.expectedEndDate }
        : {
            assignmentId: 'a2',
            expectedEndDate: r2.expectedEndDate,
          };
      const { service } = setup({
        candidates: [grant, r2, ...(hasThird ? [r3] : [])],
        price: vnd(600_000n),
        seats: [
          heldSeat({ requestId: 'r1', laterAssignmentIds: hasThird ? ['a2', 'a3'] : ['a2'], ...tail }),
          heldSeat({ requestId: 'r2', laterAssignmentIds: hasThird ? ['a3'] : [], ...tail }),
          ...(hasThird ? [heldSeat({ requestId: 'r3', ...tail })] : []),
        ],
        renewalsThatBegan: new Map([
          ['a2', { requestId: 'r2', previousExpectedEndDate: '2027-01-15' }],
          ['a3', { requestId: 'r3', previousExpectedEndDate: '2027-04-15' }],
        ]),
      });

      const batch = await service.judgeBatch(tx as never, PASS, [grant, r2, ...(hasThird ? [r3] : [])]);

      expect(
        batch?.items.map(({ requestId, amountMinor, months }) => [
          requestId,
          amountMinor,
          months?.map((month) => month.month),
        ]),
      ).toEqual([
        ['r1', 600_000n, ['2027-01-01']],
        ['r2', 1_800_000n, ['2027-02-01', '2027-03-01', '2027-04-01']],
        ...(hasThird ? [['r3', 1_800_000n, ['2027-05-01', '2027-06-01', '2027-07-01']]] : []),
      ]);
    });

    it('QĐ-109b: a renewal whose new term begins on 01/01 holds the months of the new term in the new year', async () => {
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-renewal', type: 'RENEWAL' })],
        renewals: [{ requestId: 'r-renewal', assignmentId: 'a-2' }],
        seats: [
          heldSeat({
            requestId: 'r-renewal',
            rootAssignmentId: 'a-2',
            assignmentId: 'a-2',
            expectedEndDate: '2027-12-31',
          }),
        ],
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([expect.objectContaining({ requestId: 'r-renewal', amountMinor: 12_000_000n })]);
    });

    it('BR-MF1-09e: an approved renewal that no record follows yet holds nothing on 01/01', async () => {
      const { service, held, skipped } = setup({
        candidates: [candidate({ id: 'r-renewal', type: 'RENEWAL', state: 'AWAITING_EXECUTION' })],
      });

      await service.commitBatch(tx as never, PASS, null);

      expect([held(), skipped()]).toEqual([[], []]);
    });
  });

  describe('QĐ-111ak: what the approval kept is what 01/01 holds', () => {
    const at = vnd;

    it('T-RQ2 (K1): a request approved in 2026 that kept 4.200.000 of 2027 holds 4.200.000 although the price rose to 650.000', async () => {
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-k1', termMonths: 9, nextYearAmountMinor: 4_200_000n })],
        seats: [heldSeat({ requestId: 'r-k1', expectedEndDate: '2027-08-14' })],
        price: at(650_000n),
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([
        expect.objectContaining({ requestId: 'r-k1', amountMinor: 4_200_000n, seatMonthlyMinor: 650_000n }),
      ]);
    });

    it('T-RQ2 (K2 with no end): holds kept 4.500.000 at 375.000/month when 01/01 price is 400.000', async () => {
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-k2', nextYearAmountMinor: 4_500_000n })],
        seats: [heldSeat({ requestId: 'r-k2' })],
        price: at(400_000n),
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([expect.objectContaining({ amountMinor: 4_500_000n, seatMonthlyMinor: 375_000n })]);
    });

    it('T-XY1: a group of three that kept 4.200.000 each holds 12.600.000; the one who left on 20/12 is not counted: 8.400.000', async () => {
      const kept = keptBy('r-group', { 'e-1': 4_200_000n, 'e-2': 4_200_000n, 'e-3': 4_200_000n });
      const group = candidate({ id: 'r-group', type: 'GROUP_GRANT', termMonths: 9 });
      const seats = (leaver?: string) =>
        ['e-1', 'e-2', 'e-3'].map((employeeId) =>
          heldSeat({
            requestId: 'r-group',
            rootAssignmentId: `a-${employeeId}`,
            assignmentId: `a-${employeeId}`,
            employeeId,
            expectedEndDate: employeeId === leaver ? '2026-12-20' : '2027-08-14',
          }),
        );
      const whole = setup({ candidates: [group], seats: seats(), price: at(650_000n), kept });
      await whole.service.commitBatch(tx as never, PASS, null);
      expect(whole.held()).toEqual([expect.objectContaining({ requestId: 'r-group', amountMinor: 12_600_000n })]);
      expect(whole.repo.keptNextYearOfLines).toHaveBeenCalledWith(tx, ['r-group'], 2027);

      // The seat of the person who left ends before 01/01, so it holds nothing.
      const left = setup({ candidates: [group], seats: seats('e-3'), price: at(650_000n), kept });
      await left.service.commitBatch(tx as never, PASS, null);
      expect(left.held()).toEqual([expect.objectContaining({ requestId: 'r-group', amountMinor: 8_400_000n })]);
    });

    it('a person of a group whose line kept nothing is counted by the months to the end of their seat', async () => {
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-group', type: 'GROUP_GRANT', termMonths: 9 })],
        seats: [
          heldSeat({ requestId: 'r-group', employeeId: 'e-1', expectedEndDate: '2027-08-14' }),
          heldSeat({ requestId: 'r-group', employeeId: 'e-2', expectedEndDate: '2027-03-31' }),
        ],
        kept: keptBy('r-group', { 'e-1': 4_200_000n }),
        price: at(650_000n),
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([expect.objectContaining({ amountMinor: 4_200_000n + 3n * 650_000n })]);
    });

    it('what a request kept for another year than the one that begins is not read: the seat is counted by its months', async () => {
      // Approved in 2025, the part of the year after that it kept is for 2026; the pass of 2027 counts the months.
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-old', termMonths: 9, budgetYear: 2025, nextYearAmountMinor: 4_200_000n })],
        seats: [heldSeat({ requestId: 'r-old', expectedEndDate: '2027-01-31' })],
        price: at(650_000n),
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([expect.objectContaining({ amountMinor: 650_000n })]);
    });

    it('a seat approved and not yet granted holds what was kept; with nothing kept, the months of use from 01/01 (9 months)', async () => {
      const kept = setup({
        candidates: [
          candidate({ id: 'r-wait', state: 'AWAITING_EXECUTION', termMonths: 9, nextYearAmountMinor: 4_200_000n }),
        ],
        unclaimed: new Map([['r-wait', [{ expectedEndDate: null, employeeId: null }]]]),
        price: at(650_000n),
      });
      await kept.service.commitBatch(tx as never, PASS, null);
      expect(kept.held()).toEqual([expect.objectContaining({ amountMinor: 4_200_000n })]);

      const none = setup({
        candidates: [candidate({ id: 'r-wait', state: 'AWAITING_EXECUTION', termMonths: 9 })],
        unclaimed: new Map([['r-wait', [{ expectedEndDate: null, employeeId: null }]]]),
        price: at(650_000n),
      });
      await none.service.commitBatch(tx as never, PASS, null);
      expect(none.held()).toEqual([expect.objectContaining({ amountMinor: 9n * 650_000n })]);
    });

    it('a group line approved and not yet granted holds what its person kept', async () => {
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-group', type: 'GROUP_GRANT', state: 'AWAITING_EXECUTION', termMonths: 9 })],
        unclaimed: new Map([
          [
            'r-group',
            [
              { expectedEndDate: null, employeeId: 'e-1' },
              { expectedEndDate: null, employeeId: 'e-2' },
            ],
          ],
        ]),
        kept: keptBy('r-group', { 'e-1': 4_200_000n, 'e-2': 3_900_000n }),
        price: at(650_000n),
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([expect.objectContaining({ amountMinor: 8_100_000n })]);
    });
  });

  describe('the department that bears the cost now', () => {
    it('BR-MF1-09e: a service account handed over to another department is charged to the Cost Center of that department', async () => {
      const { service, organization, held } = setup({
        candidates: [candidate({ id: 'r-service', type: 'SERVICE_ACCOUNT', departmentId: 'dep-ops' })],
        seats: [
          heldSeat({
            requestId: 'r-service',
            laterAssignmentIds: ['a-handover'],
            assignmentId: 'a-handover',
            owningDepartmentId: 'dep-fin',
          }),
        ],
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(organization.getUnitCostCenterIds).toHaveBeenCalledWith(['dep-fin'], tx);
      expect(held()).toEqual([expect.objectContaining({ requestId: 'r-service', costCenterId: 'cc-dep-fin' })]);
    });
  });

  describe('the price of 01/01, in dong as it stands', () => {
    it('BR-MF1-09e: the price is the one of 01/01, whatever day the pass runs', async () => {
      const { service, catalog } = setup({
        candidates: [candidate({ id: 'r-1', state: 'AWAITING_EXECUTION' })],
        seats: [heldSeat({ requestId: 'r-1' })],
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(catalog.getPlanPrice).toHaveBeenCalledWith('plan-1', tx, '2027-01-01');
    });

    it('QĐ-111an: the amount of the year and the price of a month are held as the price gives them, nothing is converted', async () => {
      const { service, held } = setup({
        candidates: [candidate({ id: 'r-1' })],
        seats: [heldSeat({ requestId: 'r-1' })],
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(held()).toEqual([
        expect.objectContaining({
          requestId: 'r-1',
          costCenterId: 'cc-dep-request',
          currency: 'VND',
          amountMinor: 12_000_000n,
          seatMonthlyMinor: 1_000_000n,
        }),
      ]);
    });

    it('QĐ-111an: a price left in another currency is left out as a plan with no price, and nothing in another currency is ever held', async () => {
      const { service, held, skipped } = setup({
        candidates: [candidate({ id: 'r-usd' })],
        seats: [heldSeat({ requestId: 'r-usd' })],
        price: { kind: 'RECURRING', unitPrice: { amountMinor: 2000n, currency: 'USD' }, billingCycle: 'MONTHLY' },
      });

      expect(await service.commitBatch(tx as never, PASS, null)).toMatchObject({ created: 0, skipped: 1 });
      expect(held()).toEqual([]);
      expect(skipped()).toEqual([{ requestId: 'r-usd', year: 2027, reason: 'NO_PRICE' }]);
    });

    it('FR-5.8(6): an amount larger than a money value may hold is left out with the reason AMOUNT_TOO_LARGE', async () => {
      const { service, skipped } = setup({
        candidates: [candidate({ id: 'r-1' })],
        seats: [heldSeat({ requestId: 'r-1' })],
        price: vnd(10n ** 15n),
      });

      await service.commitBatch(tx as never, PASS, null);

      expect(skipped()).toEqual([{ requestId: 'r-1', year: 2027, reason: 'AMOUNT_TOO_LARGE' }]);
    });

    it('QĐ-111an: a commitment the budgets refuse is no case of the pass but a budget that is not in dong: the batch stops and writes nothing of its own', async () => {
      const { service, budgets, skipped } = setup({
        candidates: [candidate({ id: 'r-1' })],
        seats: [heldSeat({ requestId: 'r-1' })],
      });
      (budgets.holdYearStart as jest.Mock).mockResolvedValue({
        created: [],
        alreadyHeld: [],
        refused: [{ requestId: 'r-1', reason: 'CURRENCY_MISMATCH' }],
      });

      await expect(service.commitBatch(tx as never, PASS, null)).rejects.toThrow('is not in dong');
      expect(skipped()).toEqual([]);
    });
  });
});
