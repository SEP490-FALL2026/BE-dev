import { readFileSync } from 'node:fs';
import type { InvoiceParsedV2, InvoiceTextSource } from '../../ai-service/ai-contract-v2.types';
import { mapInvoice, type InvoiceLocale } from '../invoice-span.policy';

const toSpan = (text: string | null) => (text === null ? null : { text });
const emptyAmbiguous = { value: null, status: 'NEEDS_CHECK', reason: 'AMBIGUOUS' };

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

describe('invoice INV-90 rule 5 R2 converted twins tolerance & guards', () => {
  it('VD-T2a blocks rounded USD→VND converted twin (33 × 3 = 99, tax 10, total 109)', () => {
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          'Mô tả SL Đơn giá (USD) Thành tiền (USD)',
          'Zentrix Pro 3 33 99',
          'Quy đổi (836.402) (2.509.206)',
          'Cộng tiền hàng 99',
          'Quy đổi (2.509.206)',
          'Thuế GTGT 10% 10',
          'Quy đổi (253.455)',
          'Tổng cộng 109',
          'Quy đổi (2.762.661)',
        ],
        { currency: 'VND', subtotal: '2.509.206', taxTotal: '253.455', total: '2.762.661' },
        [
          {
            description: toSpan('Zentrix Pro'),
            quantity: toSpan('3'),
            unitPrice: toSpan('836.402'),
            amount: toSpan('2.509.206'),
            period: null,
          },
        ],
      ),
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
  });

  it('VD-T2b blocks rounded KRW→VND converted twin (55.500 × 2 = 111.000, tax 11.100, total 122.100)', () => {
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          'Mô tả SL Đơn giá (KRW) Thành tiền (KRW)',
          'Zentrix Pro 2 55.500 111.000',
          'Quy đổi (990.842) (1.981.684)',
          'Cộng tiền hàng 111.000',
          'Quy đổi (1.981.684)',
          'Thuế GTGT 10% 11.100',
          'Quy đổi (198.168)',
          'Tổng cộng 122.100',
          'Quy đổi (2.179.852)',
        ],
        { currency: 'VND', subtotal: '1.981.684', taxTotal: '198.168', total: '2.179.852' },
        [
          {
            description: toSpan('Zentrix Pro'),
            quantity: toSpan('2'),
            unitPrice: toSpan('990.842'),
            amount: toSpan('1.981.684'),
            period: null,
          },
        ],
      ),
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
  });

  it('VD-T2c blocks converted twin even when Cộng tiền hàng only prints the converted amount', () => {
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          'Mô tả SL Đơn giá (USD) Thành tiền (USD)',
          'Zentrix Core 1 60 60',
          'Quy đổi (1.500.000) (1.500.000)',
          'Zentrix Addon 1 40 40',
          'Quy đổi (1.000.000) (1.000.000)',
          'Cộng tiền hàng',
          'Quy đổi (2.500.000)',
          'Thuế GTGT 10% 10',
          'Quy đổi (250.000)',
          'Tổng cộng 110',
          'Quy đổi (2.750.000)',
        ],
        { currency: 'VND', subtotal: '2.500.000', taxTotal: '250.000', total: '2.750.000' },
        [
          {
            description: toSpan('Zentrix Core'),
            quantity: toSpan('1'),
            unitPrice: toSpan('1.500.000'),
            amount: toSpan('1.500.000'),
            period: null,
          },
          {
            description: toSpan('Zentrix Addon'),
            quantity: toSpan('1'),
            unitPrice: toSpan('1.000.000'),
            amount: toSpan('1.000.000'),
            period: null,
          },
        ],
      ),
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
  });

  it('VD-T2d blocks space-grouped JPY converted twin (5 500, 11 000, 1 100, 12 100, rate 170)', () => {
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          'Mô tả SL Đơn giá (JPY) Thành tiền (JPY)',
          'Zentrix Pro 2 5 500 11 000',
          'Quy đổi (935.000) (1.870.000)',
          'Cộng tiền hàng 11 000',
          'Quy đổi (1.870.000)',
          'Thuế GTGT 10% 1 100',
          'Quy đổi (187.000)',
          'Tổng cộng 12 100',
          'Quy đổi (2.057.000)',
        ],
        { currency: 'VND', subtotal: '1.870.000', taxTotal: '187.000', total: '2.057.000' },
        [
          {
            description: toSpan('Zentrix Pro'),
            quantity: toSpan('2'),
            unitPrice: toSpan('935.000'),
            amount: toSpan('1.870.000'),
            period: null,
          },
        ],
      ),
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.subtotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.taxTotal).toEqual(emptyAmbiguous);
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
  });

  it('VD-T2f blocks a positive invoice whose original amount is printed on the item row', () => {
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          'Mô tả SL Đơn giá (USD) Thành tiền (USD)',
          'Zentrix Core 1 100',
          'Quy đổi (2.500.000) (2.500.000)',
          'Zentrix Addon 1',
          'Quy đổi (1.250.000) (1.250.000)',
          'Cộng tiền hàng 150',
          'Quy đổi (3.750.000)',
          'Thuế GTGT 10% 15',
          'Quy đổi (375.000)',
          'Tổng cộng 165',
          'Quy đổi (4.125.000)',
        ],
        { currency: 'VND', subtotal: '3.750.000', taxTotal: '375.000', total: '4.125.000' },
        [
          {
            description: toSpan('Zentrix Core'),
            quantity: toSpan('1'),
            unitPrice: toSpan('2.500.000'),
            amount: toSpan('2.500.000'),
            period: null,
          },
          {
            description: toSpan('Zentrix Addon'),
            quantity: toSpan('1'),
            unitPrice: toSpan('1.250.000'),
            amount: toSpan('1.250.000'),
            period: null,
          },
        ],
      ),
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.total).toEqual(emptyAmbiguous);
    expect(mapped.signConflict).toBe(true);
  });

  it('control for mutation 5: does not flag converted twin when a line amount lacks its outside twin', () => {
    const rows = [
      ['Zentrix Core', '2.500.000'],
      ['Zentrix Addon', '1.250.000'],
    ];
    const mapped = mapInvoice(
      makeTwinInvoice(
        [
          'Đối chiếu: 100 và 165',
          ...rows.map(([name, amount]) => `${name} 1 (${amount}) (${amount})`),
          'Cộng tiền hàng (3.750.000)',
          'Thuế GTGT 10% (375.000)',
          'Tổng cộng (4.125.000)',
        ],
        { currency: 'VND', subtotal: '3.750.000', taxTotal: '375.000', total: '4.125.000' },
        rows.map(([name, amount]) => ({
          description: toSpan(name),
          quantity: toSpan('1'),
          unitPrice: toSpan(amount),
          amount: toSpan(amount),
          period: null,
        })),
      ),
      'vi',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(mapped.fields.total).toEqual({ value: '-4125000', status: 'VERIFIED' });
    expect(mapped.signConflict).toBeUndefined();
  });

  it('VD-T2e keeps real refund invoices VD-5a, VD-5g, VD-5p, S2c negative VERIFIED', () => {
    const vd = JSON.parse(readFileSync('test/fixtures/ai-inv-90/vd.json', 'utf8')) as {
      invoice: Array<{
        id: string;
        locale: InvoiceLocale;
        textSource: InvoiceTextSource;
        businessDate: string;
        sourceText: string;
        header: Record<string, string | null>;
        lines: Array<Record<string, string | null>>;
        taxLines: Array<Record<string, string | null>>;
      }>;
    };
    for (const id of ['VD-5a', 'VD-5g', 'VD-5p']) {
      const c = vd.invoice.find((item) => item.id === id)!;
      const mapped = mapInvoice(
        {
          sourceText: c.sourceText,
          pageCount: 1,
          textTruncated: false,
          header: {
            vendorInvoiceNumber: toSpan(c.header.vendorInvoiceNumber),
            issuedOn: toSpan(c.header.issuedOn),
            sellerName: null,
            currency: toSpan(c.header.currency),
            subtotal: toSpan(c.header.subtotal),
            taxTotal: toSpan(c.header.taxTotal),
            total: toSpan(c.header.total),
            taxLines: c.taxLines.map((t) => ({
              label: toSpan(t.label),
              rate: toSpan(t.rate),
              amount: toSpan(t.amount),
            })),
          },
          lines: c.lines.map((l) => ({
            description: toSpan(l.description),
            quantity: toSpan(l.quantity),
            unitPrice: toSpan(l.unitPrice),
            amount: toSpan(l.amount),
            period: toSpan(l.period),
          })),
        },
        c.locale,
        c.businessDate,
        c.textSource,
      );
      expect(mapped.fields.total?.status).toBe('VERIFIED');
      expect(Number(mapped.fields.total?.value)).toBeLessThan(0);
      expect(mapped.signConflict).toBeUndefined();
    }
    const s2c = mapInvoice(
      makeTwinInvoice(
        [
          'Địa chỉ: 12 Đường Láng, Hà Nội',
          'Currency: USD',
          'Seat 2 (30.00) (60.00)',
          'Subtotal (60.00)',
          'Tax (6.00)',
          'Total (66.00)',
        ],
        { currency: 'USD', subtotal: '60.00', taxTotal: '6.00', total: '66.00' },
        [
          {
            description: toSpan('Seat'),
            quantity: toSpan('2'),
            unitPrice: toSpan('30.00'),
            amount: toSpan('60.00'),
            period: null,
          },
        ],
      ),
      'en',
      '2026-12-15',
      'PDF_TEXT',
    );
    expect(s2c.fields.total).toEqual({ value: '-66', status: 'VERIFIED' });
    expect(s2c.signConflict).toBeUndefined();
  });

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
