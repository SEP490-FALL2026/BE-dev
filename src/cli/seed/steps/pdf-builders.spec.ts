import { sellerNameMatches } from '../../../../test/support/purchase-invoice-policy-harness';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { readPageOf } from './invoice-reading-kit';
import { DEMO_RESELLER, demoSellerName, extractPdfText, invoicePdf, UNRELATED_DEMO_SELLER } from './pdf-builders';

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
    expect(text).toContain(demoSellerName('Microsoft'));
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

  it('VD-7A14: prints Nova Viet seller matching every fixture vendor, rejects Binh Minh, and keeps serial year + simulated marker aligned', async () => {
    const vendors = [
      ...new Set(SHARED_DEMO_V5.applications.map((a) => a.vendorName).filter((v): v is string => Boolean(v))),
    ];
    expect(vendors.length).toBeGreaterThanOrEqual(8);

    for (const vendorName of vendors) {
      const expectedSeller = demoSellerName(vendorName);
      const pdf = await invoicePdf({
        vendorInvoiceNumber: `VD7A14-${vendorName.toUpperCase()}`,
        vendorName,
        productName: `${vendorName} Plan`,
        issuedOn: '2027-01-08',
        servicePeriodMonth: '2027-01',
        quantity: 2,
        unitPrice: '500000',
        netAmount: '1000000',
      });
      const text = extractPdfText(pdf.bytes);
      expect(text).toContain(`Đơn vị bán hàng: ${expectedSeller}`);
      expect(text).toContain('1C27TNV');
      expect(sellerNameMatches(expectedSeller, vendorName)).toBe(true);

      const page = readPageOf(
        {
          outcome: 'OK',
          currency: 'VND',
          issuedOn: '{today}',
          period: '{month}',
          quantity: '2',
          unitPrice: '500.000',
          amount: '1.000.000',
        },
        { number: 'VD7A14', seller: expectedSeller, plan: 'Plan', today: '2027-01-08' },
      );
      if (page.marker.outcome !== 'OK') throw new Error('expected OK marker');
      const parsed = page.marker.parsed as { sourceText: string; header: { sellerName: { text: string } | null } };
      expect(parsed.header.sellerName?.text).toBe(expectedSeller);
      expect(parsed.sourceText).toContain(expectedSeller);
    }

    const oldYearPdf = await invoicePdf({
      vendorInvoiceNumber: 'HIST-JIRA-202512',
      vendorName: 'Atlassian',
      issuedOn: '2025-12-31',
      servicePeriodMonth: '2025-12',
      quantity: 5,
      unitPrice: '212000',
      netAmount: '1060000',
    });
    expect(extractPdfText(oldYearPdf.bytes)).toContain('1C25TNV');

    const binhMinhPdf = await invoicePdf({
      vendorInvoiceNumber: 'W9-INV-17',
      vendorName: 'Atlassian',
      productName: 'Jira — Standard',
      issuedOn: '2027-01-08',
      servicePeriodMonth: '2027-01',
      quantity: 8,
      unitPrice: '212000',
      netAmount: '1696000',
      seller: UNRELATED_DEMO_SELLER,
    });
    const binhMinhText = extractPdfText(binhMinhPdf.bytes);
    expect(binhMinhText).toContain(`Đơn vị bán hàng: ${UNRELATED_DEMO_SELLER.name}`);
    expect(binhMinhText).toContain('0109998873');
    expect(binhMinhText).toContain('Số 5, Phố Demo Bình Minh, Long Biên, Hà Nội');
    expect(sellerNameMatches(UNRELATED_DEMO_SELLER.name, 'Atlassian')).toBe(false);
  }, 30_000);

  it.each([
    ['32.05', '3.21', '35.26'],
    ['10.05', '1.01', '11.06'],
  ] as const)(
    'computes foreign-currency VAT and grand total in integer cents so grand = net + rounded VAT (%s USD) (0c)',
    async (netAmount, expectedVat, expectedGrand) => {
      const pdf = await invoicePdf({
        vendorInvoiceNumber: `USD-${netAmount}`,
        vendorName: 'GitHub',
        productName: 'GitHub — Team',
        issuedOn: '2027-01-08',
        servicePeriodMonth: '2027-01',
        quantity: 1,
        currency: 'USD',
        unitPrice: netAmount,
        netAmount,
      });

      const text = extractPdfText(pdf.bytes);
      expect(text).toContain(`Cộng tiền hàng: ${netAmount} USD`);
      expect(text).toContain(`Thuế GTGT (10%): ${expectedVat} USD`);
      expect(text).toContain(`Tổng cộng tiền thanh toán: ${expectedGrand} USD`);
    },
  );
});
