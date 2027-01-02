import type { InvoiceParsedV2 } from '../../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { mapInvoice } from '../../../src/modules/ai-assist/invoice-reading/invoice-span.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });

function makeTwinInvoice(
  sourceLines: string[],
  header: Record<string, string | null>,
  lines: InvoiceParsedV2['lines'],
): InvoiceParsedV2 {
  return {
    sourceText: sourceLines.join('\n'),
    pageCount: 1,
    textTruncated: false,
    header: {
      vendorInvoiceNumber: null,
      issuedOn: null,
      sellerName: null,
      currency: toSpan(header.currency),
      subtotal: toSpan(header.subtotal),
      taxTotal: toSpan(header.taxTotal),
      total: toSpan(header.total),
    },
    lines,
  };
}

// Đo giờ thực nên chạy ở nhóm tuần tự, tách khỏi unit song song.
describe('invoice INV-90 rule 5 R2 converted-twin timing (VD-T3)', () => {
  it('VD-T3 handles ~11,700 chars of 3-digit groups plus closed refund under 1000ms', () => {
    const groups = Array.from({ length: 2900 }, (_, i) => String(100 + ((i * 37) % 900))).join(' ');
    const startedAt = Date.now();
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          `Ref ${groups}`,
          'Currency: USD',
          'Gói Figma 1 (60.00) (60.00)',
          'Subtotal (60.00)',
          'Tax (6.00)',
          'Total (66.00)',
        ],
        { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' },
        [
          {
            description: toSpan('Gói Figma'),
            quantity: toSpan('1'),
            unitPrice: toSpan('60.00'),
            amount: toSpan('60.00'),
            period: null,
          },
        ],
      ),
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(Date.now() - startedAt).toBeLessThan(1000);
    expect(mapped.fields.total?.value).toBeDefined();
  });
});
