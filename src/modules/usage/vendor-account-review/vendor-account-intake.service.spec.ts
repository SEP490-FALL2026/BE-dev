import { businessDateAt } from '../../../core/business-date';
import type { InvoiceDiscrepancyReferral } from '../../requests/public/requests.extension-points';
import { VendorAccountIntakeService } from './vendor-account-intake.service';

const VIETNAM = 'Asia/Ho_Chi_Minh';

const referralClosedAt = (closedAt: Date): InvoiceDiscrepancyReferral => ({
  organizationId: 'org',
  caseId: 'case',
  purchaseInvoiceId: 'invoice',
  vendorId: 'vendor',
  requestId: null,
  subscriptionId: 'subscription',
  mismatches: ['UNIT_PRICE'],
  quantity: { invoice: 5, expected: 5 },
  unitPrice: { invoice: { amountMinor: 120n, currency: 'VND' }, expected: null },
  differenceMinor: 100n,
  reason: 'The invoice is dearer.',
  closedByEmployeeId: 'finance',
  closedAt,
});

describe('the day of the evidence of an invoice difference', () => {
  it('is the day of the organization the case was closed on, not the UTC day (01:00 in Vietnam is still yesterday in UTC)', async () => {
    const upsertMany = jest.fn().mockResolvedValue([{ id: 'd', inserted: true }]);
    const service = new VendorAccountIntakeService(
      { upsertMany } as never,
      {} as never,
      { findCurrency: jest.fn().mockResolvedValue({ minorUnit: 0 }) } as never,
      { opened: jest.fn().mockResolvedValue(undefined) } as never,
      { businessToday: jest.fn((now: Date) => Promise.resolve(businessDateAt(now, VIETNAM))) } as never,
    );

    // 2026-11-28T18:00:00Z is 01:00 on the 29th in Vietnam.
    await service.fromInvoiceReferral({} as never, referralClosedAt(new Date('2026-11-28T18:00:00.000Z')));

    expect(upsertMany).toHaveBeenCalledWith(expect.anything(), [
      expect.objectContaining({ source: 'INVOICE_DIFFERENCE', evidenceOn: '2026-11-29' }),
    ]);
  });
});

it('notifies about only inserted NO_ASSIGNMENT rows and preserves the number opened', async () => {
  const day = new Date('2026-12-03T00:00:00Z');
  const upsertMany = jest.fn().mockResolvedValue([
    { id: 'new', source: 'NO_ASSIGNMENT', employeeId: 'it', inserted: true },
    { id: 'old', source: 'NO_ASSIGNMENT', employeeId: 'it', inserted: false },
    { id: 'identity', source: 'UNMATCHED_IDENTITY', employeeId: null, inserted: true },
  ]);
  const aboutItAdmin = jest.fn().mockResolvedValue(1);
  const opened = jest.fn();
  const service = new VendorAccountIntakeService(
    {
      openFindingsOf: jest.fn().mockResolvedValue([
        {
          id: 'f',
          organizationId: 'org',
          applicationId: 'app',
          employeeId: 'it',
          firstActivityDate: day,
          lastActivityDate: day,
          memberOn: null,
          activitySeen: true,
        },
      ]),
      openUnmatchedOf: jest.fn().mockResolvedValue([]),
      upsertMany,
    } as never,
    { getCatalogEntry: jest.fn().mockResolvedValue(null) } as never,
    {} as never,
    { aboutItAdmin, opened } as never,
    {} as never,
  );
  const tx = {} as never;
  expect(
    await service.fromImport(tx, { applicationId: 'app', importId: 'import', coverageTo: '2026-12-03' } as never),
  ).toBe(2);
  expect(aboutItAdmin).toHaveBeenCalledWith(tx, [
    { discrepancyId: 'new', employeeId: 'it', applicationId: 'app', source: 'NO_ASSIGNMENT' },
  ]);
  expect(opened).toHaveBeenCalledWith(tx, expect.objectContaining({ newCount: 2 }));
});

describe('NO_ASSIGNMENT evidenceOn and vendorValue for member-only vs active findings (B7)', () => {
  it('uses Member on and memberOn only when activitySeen is false, and keeps Active on / Active from-to with lastActivityDate when activitySeen is true', async () => {
    const upsertMany = jest.fn().mockResolvedValue([]);
    const service = new VendorAccountIntakeService(
      {
        openFindingsOf: jest.fn().mockResolvedValue([
          {
            id: 'f-member',
            organizationId: 'org',
            applicationId: 'app',
            employeeId: 'e1',
            firstActivityDate: new Date('2026-12-01T00:00:00Z'),
            lastActivityDate: new Date('2026-12-01T00:00:00Z'),
            memberOn: new Date('2026-12-03T00:00:00Z'),
            activitySeen: false,
          },
          {
            id: 'f-active-one',
            organizationId: 'org',
            applicationId: 'app',
            employeeId: 'e2',
            firstActivityDate: new Date('2026-12-02T00:00:00Z'),
            lastActivityDate: new Date('2026-12-02T00:00:00Z'),
            memberOn: null,
            activitySeen: true,
          },
          {
            id: 'f-active-range',
            organizationId: 'org',
            applicationId: 'app',
            employeeId: 'e3',
            firstActivityDate: new Date('2026-11-20T00:00:00Z'),
            lastActivityDate: new Date('2026-12-04T00:00:00Z'),
            memberOn: new Date('2026-11-15T00:00:00Z'),
            activitySeen: true,
          },
        ]),
        openUnmatchedOf: jest.fn().mockResolvedValue([]),
        upsertMany,
      } as never,
      { getCatalogEntry: jest.fn().mockResolvedValue(null) } as never,
      {} as never,
      { aboutItAdmin: jest.fn().mockResolvedValue(0), opened: jest.fn() } as never,
      {} as never,
    );

    await service.fromImport({} as never, { applicationId: 'app', importId: 'imp', coverageTo: '2026-12-04' } as never);

    expect(upsertMany).toHaveBeenCalledWith(expect.anything(), [
      expect.objectContaining({
        sourceRef: 'f-member',
        evidenceOn: '2026-12-03',
        vendorValue: 'Member on 2026-12-03',
      }),
      expect.objectContaining({
        sourceRef: 'f-active-one',
        evidenceOn: '2026-12-02',
        vendorValue: 'Active on 2026-12-02',
      }),
      expect.objectContaining({
        sourceRef: 'f-active-range',
        evidenceOn: '2026-12-04',
        vendorValue: 'Active from 2026-11-20 to 2026-12-04',
      }),
    ]);
  });
});
