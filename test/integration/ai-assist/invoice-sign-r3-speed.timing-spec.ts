import type { InvoiceParsedV2 } from '../../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { mapInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';

const span = (text: string) => ({ text });
const fill = (unit: string, length: number) => unit.repeat(Math.ceil(length / unit.length)).slice(0, length);

/** Hóa đơn hoàn tiền khép kín, thêm một dòng nhiễu dài. */
function refundWith(noise: string, title = 'CREDIT NOTE'): InvoiceParsedV2 {
  return {
    sourceText: [
      noise,
      title,
      'Currency: USD',
      'Gói Figma 1 (60.00) (60.00)',
      'Subtotal (60.00)',
      'Tax (6.00)',
      'Total (66.00)',
    ].join('\n'),
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: span('USD'),
      subtotal: span('60.00'),
      taxTotal: span('6.00'),
      total: span('66.00'),
    },
    lines: [
      {
        description: span('Gói Figma'),
        quantity: span('1'),
        unitPrice: span('60.00'),
        amount: span('60.00'),
        period: null,
      },
    ],
  };
}

const sixty = (length: number) => fill('60.00 ', length);
const groups = Array.from({ length: 2900 }, (_, i) => String(100 + ((i * 37) % 900))).join(' ');
const REFUND = { total: { value: '-66', status: 'VERIFIED' }, signConflict: undefined };
const CONFLICT = { total: { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' }, signConflict: true };

function medianMapMs(raw: InvoiceParsedV2) {
  const times: number[] = [];
  let mapped: ReturnType<typeof mapInvoice> | undefined;
  for (let i = 0; i < 5; i += 1) {
    const start = performance.now();
    mapped = mapInvoice(raw, 'en', '2026-12-15', 'PDF_TEXT');
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return { medianMs: times[2], mapped: mapped! };
}

// Đo giờ thực nên nằm ở nhóm chạy tuần tự: cạnh worker khác, số đo là tải của máy, không phải của mã.
describe('invoice INV-90 rule 5 R3 long documents (VD-U1, timing)', () => {
  it.each<[string, string, typeof REFUND | typeof CONFLICT]>([
    ['5900 spaces + x + 60.00', `${' '.repeat(5900)}x ${sixty(5900)}`, CONFLICT],
    ['9000 spaces + 60.00', `x${' '.repeat(9000)}${sixty(2800)}`, CONFLICT],
    ['5900 dashes + 60.00', `${'-'.repeat(5900)} ${sixty(5900)}`, CONFLICT],
    ['5900 NBSP + 60.00', `x${'\u00a0'.repeat(5900)}${sixty(5900)}`, CONFLICT],
    ['tabs + 60.00', `x${'\t'.repeat(5900)}${sixty(5900)}`, CONFLICT],
    ['60.00 repeated', sixty(11800), CONFLICT],
    ['(60.00 repeated', fill('(60.00 ', 11800), CONFLICT],
    ['( repeated', '('.repeat(11800), REFUND],
    ['12/12/2026 repeated', fill('12/12/2026 ', 11800), REFUND],
    ['one number of 11800 digits', '7'.repeat(11800), REFUND],
    ['VD-T3 3-digit groups (tỷ lệ tổng trên hàng có trong nhiễu)', `Ref ${groups}`, CONFLICT],
  ])('VD-U1 maps under 1000ms: %s', (_label, noise, expected) => {
    // VD-T3 chỉ chặn nhờ phép bản quy đổi đã bỏ: giữ đầu vào cũ, không chữ hoàn tiền (GAP R5).
    const raw = refundWith(noise, _label.startsWith('VD-T3') ? '' : 'CREDIT NOTE');
    expect(raw.sourceText.length).toBeGreaterThan(11400);
    const { medianMs, mapped } = medianMapMs(raw);
    process.stdout.write(`VD-U1 ${_label}: median ${medianMs.toFixed(1)}ms\n`);
    expect(medianMs).toBeLessThan(1_000);
    expect({ total: mapped.fields.total, signConflict: mapped.signConflict }).toEqual(expected);
  });

  it('VD-U1 maps under 1000ms: many short lines and ten items with wrapped descriptions', () => {
    const names = Array.from({ length: 10 }, (_, i) => `Seat Tier${i} Cloud Backup`);
    const raw = refundWith(fill('Cloud 1\nBackup 2\n', 11800));
    raw.lines = names.map((name) => ({ ...raw.lines[0], description: span(name) }));
    raw.header = { ...raw.header, subtotal: span('600.00'), total: span('606.00') };
    const items = names.map((_, i) => `Seat Tier${i}\nCloud Backup 1 (60.00) (60.00)`);
    raw.sourceText = [raw.sourceText.split('\nCurrency')[0], 'Currency: USD', ...items]
      .concat(['Subtotal (600.00)', 'Tax (6.00)', 'Total (606.00)'])
      .join('\n');
    expect(raw.sourceText.length).toBeGreaterThan(12000);
    const { medianMs, mapped } = medianMapMs(raw);
    process.stdout.write(`VD-U1 ten wrapped items: median ${medianMs.toFixed(1)}ms\n`);
    expect(medianMs).toBeLessThan(1_000);
    expect(mapped.fields.total).toBeDefined();
  });
});
