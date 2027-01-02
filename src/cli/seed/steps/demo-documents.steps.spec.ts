import { decodeSimInvoiceMarker } from '../../../core/simulated-invoice-marker';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { withHistory } from '../fixture/shared-demo-v5/history';
import { dayOffset } from '../demo-dates';
import { buildInvoicePdf, contractBody, invoiceBody, invoiceMove } from './demo-documents.steps';
import { readPageOf, readingDays } from './invoice-reading-kit';
import {
  contractPdf,
  demoSellerName,
  evidencePdf,
  extractPdfText,
  invoicePdf,
  UNRELATED_DEMO_SELLER,
} from './pdf-builders';

const TODAY = '2026-12-01';

it('builds a small Vietnamese evidence PDF identifying the demo step and what IT recorded', async () => {
  const pdf = await evidencePdf({
    marker: 'DEMO',
    key: 'R01',
    title: 'Xác nhận cấp quyền',
    detail: 'Đã xác nhận quyền truy cập.',
    on: TODAY,
  });
  expect(pdf.contentType).toBe('application/pdf');
  expect(pdf.fileName).toBe('DEMO-R01.pdf');
  expect(Buffer.from(pdf.bytes).subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.bytes.length).toBeLessThan(50000);
  expect(pdf.lines.join(' ')).toContain('Đã xác nhận quyền truy cập.');
  expect(pdf.lines.join(' ')).toContain(TODAY);
});

function context() {
  const ids = emptyIds();
  for (const subscription of fixture.subscriptions)
    ids.subscriptions.set(subscription.key, `subscription-${subscription.key}`);
  for (const lot of fixture.lots) ids.lots.set(lot.key, `lot-${lot.key}`);
  ids.vendors.set('m365', 'vendor-m365');
  ids.requests.set('R39', 'request-R39');
  ids.requests.set('R25', 'request-R25');
  return { fixture, ids, today: TODAY } as unknown as DemoRunContext;
}

describe('contracts and invoices of the dataset (SEED-TABLE §3.12, §3.14)', () => {
  it('has five contracts with a PDF: Microsoft, Claude, Figma, GitHub, Jira, each ending after the floor of the dates', () => {
    expect(fixture.contracts.map(({ application }) => application)).toEqual([
      'm365',
      'claude',
      'figma',
      'github',
      'jira',
    ]);
    for (const contract of fixture.contracts) {
      expect(contractBody(context(), contract).effectiveTo! >= '2027-01-15').toBe(true);
    }
    expect(fixture.contracts[0].lots).toEqual(['m365-office-stock', 'm365-visio-stock']);
  });

  it('has seventeen invoices W8-INV-01…10 and W9-INV-11…17: CONFIRMED 6, SUBMITTED 9, RETURNED 2', () => {
    const by = (target: string) =>
      fixture.invoices.filter((invoice) => invoice.target === target).map(({ number }) => number);
    expect(fixture.invoices.map(({ number }) => number)).toEqual([
      ...Array.from({ length: 10 }, (_v, index) => `W8-INV-${String(index + 1).padStart(2, '0')}`),
      'W9-INV-11',
      'W9-INV-12',
      'W9-INV-13',
      'W9-INV-16',
      'W9-INV-14',
      'W9-INV-15',
      'W9-INV-17',
    ]);
    expect(by('CONFIRMED')).toEqual(['W8-INV-01', 'W8-INV-02', 'W9-INV-13', 'W9-INV-16', 'W9-INV-14', 'W9-INV-15']);
    expect(by('SUBMITTED')).toEqual([
      'W8-INV-03',
      'W8-INV-04',
      'W8-INV-05',
      'W8-INV-06',
      'W8-INV-09',
      'W8-INV-10',
      'W9-INV-11',
      'W9-INV-12',
      'W9-INV-17',
    ]);
    expect(by('RETURNED')).toEqual(['W8-INV-07', 'W8-INV-08']);
  });

  it('has eleven invoices the reader reads: nine complete, one unavailable (08), one that cannot be read (03); 09, 10 and 13 are not read', () => {
    const reads = fixture.invoices.filter((invoice) => invoice.reading);
    expect(reads.map(({ number, reading }) => [number, reading!.outcome])).toEqual([
      ['W8-INV-01', 'OK'],
      ['W8-INV-02', 'OK'],
      ['W8-INV-03', 'UNREADABLE'],
      ['W8-INV-04', 'OK'],
      ['W8-INV-05', 'OK'],
      ['W8-INV-06', 'OK'],
      ['W8-INV-07', 'OK'],
      ['W8-INV-08', 'UNAVAILABLE'],
      ['W9-INV-11', 'OK'],
      ['W9-INV-12', 'OK'],
      ['W9-INV-17', 'OK'],
    ]);
    expect(fixture.invoices.filter((invoice) => invoice.request).map(({ number }) => number)).toEqual([
      'W8-INV-09',
      'W8-INV-10',
    ]);
  });

  it('links each invoice to what it pays for, and writes the amounts IT enters from the price of the subscription, the lot or the plan', () => {
    const by = (number: string) => fixture.invoices.find((invoice) => invoice.number === number)!;
    expect(invoiceBody(context(), by('W8-INV-01'), 'doc')).toMatchObject({
      subscriptionId: 'subscription-m365',
      quantity: 12,
      netAmount: { amount: String(12 * 313000) },
    });
    expect(invoiceBody(context(), by('W8-INV-03'), 'doc')).toMatchObject({
      licenseLotId: 'lot-m365-visio-stock',
      quantity: 3,
      netAmount: { amount: String(3 * 7750000) },
    });
    expect(invoiceBody(context(), by('W8-INV-09'), 'doc')).toMatchObject({
      requestId: 'request-R39',
      netAmount: { amount: '500000' },
    });
    expect(invoiceBody(context(), by('W9-INV-11'), 'doc')).toMatchObject({
      subscriptionId: 'subscription-m365',
      nonDeductibleTax: { amount: '375600' },
    });
    expect(invoiceBody(context(), by('W9-INV-12'), 'doc')).toMatchObject({
      subscriptionId: 'subscription-github',
      unitPriceOriginal: { amount: '4.00', currency: 'USD' },
      exchange: {
        currency: 'USD',
        rate: '25000',
        rateDate: '2026-11-30',
        source: 'RATE_TABLE',
        netOriginal: { amount: '32.00' },
        cardFeeBp: 0,
      },
    });
  });

  it('moves an invoice only as far as its state: write it, sign or return a submitted one, leave one that is there, never touch one decided', () => {
    const spec = fixture.invoices.find((invoice) => invoice.number === 'W8-INV-01')!;
    const row = { id: 'one', vendorInvoiceNumber: spec.number, state: 'SUBMITTED' };
    expect(invoiceMove(spec, [])).toBe('create');
    expect(invoiceMove(spec, [row])).toBe('confirm');
    expect(invoiceMove(spec, [{ ...row, state: 'CONFIRMED' }])).toBe('present');
    expect(invoiceMove(spec, [{ ...row, state: 'RETURNED' }])).toBe('conflict');
    const returned = fixture.invoices.find((invoice) => invoice.number === 'W8-INV-07')!;
    expect(invoiceMove(returned, [{ ...row, vendorInvoiceNumber: returned.number }])).toBe('return');
  });
});

