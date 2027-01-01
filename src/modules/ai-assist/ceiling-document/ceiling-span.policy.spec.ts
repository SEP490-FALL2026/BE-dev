import {
  documentNumberSpans,
  parseCeilingAmount,
  parseCeilingSignedOn,
  parseCeilingYear,
  verifyCeilingSpans,
} from './ceiling-span.policy';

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

  it.each<[string, string, string, string | null, 'VERIFIED' | 'NEEDS_CHECK']>([
    ['Y1-a', 'Trần ngân sách: 1.200 tỷ', '200 tỷ', null, 'NEEDS_CHECK'],
    ['Y1-b', 'Trần ngân sách: 1.200 tỷ', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-c', 'Trần ngân sách: 1 tỷ 200 triệu đồng', '1 tỷ', null, 'NEEDS_CHECK'],
    ['Y1-d', 'Trần ngân sách: 1 tỷ 200 triệu đồng', '200 triệu', null, 'NEEDS_CHECK'],
    ['Y1-e', 'Trần ngân sách: 1 tỷ 200 triệu đồng', '1 tỷ 200 triệu', '1200000000', 'VERIFIED'],
    ['Y1-f', 'Trần ngân sách: 1,2 tỷ.', '1,2 tỷ', '1200000000', 'VERIFIED'],
    ['Y1-g', 'Mức 200 tỷ cho năm, tổng 1.200 tỷ', '200 tỷ', '200000000000', 'VERIFIED'],
    ['Y1-h', 'Trần ngân sách: 1.200.000.000 đồng', '1.200.000.000', '1200000000', 'VERIFIED'],
    ['Y1-i', 'Trần ngân sách: 1.200 tỷ', '1.200 tỷ', null, 'NEEDS_CHECK'],
    ['Y1-j', 'Tổng 1.200 tỷ, mức 200 tỷ', '200 tỷ', '200000000000', 'VERIFIED'],
    ['Y1-k', 'Trần: 1.200.\n000.000 đồng', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-l', 'Trần: 1.200.\u202F000.000 đồng', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-m', 'Trần: 1 tỷ + 200 triệu đồng', '200 triệu', null, 'NEEDS_CHECK'],
    ['Y1-n', 'Trần: 1 triệu 200.000 đồng', '200.000 đồng', null, 'NEEDS_CHECK'],
    ['Y1-o', 'Trần: 1.200 (triệu VNĐ)', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-p', 'Trần ngân sách (1,2 tỷ đồng).', '1,2 tỷ', '1200000000', 'VERIFIED'],
    ['Y1-q', 'Trần: 1,2 tỷ\n2. Ký duyệt', '1,2 tỷ', null, 'NEEDS_CHECK'],
    ['Y1-r', 'Trần: 1.200.\u200B000.000 đồng', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-s', 'Trần: 1 tỷ \uFF0B 200 triệu đồng', '200 triệu', null, 'NEEDS_CHECK'],
    ['Y1-t', 'Trần: 1.200 trie\u0323\u0302u', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-u', 'Trần: 1.200 triệuVND', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-v', `Trần:${'\uFEFF'.repeat(9)} 1.200.000 đồng`, '1.200', null, 'NEEDS_CHECK'],
    ['Y1-w', 'Trần: 1.200 tỉ đồng', '1.200', null, 'NEEDS_CHECK'],
    ['Y1-x', 'Trần: 10 tỷ \u2212 200 triệu đồng', '200 triệu', null, 'NEEDS_CHECK'],
    ['Y1-y', 'Trần: 999.999 đồng', '999.999', null, 'NEEDS_CHECK'],
    ['Y1-z', 'Trần: 1.000.000 đồng', '1.000.000', '1000000', 'VERIFIED'],
  ])('%s verifies ceilingAmount span %s -> (%s, %s)', (_code, sourceText, spanText, expectedValue, expectedStatus) => {
    const result = verifyCeilingSpans({ ceilingAmount: { text: spanText }, year: null, signedOn: null }, sourceText);
    expect(result.ceilingAmountMinor).toEqual({ value: expectedValue, status: expectedStatus });
  });

  // Bổ sung các ca >= 1.000.000 đồng để sàn D17-F không che các đột biến bước 0–4 (GAP-1).
  it.each<[string, string, string, string | null, 'VERIFIED' | 'NEEDS_CHECK']>([
    ['Y1-b-floor', 'Trần ngân sách: 1.200.000 tỷ', '1.200.000', null, 'NEEDS_CHECK'],
    ['Y1-k-floor', 'Trần: 1.200.000.\n000 đồng', '1.200.000', null, 'NEEDS_CHECK'],
    ['Y1-n-floor', 'Trần: 1 triệu 2.000.000 đồng', '2.000.000 đồng', null, 'NEEDS_CHECK'],
    ['Y1-r-floor', 'Trần: 1.200.000.\u200B000 đồng', '1.200.000', null, 'NEEDS_CHECK'],
    ['Y1-t-floor', 'Trần: 1.200.000 trie\u0323\u0302u', '1.200.000', null, 'NEEDS_CHECK'],
    ['Y1-u-floor', 'Trần: 1.200.000 triệuVND', '1.200.000', null, 'NEEDS_CHECK'],
    ['Y1-v-floor', `Trần:${'\uFEFF'.repeat(9)} 1.200.000 đồng`, '1.200.000', '1200000', 'VERIFIED'],
    ['Y1-w-floor', 'Trần: 1.200.000 tỉ đồng', '1.200.000', null, 'NEEDS_CHECK'],
  ])(
    '%s verifies ceilingAmount >= 1_000_000 against window mutations (%s)',
    (_code, sourceText, spanText, expectedValue, expectedStatus) => {
      const result = verifyCeilingSpans({ ceilingAmount: { text: spanText }, year: null, signedOn: null }, sourceText);
      expect(result.ceilingAmountMinor).toEqual({ value: expectedValue, status: expectedStatus });
    },
  );

  it.each<[string, string, string | null]>([
    ['Y2-a', '1.234,567 triệu', null],
    ['Y2-b', '1.200 triệu', '1200000000'],
    ['Y2-c', '1,200 triệu', null],
    ['Y2-d', '1,200,000 triệu', '1200000000000'],
  ])('%s rejects mixed separators and ambiguous 1-group comma triệu: %s -> %s', (_code, raw, expected) => {
    expect(parseCeilingAmount(raw)).toBe(expected);
  });

  it('VD-14 downgrades referenced year and referenced signedOn to NEEDS_CHECK while keeping parsed values', () => {
    const sourceText =
      'Quyết định ngày 15/01/2026 căn cứ công văn ngày 21/12/2025 giao Trần ngân sách năm 2027 là 12.000.000.000 đồng';
    const result = verifyCeilingSpans(
      { year: { text: '2026' }, ceilingAmount: { text: '12.000.000.000 đồng' }, signedOn: { text: '21/12/2025' } },
      sourceText,
    );
    expect(result.year).toEqual({ value: 2026, status: 'NEEDS_CHECK' });
    expect(result.signedOn).toEqual({ value: '2025-12-21', status: 'NEEDS_CHECK' });
  });

  it('VD-15 verifies anchored year and signing-line date while ignoring referenced dates', () => {
    const sourceText = [
      'Hà Nội, ngày 15 tháng 01 năm 2026',
      'Giao Trần ngân sách năm 2027 cho toàn công ty.',
      'Căn cứ công văn ngày 21/12/2025.',
    ].join('\n');
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: { text: 'ngày 15 tháng 01 năm 2026' } },
      sourceText,
    );
    expect(result.year).toEqual({ value: 2027, status: 'VERIFIED' });
    expect(result.signedOn).toEqual({ value: '2026-01-15', status: 'VERIFIED' });
  });

  it('VD-15b downgrades year when it only appears inside a date phrase', () => {
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: null },
      'Văn bản ngày 15/01/2027 về kế hoạch chi tiêu',
    );
    expect(result.year).toEqual({ value: 2027, status: 'NEEDS_CHECK' });
  });

  it('VD-15c downgrades unanchored year when unique anchored year differs', () => {
    const result = verifyCeilingSpans(
      { year: { text: '2026' }, ceilingAmount: null, signedOn: null },
      'Căn cứ kế hoạch năm 2026. Giao Trần ngân sách năm 2027.',
    );
    expect(result.year).toEqual({ value: 2026, status: 'NEEDS_CHECK' });
  });

  it('VD-40 verifies Vietnamese signedOn span without leading "ngày"', () => {
    const sourceText = 'Hà Nội, ngày 12 tháng 01 năm 2027\nĐiều 1. Giao trần ngân sách năm 2027.';
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: { text: '12 tháng 01 năm 2027' } },
      sourceText,
    );
    expect(result.signedOn).toEqual({ value: '2027-01-12', status: 'VERIFIED' });
  });

  it('VD-40b returns NOT_FOUND without year/amount and downgrades referenced date when year is present', () => {
    const sourceText = [
      'Đà Nẵng, ngày 18 tháng 01 năm 2027',
      'Điều 1. Giao trần ngân sách năm 2027.',
      'Căn cứ Quyết định số 10/QĐ ngày 15 tháng 03 năm 2024.',
    ].join('\n');
    const withoutYearOrAmount = verifyCeilingSpans(
      { year: null, ceilingAmount: null, signedOn: { text: '15 tháng 03 năm 2024' } },
      sourceText,
    );
    expect(withoutYearOrAmount.signedOn).toEqual({ value: null, status: 'NOT_FOUND' });

    const withYear = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: { text: '15 tháng 03 năm 2024' } },
      sourceText,
    );
    expect(withYear.signedOn).toEqual({ value: '2024-03-15', status: 'NEEDS_CHECK' });
  });

  it.each<[string, string]>([
    ['2,4 tỷ đồng', '2400000000'],
    ['950 triệu đồng', '950000000'],
    ['3.200.000.000 VNĐ', '3200000000'],
    ['2.100.000.000 VND', '2100000000'],
  ])('VD-41 verifies ceilingAmount span with currency suffix %s -> %s', (spanText, expected) => {
    const sourceText = `Trần ngân sách năm 2027 là ${spanText}.`;
    const result = verifyCeilingSpans({ year: null, ceilingAmount: { text: spanText }, signedOn: null }, sourceText);
    expect(result.ceilingAmountMinor).toEqual({ value: expected, status: 'VERIFIED' });
  });

  it('VD-42 verifies ceilingAmount when followed by newline and opening parenthesis', () => {
    const sourceText = 'Trần ngân sách năm 2027 là 1.800.000.000 đồng\n(Một tỷ tám trăm triệu đồng chẵn).';
    const result = verifyCeilingSpans(
      { year: null, ceilingAmount: { text: '1.800.000.000 đồng' }, signedOn: null },
      sourceText,
    );
    expect(result.ceilingAmountMinor).toEqual({ value: '1800000000', status: 'VERIFIED' });
  });

  it('VD-42b keeps NEEDS_CHECK when span drops leading digits before currency suffix', () => {
    const result = verifyCeilingSpans(
      { year: null, ceilingAmount: { text: '200 tỷ đồng' }, signedOn: null },
      'Trần: 12.200 tỷ đồng',
    );
    expect(result.ceilingAmountMinor).toEqual({ value: null, status: 'NEEDS_CHECK' });
  });

  it('VD-42c keeps NEEDS_CHECK when opening parenthesis is on the same line', () => {
    const result = verifyCeilingSpans(
      { year: null, ceilingAmount: { text: '1.200.000' }, signedOn: null },
      'Trần: 1.200.000 (USD)',
    );
    expect(result.ceilingAmountMinor).toEqual({ value: null, status: 'NEEDS_CHECK' });
  });

  it('VD-F7 / VD-49 drops signedOn to NOT_FOUND when both year and ceilingAmount are NOT_FOUND', () => {
    const sourceText = 'Hà Nội, ngày 12 tháng 01 năm 2027\nTHÔNG BÁO lịch trực Tết nguyên đán.';
    const result = verifyCeilingSpans(
      { year: null, ceilingAmount: null, signedOn: { text: 'ngày 12 tháng 01 năm 2027' } },
      sourceText,
    );
    expect(result).toEqual({
      year: { value: null, status: 'NOT_FOUND' },
      ceilingAmountMinor: { value: null, status: 'NOT_FOUND' },
      signedOn: { value: null, status: 'NOT_FOUND' },
    });
  });

  it('VD-F7b / VD-49b keeps signedOn VERIFIED when year is VERIFIED and only ceilingAmount is NOT_FOUND', () => {
    const sourceText = 'Hà Nội, ngày 12 tháng 01 năm 2027\nĐiều 1. Giao trần ngân sách năm 2027.';
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: { text: '12 tháng 01 năm 2027' } },
      sourceText,
    );
    expect(result.year).toEqual({ value: 2027, status: 'VERIFIED' });
    expect(result.ceilingAmountMinor).toEqual({ value: null, status: 'NOT_FOUND' });
    expect(result.signedOn).toEqual({ value: '2027-01-12', status: 'VERIFIED' });
  });

  it('VD-49c keeps signedOn VERIFIED when year is NEEDS_CHECK and ceilingAmount is NOT_FOUND', () => {
    const sourceText = 'Hà Nội, ngày 12 tháng 01 năm 2027\nTHÔNG BÁO lịch trực Tết nguyên đán.';
    const result = verifyCeilingSpans(
      { year: { text: '2099' }, ceilingAmount: null, signedOn: { text: 'ngày 12 tháng 01 năm 2027' } },
      sourceText,
    );
    expect(result.year).toEqual({ value: null, status: 'NEEDS_CHECK' });
    expect(result.ceilingAmountMinor).toEqual({ value: null, status: 'NOT_FOUND' });
    expect(result.signedOn).toEqual({ value: '2027-01-12', status: 'VERIFIED' });
  });

  it('VD-K1 ignores year inside document number 05/2027/QĐ-TC', () => {
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: null },
      'Quyết định số 05/2027/QĐ-TC',
    );
    expect(result.year).toEqual({ value: 2027, status: 'NEEDS_CHECK' });
  });

  it('VD-K1b verifies standalone ceiling year 2028 beside document number 05/2027/QĐ-TC', () => {
    const result = verifyCeilingSpans(
      { year: { text: '2028' }, ceilingAmount: null, signedOn: null },
      'Số 05/2027/QĐ-TC, trần cho năm 2028',
    );
    expect(result.year).toEqual({ value: 2028, status: 'VERIFIED' });
  });

  it('D6-K #119 still verifies standalone year 2027 when document number also has 2027', () => {
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: null },
      'Số 05/2027/QĐ-TC, trần năm 2027',
    );
    expect(result.year).toEqual({ value: 2027, status: 'VERIFIED' });
  });

  it('M10 killer: verifies ceiling year in month/year form trần năm 01/2027', () => {
    const result = verifyCeilingSpans(
      { year: { text: '2027' }, ceilingAmount: null, signedOn: null },
      'Trần năm 01/2027',
    );
    expect(result.year).toEqual({ value: 2027, status: 'VERIFIED' });
  });

  it.each(['05/2027-QĐ-TC', '05 /2027/QĐ-TC', '05/QĐ-TC/2027'])(
    'ignores ceiling year inside document number variant %s',
    (docNo) => {
      const result = verifyCeilingSpans(
        { year: { text: '2027' }, ceilingAmount: null, signedOn: null },
        `Quyết định số ${docNo}`,
      );
      expect(result.year).toEqual({ value: 2027, status: 'NEEDS_CHECK' });
    },
  );

  it.each(['đ', 'a', 'ế'])(
    'VD-A1a keeps verifyCeilingSpans median under 200ms on 11,900 repeated "%s" after "2027 1/"',
    (ch) => {
      const sourceText = `2027 1/${ch.repeat(11_900)}`;
      const times: number[] = [];
      let lastResult: ReturnType<typeof verifyCeilingSpans> | undefined;
      for (let i = 0; i < 5; i += 1) {
        const start = performance.now();
        lastResult = verifyCeilingSpans({ year: { text: '2027' }, ceilingAmount: null, signedOn: null }, sourceText);
        times.push(performance.now() - start);
      }
      times.sort((a, b) => a - b);
      expect(times[2]).toBeLessThan(200);
      expect(lastResult?.year).toEqual({ value: 2027, status: 'VERIFIED' });
    },
    30_000,
  );

  it('VD-A1b excludes document number years and does not treat 1/2/2027 as a document number', () => {
    for (const [docNo, year] of [
      ['05/2027/QĐ-TC', '2027'],
      ['12/2026/TT-BTC', '2026'],
      ['05/QĐ-TC/2027', '2027'],
    ] as const) {
      expect(documentNumberSpans(`Số ${docNo}`)).toHaveLength(1);
      const result = verifyCeilingSpans(
        { year: { text: year }, ceilingAmount: null, signedOn: null },
        `Quyết định số ${docNo}`,
      );
      expect(result.year).toEqual({ value: Number(year), status: 'NEEDS_CHECK' });
    }
    expect(documentNumberSpans('Ngày 1/2/2027')).toEqual([]);
  });

  it('VD-C4a keeps signedOn reference-prefix check median under 500ms on repeated "so " and dates', () => {
    const sourceText = `${'so '.repeat(2_000)}${'1/1/2027 '.repeat(660)}`.slice(0, 12_000);
    const times: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      verifyCeilingSpans({ year: null, ceilingAmount: null, signedOn: { text: '1/1/2027' } }, sourceText);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(500);
  }, 60_000);

  it('VD-C4b keeps ceilingAmount window expansion median under 200ms on 2,400 repeated "1 tỷ "', () => {
    const sourceText = '1 tỷ '.repeat(2_400);
    const times: number[] = [];
    let lastResult: ReturnType<typeof verifyCeilingSpans> | undefined;
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      lastResult = verifyCeilingSpans({ year: null, ceilingAmount: { text: '1' }, signedOn: null }, sourceText);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(200);
    expect(lastResult?.ceilingAmountMinor).toEqual({ value: null, status: 'NEEDS_CHECK' });
  }, 60_000);
});
