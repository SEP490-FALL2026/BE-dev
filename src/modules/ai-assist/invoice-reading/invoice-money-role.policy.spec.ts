import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { mapInvoice } from './invoice-span.policy';

const span = (text: string) => ({ text });
const invoice = (sourceText: string, amount: string | null = '160.00'): InvoiceParsedV2 => ({
  sourceText,
  textTruncated: false,
  pageCount: 1,
  header: {
    vendorInvoiceNumber: null,
    issuedOn: null,
    sellerName: null,
    currency: span('USD'),
    subtotal: null,
    taxTotal: null,
    total: null,
  },
  lines: [
    {
      description: span('Masala chai'),
      quantity: span('2'),
      unitPrice: span('80.00'),
      amount: amount ? span(amount) : null,
      period: null,
    },
  ],
});

describe('invoice money column roles', () => {
  it('accepts the matching row without using another row with the same description to downgrade it', () => {
    const raw = invoice('USD\nMasala chai 2 40.00 80.00\nMasala chai 4 40.00 160.00', '80.00');
    raw.lines[0].unitPrice = span('40.00');
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '40' });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '80' });
  });

  it.each(['-80.00', '−80.00', '(80.00)'])('preserves equivalent negative evidence in paired columns: %s', (amount) => {
    const raw = invoice('USD\nCredit service 2 (40.00) (80.00)', amount);
    raw.lines[0] = { ...raw.lines[0], description: span('Credit service'), unitPrice: span('(40.00)') };
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '-40' });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-80' });
  });

  it.each(['(106,50 €) (213,00 €)', '(106,50€) (213,00€)'])(
    'matches H5a trailing currency symbol in negative parens and money role evidence: %s',
    (printed) => {
      const raw = invoice(`EUR\nCredit service 2 ${printed}`, '-213,00');
      raw.header.currency = span('EUR');
      raw.lines[0] = {
        description: span('Credit service'),
        quantity: span('2'),
        unitPrice: span('-106,50'),
        amount: span('-213,00'),
        period: null,
      };
      const mapped = mapInvoice(raw, 'vi', '2026-12-15');
      expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: '-106.5' });
      expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '-213' });
    },
  );

  it.each([
    ['2 x Masala chai 80.00', '160.00'],
    ['Masala chai x2 80.00', '160.00'],
    ['2 x Masala chai 80.00', null],
    ['2 x Masala chai 80.00\n1 x Filter coffee 80.00\nTOTAL 160.00', '160.00'],
  ])('does not verify a lone printed amount as unit price: %s', (source, amount) => {
    const mapped = mapInvoice(invoice(`USD\n${source}`, amount), 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: '80', reason: 'AMBIGUOUS' });
    expect(mapped.fields.unitPriceOriginal).toEqual(mapped.lines[0].unitPrice);
    if (source.includes('TOTAL')) {
      expect(mapped.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: '160', reason: 'AMBIGUOUS' });
    }
  });

  it.each([
    ['2 x Masala chai 40.00 80.00', 'Masala chai', '2', '40.00', '80.00'],
    ['Item 2 40.00 80.00', 'Item', '2', '40.00', '80.00'],
    ['Widget Alpha (industrial grade) 12 4.20 50.40', 'Widget Alpha (industrial grade)', '12', '4.20', '50.40'],
    ['Masala chai\n2 40.00 80.00', 'Masala chai', '2', '40.00', '80.00'],
    ['1 x Filter coffee 55.00 55.00', 'Filter coffee', '1', '55.00', '55.00'],
  ])('preserves separate printed columns and wrapped rows: %s', (source, description, quantity, price, amount) => {
    const raw = invoice(`USD\n${source}`);
    raw.lines[0] = {
      description: span(description),
      quantity: span(quantity),
      unitPrice: span(price),
      amount: span(amount),
      period: null,
    };
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'VERIFIED', value: String(Number(price)) });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: String(Number(amount)) });
  });

  it('preserves the existing equal-span guard when only one price is printed', () => {
    const raw = invoice('USD\n1 x Filter coffee 55.00', '55.00');
    raw.lines[0] = {
      ...raw.lines[0],
      description: span('Filter coffee'),
      quantity: span('1'),
      unitPrice: span('55.00'),
    };
    const mapped = mapInvoice(raw, 'en', '2026-12-15');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: '55', reason: 'AMBIGUOUS' });
    expect(mapped.lines[0].amount).toEqual({ status: 'VERIFIED', value: '55' });
  });

  it('keeps OCR evidence under review rather than upgrading it', () => {
    const mapped = mapInvoice(invoice('USD\n2 x Masala chai 80.00\nTOTAL 160.00'), 'en', '2026-12-15', 'OCR');
    expect(mapped.lines[0].unitPrice).toEqual({ status: 'NEEDS_CHECK', value: '80', reason: 'OCR' });
    expect(mapped.lines[0].amount).toEqual({ status: 'NEEDS_CHECK', value: '160', reason: 'OCR' });
  });
});
