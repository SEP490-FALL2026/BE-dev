import { PDFDocument } from 'pdf-lib';
import {
  decodeSimInvoiceMarker,
  encodeSimInvoiceMarker,
  SIM_INVOICE_MARKER_PREFIX,
  withSimInvoiceMarker,
} from './simulated-invoice-marker';

describe('simulated invoice PDF marker', () => {
  const payload = { outcome: 'OK', parsed: { sellerName: 'Công ty mẫu' } } as const;

  it('round-trips through the literal Keywords entry of a PDF', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage();
    withSimInvoiceMarker(doc, payload);

    const bytes = await doc.save({ useObjectStreams: false });
    expect(Buffer.from(bytes).includes(Buffer.from(encodeSimInvoiceMarker(payload)))).toBe(true);
    expect(decodeSimInvoiceMarker(bytes)).toEqual(payload);
  });

  it('cannot scan the hex-encoded Keywords produced by setKeywords', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.setKeywords([encodeSimInvoiceMarker(payload)]);

    expect(decodeSimInvoiceMarker(await doc.save({ useObjectStreams: false }))).toBeNull();
  });

  it.each(['', 'not-json', Buffer.from('{"outcome":"OK"}').toString('base64url')])(
    'ignores invalid payload %s',
    (suffix) => {
      expect(decodeSimInvoiceMarker(Buffer.from(`${SIM_INVOICE_MARKER_PREFIX}${suffix}`))).toBeNull();
    },
  );
});
