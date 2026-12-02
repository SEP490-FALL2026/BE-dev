import { businessDateAt } from '../../../../core/business-date';
import { invoiceDatesRefusal } from './purchase-invoice-dates.policy';

describe('purchase invoice issue date and service month bounds (Q1 = A)', () => {
  it('accepts issuedOn on today and servicePeriodMonth on both ±12-month boundaries', () => {
    expect(
      invoiceDatesRefusal({ issuedOn: '2026-11-30', servicePeriodMonth: '2026-11', today: '2026-11-30' }),
    ).toBeNull();
    expect(
      invoiceDatesRefusal({ issuedOn: '2026-11-30', servicePeriodMonth: '2025-11', today: '2026-11-30' }),
    ).toBeNull();
    expect(
      invoiceDatesRefusal({ issuedOn: '2026-11-30', servicePeriodMonth: '2027-11', today: '2026-11-30' }),
    ).toBeNull();
  });

  it('rejects servicePeriodMonth outside ±12 months around issuedOn, including 0023-10', () => {
    expect(invoiceDatesRefusal({ issuedOn: '2026-11-30', servicePeriodMonth: '0023-10', today: '2026-11-30' })).toEqual(
      {
        reason: 'SERVICE_MONTH_OUT_OF_RANGE',
        servicePeriodMonth: '0023-10',
        earliest: '2025-11',
        latest: '2027-11',
      },
    );
    expect(invoiceDatesRefusal({ issuedOn: '2026-11-30', servicePeriodMonth: '2025-10', today: '2026-11-30' })).toEqual(
      {
        reason: 'SERVICE_MONTH_OUT_OF_RANGE',
        servicePeriodMonth: '2025-10',
        earliest: '2025-11',
        latest: '2027-11',
      },
    );
    expect(invoiceDatesRefusal({ issuedOn: '2026-11-30', servicePeriodMonth: '2027-12', today: '2026-11-30' })).toEqual(
      {
        reason: 'SERVICE_MONTH_OUT_OF_RANGE',
        servicePeriodMonth: '2027-12',
        earliest: '2025-11',
        latest: '2027-11',
      },
    );
  });

  it('handles January and December cross-year windows cleanly', () => {
    expect(
      invoiceDatesRefusal({ issuedOn: '2026-01-15', servicePeriodMonth: '2025-01', today: '2026-02-01' }),
    ).toBeNull();
    expect(invoiceDatesRefusal({ issuedOn: '2026-01-15', servicePeriodMonth: '2024-12', today: '2026-02-01' })).toEqual(
      {
        reason: 'SERVICE_MONTH_OUT_OF_RANGE',
        servicePeriodMonth: '2024-12',
        earliest: '2025-01',
        latest: '2027-01',
      },
    );
    expect(
      invoiceDatesRefusal({ issuedOn: '2026-12-31', servicePeriodMonth: '2027-12', today: '2026-12-31' }),
    ).toBeNull();
    expect(invoiceDatesRefusal({ issuedOn: '2026-12-31', servicePeriodMonth: '2028-01', today: '2026-12-31' })).toEqual(
      {
        reason: 'SERVICE_MONTH_OUT_OF_RANGE',
        servicePeriodMonth: '2028-01',
        earliest: '2025-12',
        latest: '2027-12',
      },
    );
  });

  it('rejects issuedOn after today (Vietnam business date) before checking servicePeriodMonth', () => {
    const vnToday = businessDateAt(new Date('2026-11-30T17:30:00Z'), 'Asia/Ho_Chi_Minh');
    expect(vnToday).toBe('2026-12-01');

    expect(invoiceDatesRefusal({ issuedOn: '2026-12-01', servicePeriodMonth: '2026-12', today: vnToday })).toBeNull();
    expect(invoiceDatesRefusal({ issuedOn: '2026-12-02', servicePeriodMonth: '0023-10', today: vnToday })).toEqual({
      reason: 'ISSUED_IN_FUTURE',
      issuedOn: '2026-12-02',
      today: '2026-12-01',
    });
  });
});