describe('the page the simulated reader reads and the marker of its PDF', () => {
  const facts = { number: 'W8-INV-04', seller: demoSellerName('Figma'), plan: 'Professional', today: TODAY };
  const reading = fixture.invoices.find((invoice) => invoice.number === 'W8-INV-04')!.reading!;

  it('writes the marker in the file as an ASCII literal that the reader decodes, with every span a text of the page', async () => {
    const page = readPageOf(reading, facts);
    const pdf = await invoicePdf({
      vendorInvoiceNumber: facts.number,
      vendorName: 'Figma',
      issuedOn: TODAY,
      servicePeriodMonth: '2026-12',
      quantity: 8,
      unitPrice: '375000',
      netAmount: '3000000',
      marker: page.marker,
      pageRows: page.rows,
    });

    const decoded = decodeSimInvoiceMarker(pdf.bytes);
    expect(decoded).toEqual(page.marker);
    if (decoded?.outcome !== 'OK') throw new Error('the marker holds no reading');
    const parsed = decoded.parsed as { sourceText: string; header: Record<string, { text: string } | null> };
    for (const span of Object.values(parsed.header)) if (span) expect(parsed.sourceText).toContain(span.text);
    expect(parsed.header.vendorInvoiceNumber?.text).toBe('W8-INV-04');
    expect(parsed.header.issuedOn?.text).toBe(TODAY);
  });

  it('carries a failing marker alone: unavailable and unreadable show the figures IT enters on the page', () => {
    expect(readPageOf({ outcome: 'UNAVAILABLE' }, facts)).toEqual({ marker: { outcome: 'UNAVAILABLE' }, rows: null });
    expect(readPageOf({ outcome: 'UNREADABLE' }, facts)).toEqual({ marker: { outcome: 'UNREADABLE' }, rows: null });
  });

  it('stands the days of the run for the tokens, the range of a month starting on its 2nd', () => {
    expect(readingDays('2026-12-01')).toEqual({
      today: '2026-12-01',
      month: '2026-12',
      from: '02/12/2026',
      to: '31/12/2026',
    });
    expect(readingDays('2027-02-10').to).toBe('28/02/2027');
  });

  it('renders W9-INV-12 USD amounts (4.00 USD / 32.00 USD) in the extracted PDF text instead of VND (A5)', async () => {
    const spec = fixture.invoices.find((invoice) => invoice.number === 'W9-INV-12')!;
    const pdf = await buildInvoicePdf(context(), spec);
    const text = extractPdfText(pdf.bytes);
    expect(text).toContain('4.00 USD');
    expect(text).toContain('32.00 USD');
    expect(text).toContain('3.20 USD');
    expect(text).toContain('35.20 USD');
    expect(text).not.toContain('4.00 VND');
    expect(text).not.toContain('800.000 VND');
  });

  it('wires reseller and unrelated seller consistently into both PDF text and simulated marker (A4, U9, U10)', async () => {
    const regular = fixture.invoices.find((invoice) => invoice.number === 'W8-INV-04')!;
    const regularPdf = await buildInvoicePdf(context(), regular);
    const regularText = extractPdfText(regularPdf.bytes).replace(/\s+/g, ' ');
    const regularMarker = decodeSimInvoiceMarker(regularPdf.bytes);
    expect(regularText).toContain(demoSellerName('Figma'));
    expect(regularMarker?.outcome).toBe('OK');
    if (regularMarker?.outcome === 'OK') {
      const parsed = regularMarker.parsed as { header: { sellerName: { text: string } | null } };
      expect(parsed.header.sellerName?.text).toBe(demoSellerName('Figma'));
    }

    const unrelated = fixture.invoices.find((invoice) => invoice.number === 'W9-INV-17')!;
    const unrelatedPdf = await buildInvoicePdf(context(), unrelated);
    const unrelatedText = extractPdfText(unrelatedPdf.bytes).replace(/\s+/g, ' ');
    const unrelatedMarker = decodeSimInvoiceMarker(unrelatedPdf.bytes);
    expect(unrelatedText).toContain(UNRELATED_DEMO_SELLER.name);
    expect(unrelatedText).not.toContain('Nova Việt, đại lý');
    expect(unrelatedMarker?.outcome).toBe('OK');
    if (unrelatedMarker?.outcome === 'OK') {
      const parsed = unrelatedMarker.parsed as { header: { sellerName: { text: string } | null } };
      expect(parsed.header.sellerName?.text).toBe(UNRELATED_DEMO_SELLER.name);
    }
  });

  it('aligns simulated-reader period with the PDF service period for every OK reading invoice (0a)', async () => {
    const ctx: DemoRunContext = { ...context(), today: '2027-01-08' };
    const okInvoices = fixture.invoices.filter((invoice) => invoice.reading?.outcome === 'OK');
    expect(okInvoices.length).toBeGreaterThanOrEqual(9);

    for (const spec of okInvoices) {
      const pdf = await buildInvoicePdf(ctx, spec);
      const text = extractPdfText(pdf.bytes);
      const pdfPeriod = /Kỳ dịch vụ:\s*(\d{4}-\d{2})/.exec(text)?.[1];
      expect(pdfPeriod).toBeDefined();

      const marker = decodeSimInvoiceMarker(pdf.bytes);
      expect(marker?.outcome).toBe('OK');
      if (marker?.outcome !== 'OK') continue;
      const parsed = marker.parsed as { lines: Array<{ period: { text: string } | null }> };
      const markerPeriod = parsed.lines[0]?.period?.text ?? '';

      if (/^\d{4}-\d{2}$/.test(markerPeriod)) {
        expect({ invoice: spec.number, markerPeriod }).toEqual({ invoice: spec.number, markerPeriod: pdfPeriod });
      } else {
        const range = /^(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})$/.exec(markerPeriod);
        expect({ invoice: spec.number, markerPeriod, matched: Boolean(range) }).toEqual({
          invoice: spec.number,
          markerPeriod,
          matched: true,
        });
        expect({
          invoice: spec.number,
          fromMonth: `${range![3]}-${range![2]}`,
          toMonth: `${range![6]}-${range![5]}`,
        }).toEqual({
          invoice: spec.number,
          fromMonth: pdfPeriod,
          toMonth: pdfPeriod,
        });
      }
    }
  }, 30_000);

  it('VD-7H14: pulls contract effectiveFrom back to earliest attached subscription start with history, prints same date on PDF, and keeps D0-200 without history', async () => {
    const jan8 = '2027-01-08';
    const d200 = dayOffset(jan8, -200);
    const plainCtx: DemoRunContext = { ...context(), today: jan8 };
    const histFixture = withHistory(fixture);
    const histCtx: DemoRunContext = { ...context(), fixture: histFixture, today: jan8 };

    const expectedWithHistory: Record<string, string> = {
      'W8-HD-MS-01': '2025-01-01',
      'W8-HD-CLD-01': d200,
      'W8-HD-FIG-01': '2025-06-01',
      'W8-HD-GHB-01': '2025-03-01',
      'W8-HD-ATL-01': '2025-03-01',
    };

    for (const contract of histFixture.contracts) {
      expect(contractBody(plainCtx, contract).effectiveFrom).toBe(d200);
      const body = contractBody(histCtx, contract);
      expect(body.effectiveFrom).toBe(expectedWithHistory[contract.number]);
      expect(body.effectiveTo).toBe(dayOffset(jan8, 165));

      const pdf = await contractPdf({
        number: contract.number,
        name: contract.name,
        vendor: contract.application,
        effectiveFrom: body.effectiveFrom,
        effectiveTo: body.effectiveTo ?? 'Không thời hạn',
      });
      expect(extractPdfText(pdf.bytes)).toContain(body.effectiveFrom);
    }
  }, 30_000);
});
