import { ceilingDocumentWarnings } from './ceiling-document.policy';

describe('budget cycle ceiling document', () => {
  const cycle = { year: 2027, annualCeilingMinor: 1_200_000_000n, sharedPoolReserveMinor: 50_000_000n };
  const checked = { attachmentId: 'file', checkedAt: '2026-12-16T10:00:00.000Z' };

  it('C-43 uses the period’s current ceiling and reserve', () => {
    const xlsx = {
      ...checked,
      unreadable: false as const,
      year: 2027,
      ceilingMinor: '1000000000',
      reserveMinor: '60000000',
    };
    expect(ceilingDocumentWarnings({ xlsx, pdf: null }, cycle, false)).toEqual([
      { code: 'CEILING_FILE_AMOUNT_MISMATCH', expected: '1200000000', actual: '1000000000' },
      { code: 'CEILING_FILE_RESERVE_MISMATCH', expected: '50000000', actual: '60000000' },
    ]);
  });

  it('reports an unreadable file without inventing figures', () => {
    expect(ceilingDocumentWarnings({ xlsx: { ...checked, unreadable: true }, pdf: null }, cycle, false)).toEqual([
      { code: 'CEILING_FILE_UNREADABLE', expected: null, actual: null },
    ]);
  });
});
