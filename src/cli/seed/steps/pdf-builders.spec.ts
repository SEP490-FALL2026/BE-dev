import { extractPdfText, invoicePdf, DEMO_RESELLER } from './pdf-builders';

describe('pdf-builders (Vietnamese VAT invoice + Unicode text layer)', () => {
  it('renders a Vietnamese VAT invoice from the fictitious reseller with intact Unicode text layer (VD-5)', async () => {
    const pdf = await invoicePdf({
      vendorInvoiceNumber: 'W8-INV-01',
      vendorName: 'Microsoft',
      productName: 'Microsoft 365 — Business Standard',
      issuedOn: '2026-12-05',
      servicePeriodMonth: '2026-11',
      quantity: 12,
      unitPrice: '420000',
      netAmount: '5040000',
    });

    const text = extractPdfText(pdf.bytes);
    expect(text).toContain('Hóa đơn giá trị gia tăng');
    expect(text).toContain('Mã số thuế');
    expect(text).toContain(DEMO_RESELLER.name);
    expect(text).toContain(DEMO_RESELLER.taxCode);
    expect(text).toContain('Công ty Cổ phần Công nghệ Sao Việt');
    expect(text).toContain('Microsoft 365 — Business Standard');
    expect(text).toContain('Tổng số lượng: 12');
    expect(text).toContain('5.040.000');
    expect(text).toContain('504.000');
    expect(text).toContain('5.544.000');
    expect(text).toContain('dữ liệu demo');
  });

  it('renders a multi-line VAT invoice for Claude Team Standard + Premium with accurate totals (VD-7)', async () => {
    const pdf = await invoicePdf({
      vendorInvoiceNumber: 'W10-INV-CLAUDE-202611',
      vendorName: 'Anthropic',
      productName: 'Claude Team',
      issuedOn: '2026-12-05',
      servicePeriodMonth: '2026-11',
      quantity: 5,
      unitPrice: '625000',
      netAmount: '8125000',
      items: [
        {
          description: 'Claude — Team (Standard)',
          period: '2026-11',
          quantity: 3,
          unitPrice: '625000',
          amount: '1875000',
        },
        {
          description: 'Claude — Team (Premium)',
          period: '2026-11',
          quantity: 2,
          unitPrice: '3125000',
          amount: '6250000',
        },
      ],
    });

    const text = extractPdfText(pdf.bytes);
    expect(text).toContain('Claude — Team (Standard)');
    expect(text).toContain('Claude — Team (Premium)');
    expect(text).toContain('1.875.000');
    expect(text).toContain('6.250.000');
    expect(text).toContain('8.125.000');
    expect(text).toContain('812.500');
    expect(text).toContain('8.937.500');
  });

  it.each([
    ['2026-12-01', 'W9-INV-FIGMA-202609', '2026-09'],
    ['2026-12-10', 'W9-INV-FIGMA-202609', '2026-09'],
    ['2026-12-26', 'W9-INV-GITHUB-202609', '2026-09'],
  ] as const)(
    'preserves stream bytes ending with CR (\\r) when extracting text (%s %s)',
    async (issuedOn, vendorInvoiceNumber, servicePeriodMonth) => {
      const pdf = await invoicePdf({
        vendorInvoiceNumber,
        vendorName: 'Atlassian',
        productName: 'Jira Standard',
        issuedOn,
        servicePeriodMonth,
        quantity: 8,
        unitPrice: '212000',
        netAmount: '1696000',
      });

      const text = extractPdfText(pdf.bytes);
      expect(text).toContain('Hóa đơn giá trị gia tăng');
      expect(text).toContain(vendorInvoiceNumber);
    },
  );
});
