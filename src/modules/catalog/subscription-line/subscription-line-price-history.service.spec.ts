import {
  actor,
  updatedAt,
  res,
  makePeriod,
  makeLine,
  makeSut,
} from '../../../../test/support/subscription-line-unit-harness';

describe('SubscriptionLineService monthly price history', () => {
  it.each(['120000', '0'])(
    'records changed price %s from the business month with audit effectiveMonth',
    async (amount) => {
      const { service, recordPriceChange, auditRecord } = makeSut({
        seatLedger: { businessToday: res('2026-12-05') },
      });
      await service.updateLine(actor, 'line-1', {
        monthlyUnitPrice: { amount, currency: 'VND' },
        expectedUpdatedAt: updatedAt,
      });
      expect(recordPriceChange).toHaveBeenCalledWith(
        expect.anything(),
        makeLine(),
        '2026-12-01',
        BigInt(amount),
        '2026-11-01',
      );
      expect(auditRecord.mock.calls[0][1]).toHaveProperty('after.effectiveMonth', '2026-12-01');
    },
  );

  it('anchors creation in the business month across a UTC month boundary', async () => {
    const createdAt = new Date('2026-10-31T18:00:00Z');
    const current = makeLine({ ledgerOpenedOn: null, createdAt });
    const businessToday = jest
      .fn()
      .mockImplementation((now?: Date) => Promise.resolve(now === createdAt ? '2026-11-01' : '2026-12-05'));
    const { service, recordPriceChange } = makeSut({ lines: { lock: res(current) }, seatLedger: { businessToday } });
    await service.updateLine(actor, 'line-1', {
      monthlyUnitPrice: { amount: '120000', currency: 'VND' },
      expectedUpdatedAt: updatedAt,
    });
    expect(recordPriceChange).toHaveBeenCalledWith(expect.anything(), current, '2026-12-01', 120_000n, '2026-11-01');
    expect(businessToday).toHaveBeenCalledWith(createdAt, expect.anything());
  });

  it('does not create history when only minimum seats or an unchanged price is submitted', async () => {
    const { service, recordPriceChange } = makeSut();
    await service.updateLine(actor, 'line-1', { minimumSeats: 7, expectedUpdatedAt: updatedAt });
    await service.updateLine(actor, 'line-1', {
      monthlyUnitPrice: { amount: '375000', currency: 'VND' },
      expectedUpdatedAt: updatedAt,
    });
    expect(recordPriceChange).not.toHaveBeenCalled();
  });

  it('preserves the old-price month before a converted line ledger opened', async () => {
    const current = makeLine({ monthlyUnitPriceMinor: 100_000n, ledgerOpenedOn: '2026-12-01' });
    const { service, recordPriceChange } = makeSut({
      lines: { lock: res(current), lockPeriod: res(makePeriod({ startDate: '2026-11-01' })) },
      seatLedger: { businessToday: res('2026-12-05') },
    });
    await service.updateLine(actor, 'line-1', {
      monthlyUnitPrice: { amount: '120000', currency: 'VND' },
      expectedUpdatedAt: updatedAt,
    });
    expect(recordPriceChange).toHaveBeenCalledWith(expect.anything(), current, '2026-12-01', 120_000n, '2026-11-01');
  });

  it('does not leave an old-price baseline after the new price for a future period', async () => {
    const current = makeLine({ monthlyUnitPriceMinor: 100_000n, ledgerOpenedOn: '2027-01-01' });
    const { service, recordPriceChange } = makeSut({
      lines: { lock: res(current), lockPeriod: res(makePeriod({ startDate: '2027-01-01' })) },
      seatLedger: { businessToday: res('2026-12-05') },
    });
    await service.updateLine(actor, 'line-1', {
      monthlyUnitPrice: { amount: '120000', currency: 'VND' },
      expectedUpdatedAt: updatedAt,
    });
    expect(recordPriceChange).toHaveBeenCalledWith(expect.anything(), current, '2026-12-01', 120_000n, '2026-12-01');
  });

  it('keeps draft price updates without recording history before activation', async () => {
    const { service, recordPriceChange, update, auditRecord } = makeSut({
      lines: { lockPeriod: res(makePeriod({ status: 'DRAFT' })) },
    });
    await service.updateLine(actor, 'line-1', {
      monthlyUnitPrice: { amount: '120000', currency: 'VND' },
      expectedUpdatedAt: updatedAt,
    });
    expect(update).toHaveBeenCalledWith(expect.anything(), 'line-1', { monthlyUnitPriceMinor: 120_000n });
    expect(recordPriceChange).not.toHaveBeenCalled();
    expect(auditRecord.mock.calls[0][1]).not.toHaveProperty('after.effectiveMonth');
  });
});
