import { parseCeilingAmount, parseCeilingSignedOn, parseCeilingYear, verifyCeilingSpans } from './ceiling-span.policy';

describe('ceiling-span.policy (SPEC 1.5 C-37)', () => {
  it.each([
    ['1,2 tỷ', '1200000000'],
    ['1.2 tỷ', '1200000000'],
    ['1.200 triệu', '1200000000'],
    ['1 tỷ 200 triệu', '1200000000'],
    ['1.200.000.000', '1200000000'],
    ['1,200,000,000', '1200000000'],
    ['1.200.000.000 đồng', '1200000000'],
    ['khoảng 1 tỷ', null],
  ])('C-37 parses ceiling amount %s -> %s', (raw, expected) => {
    expect(parseCeilingAmount(raw)).toBe(expected);
  });

  it.each([
    ['1.200 tỷ', null],
    ['2,500 tỷ', null],
    ['1,25 tỷ', '1250000000'],
  ])('C-X1 rejects 3+ digit decimal tỷ and accepts 1-2 digit decimal %s -> %s', (raw, expected) => {
    expect(parseCeilingAmount(raw)).toBe(expected);
  });

  it.each([
    ['2027', 2027],
    ['năm 2027', null],
    ['1999', null],
    ['2100', null],
  ])('C-37 parses ceiling year %s -> %s', (raw, expected) => {
    expect(parseCeilingYear(raw)).toBe(expected);
  });

  it.each([
    ['15/01/2027', '2027-01-15'],
    ['ngày 15 tháng 1 năm 2027', '2027-01-15'],
    ['31/02/2027', null],
  ])('C-37 parses signedOn %s -> %s', (raw, expected) => {
    expect(parseCeilingSignedOn(raw)).toBe(expected);
  });

  it('verifies verbatim spans against sourceText and marks non-verbatim or unparseable spans NEEDS_CHECK', () => {
    const sourceText = 'QUYẾT ĐỊNH NĂM 2027: Trần 1,2 tỷ. Ký ngày 15 tháng 1 năm 2027.';
    expect(
      verifyCeilingSpans(
        {
          year: { text: '2027' },
          ceilingAmount: { text: '1,2 tỷ' },
          signedOn: { text: 'ngày 15 tháng 1 năm 2027' },
        },
        sourceText,
      ),
    ).toEqual({
      year: { value: 2027, status: 'VERIFIED' },
      ceilingAmountMinor: { value: '1200000000', status: 'VERIFIED' },
      signedOn: { value: '2027-01-15', status: 'VERIFIED' },
    });

    expect(
      verifyCeilingSpans(
        {
          year: { text: 'năm 2027' },
          ceilingAmount: { text: '9,9 tỷ' },
          signedOn: null,
        },
        sourceText,
      ),
    ).toEqual({
      year: { value: null, status: 'NEEDS_CHECK' },
      ceilingAmountMinor: { value: null, status: 'NEEDS_CHECK' },
      signedOn: { value: null, status: 'NOT_FOUND' },
    });
  });
});
