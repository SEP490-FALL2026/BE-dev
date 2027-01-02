import type { SimInvoicePayload } from '../../../core/simulated-invoice-marker';
import type { DemoInvoiceReading } from '../fixture/demo-fixture.types';

/** The days of the run the texts of a reading may stand for (`DemoInvoiceReading`): `{month}`, `{from}`, `{to}` follow `servicePeriodMonth`. */
export function readingDays(
  today: string,
  servicePeriodMonth = today.slice(0, 7),
): Record<'today' | 'month' | 'from' | 'to', string> {
  const [year, month] = servicePeriodMonth.split('-');
  const last = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();

  return {
    today,
    month: `${year}-${month}`,
    from: `02/${month}/${year}`,
    to: `${String(last).padStart(2, '0')}/${month}/${year}`,
  };
}

const fill = (text: string, days: ReturnType<typeof readingDays>): string =>
  text.replace(/\{(today|month|from|to)\}/g, (_match, key: keyof typeof days) => days[key]);

export interface ReadPage {
  /** What the PDF is marked with, for the simulated reader. */
  marker: SimInvoicePayload;
  /** The rows the page of an invoice the reader reads shows, instead of the figures IT enters. */
  rows: (readonly [label: string, value: string])[] | null;
}

/**
 * The page of an invoice and the marker its PDF carries (`withSimInvoiceMarker`): a failing reading is a marker alone; a reading that finds the
 * fields is the page written as the vendor would write it and the spans of it the reader reports (each a text of the page, so `VERIFIED` unless the
 * text is one the rules of the reading distrust: an ambiguous currency, a period that does not start on the 1st, a figure without its grouping).
 */
export function readPageOf(
  reading: DemoInvoiceReading,
  facts: { number: string; seller: string; plan: string; today: string; servicePeriodMonth?: string },
): ReadPage {
  if (reading.outcome !== 'OK') return { marker: { outcome: reading.outcome }, rows: null };
  const days = readingDays(facts.today, facts.servicePeriodMonth);
  const issuedOn = fill(reading.issuedOn, days);
  const period = fill(reading.period, days);
  const rows: (readonly [string, string])[] = [
    ['Số hóa đơn', facts.number],
    ['Đơn vị bán hàng', facts.seller],
    ['Ngày phát hành', issuedOn],
    ['Kỳ dịch vụ', period],
    ['Gói', facts.plan],
    ['Số lượng', reading.quantity],
    ['Đơn giá', `${reading.unitPrice} ${reading.currency}`],
    ['Thành tiền chưa thuế', `${reading.amount} ${reading.currency}`],
    ...(reading.note ? ([['Ghi chú', reading.note]] as const) : []),
  ];
  const span = (text: string) => ({ text });
  const parsed = {
    sourceText: rows.map(([label, value]) => `${label}: ${value}`).join('\n'),
    textTruncated: false,
    pageCount: 1,
    header: {
      vendorInvoiceNumber: span(facts.number),
      issuedOn: span(issuedOn),
      sellerName: span(facts.seller),
      currency: span(reading.currency),
      subtotal: span(reading.amount),
      taxTotal: null,
      total: null,
    },
    lines: [
      {
        description: span(facts.plan),
        quantity: span(reading.quantity),
        unitPrice: span(reading.unitPrice),
        period: span(period),
        amount: span(reading.amount),
      },
    ],
  };

  return { marker: { outcome: 'OK', parsed }, rows };
}
