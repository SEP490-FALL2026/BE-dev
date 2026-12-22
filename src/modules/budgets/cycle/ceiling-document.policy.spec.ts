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

  it('C-30/C-31/C-32/C-33 computes PDF warnings based on current cycle figures and aiTrusted flag', () => {
    const pdf = {
      ...checked,
      unreadable: false as const,
      providerMode: 'MODEL' as const,
      year: { value: 2027, status: 'VERIFIED' as const },
      ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' as const },
      signedOn: { value: '2027-01-15', status: 'VERIFIED' as const },
    };
    expect(ceilingDocumentWarnings({ xlsx: null, pdf }, cycle, true)).toEqual([
      { code: 'CEILING_AMOUNT_MISMATCH', expected: '1200000000', actual: '1000000000' },
    ]);
    expect(
      ceilingDocumentWarnings({ xlsx: null, pdf }, { ...cycle, annualCeilingMinor: 1_000_000_000n }, true),
    ).toEqual([]);
    expect(ceilingDocumentWarnings({ xlsx: null, pdf }, cycle, false)).toEqual([
      { code: 'CEILING_NEEDS_CHECK', expected: null, actual: null },
    ]);
    expect(
      ceilingDocumentWarnings(
        { xlsx: null, pdf: { ...checked, unreadable: true, providerMode: 'MODEL' } },
        cycle,
        false,
      ),
    ).toEqual([{ code: 'CEILING_UNREADABLE', expected: null, actual: null }]);
  });

  it('VD-26 warns CEILING_NEEDS_CHECK without year/amount comparison when providerMode is SIMULATED even with CEILING_AI_TRUSTED ON', () => {
    const pdf = {
      ...checked,
      unreadable: false as const,
      providerMode: 'SIMULATED' as const,
      year: { value: 2026, status: 'VERIFIED' as const },
      ceilingAmountMinor: { value: '1000000000', status: 'VERIFIED' as const },
      signedOn: { value: '2026-01-15', status: 'VERIFIED' as const },
    };
    expect(ceilingDocumentWarnings({ xlsx: null, pdf }, cycle, true)).toEqual([
      { code: 'CEILING_NEEDS_CHECK', expected: null, actual: null },
    ]);
  });

  it('VD-27 warns CEILING_NEEDS_CHECK without CEILING_YEAR_MISMATCH when legacy providerMode is null', () => {
    const pdf = {
      ...checked,
      unreadable: false as const,
      providerMode: null,
      year: { value: 2026, status: 'VERIFIED' as const },
      ceilingAmountMinor: { value: '1200000000', status: 'VERIFIED' as const },
      signedOn: { value: '2026-01-15', status: 'VERIFIED' as const },
    };
    expect(ceilingDocumentWarnings({ xlsx: null, pdf }, cycle, true)).toEqual([
      { code: 'CEILING_NEEDS_CHECK', expected: null, actual: null },
    ]);
  });
});
