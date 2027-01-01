import { mapInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';

const span = (text: string) => ({ text });
const today = '2026-11-30';

// Đo giờ thực nên nằm ở nhóm chạy tuần tự: cạnh worker khác, số đo là tải của máy, không phải của mã.
describe('invoice number style speed (timing)', () => {
  it('VD-K3 maps a 12,000-character invoice of repeated short numbers within budget', () => {
    const rows = Array.from({ length: 10 }, (_, i) => `A${i} 1 5 5`);
    const filler = '5\nA 1 5 5\n'.repeat(1190);
    const sourceText = `${rows.join('\n')}\n${filler}`.slice(0, 12_000);
    const parsed = {
      sourceText,
      textTruncated: false,
      pageCount: 1,
      header: {
        vendorInvoiceNumber: span('INV-0001'),
        issuedOn: span('2026-11-20'),
        sellerName: span('Vendor'),
        currency: null,
        subtotal: null,
        taxTotal: null,
        total: null,
      },
      lines: rows.map((_, i) => ({
        description: span(`A${i}`),
        quantity: span('1'),
        unitPrice: span('5'),
        amount: span('5'),
        period: null,
      })),
    };
    const times: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      mapInvoice(parsed, 'en', today);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[2]).toBeLessThan(1_000);

    const emptyStart = performance.now();
    mapInvoice({ ...parsed, lines: [] }, 'en', today);
    expect(performance.now() - emptyStart).toBeLessThan(1_000);
  });
});
