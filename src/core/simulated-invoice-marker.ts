import { PDFDict, type PDFDocument, PDFName, PDFString } from 'pdf-lib';

export const SIM_INVOICE_MARKER_PREFIX = 'SLM-SIM-INVOICE:v1:';

export type SimInvoicePayload =
  { outcome: 'OK'; parsed: unknown } | { outcome: 'UNAVAILABLE' } | { outcome: 'UNREADABLE' };

export function encodeSimInvoiceMarker(payload: SimInvoicePayload): string {
  return SIM_INVOICE_MARKER_PREFIX + Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

/** Write an ASCII literal in the Info dictionary. Save with `useObjectStreams: false` for byte scanning. */
export function withSimInvoiceMarker(doc: PDFDocument, payload: SimInvoicePayload): void {
  // pdf-lib keeps getInfoDict private. Use its public context to address the same Info dictionary.
  const { context } = doc;
  let info = context.lookupMaybe(context.trailerInfo.Info, PDFDict);
  if (!info) {
    info = context.obj({});
    context.trailerInfo.Info = context.register(info);
  }
  info.set(PDFName.of('Keywords'), PDFString.of(encodeSimInvoiceMarker(payload)));
}

export function decodeSimInvoiceMarker(bytes: Uint8Array): SimInvoicePayload | null {
  const contents = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('latin1');
  const suffix = contents.indexOf(SIM_INVOICE_MARKER_PREFIX);
  if (suffix === -1) return null;
  const encoded = /^[A-Za-z0-9_-]+/u.exec(contents.slice(suffix + SIM_INVOICE_MARKER_PREFIX.length))?.[0];
  if (!encoded) return null;

  try {
    const value: unknown = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (typeof value !== 'object' || value === null || !('outcome' in value)) return null;
    if (value.outcome === 'OK' && 'parsed' in value) return { outcome: value.outcome, parsed: value.parsed };
    if (value.outcome === 'UNAVAILABLE' || value.outcome === 'UNREADABLE') return { outcome: value.outcome };
    return null;
  } catch {
    return null;
  }
}
