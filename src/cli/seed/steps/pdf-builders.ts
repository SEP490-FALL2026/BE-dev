import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb } from 'pdf-lib';
import { withSimInvoiceMarker, type SimInvoicePayload } from '../../../core/simulated-invoice-marker';
import type { BuiltFile } from './file-builders';

/** Fictitious Vietnamese software reseller used on all demo VAT invoices (never impersonates the vendor). */
export const DEMO_RESELLER = {
  name: 'Công ty TNHH Nova Việt (giả định, dữ liệu demo)',
  taxCode: '0109998881',
  address: 'Tầng 8, Tòa nhà Demo Nova, 123 Đường Giải Phóng, Hai Bà Trưng, Hà Nội',
} as const;

/** Fictitious unrelated seller used to demonstrate the SELLER_NAME_DIFFERS warning (invalid check-digit tax code). */
export const UNRELATED_DEMO_SELLER = {
  name: 'Công ty TNHH Thương mại Bình Minh (giả định, dữ liệu demo)',
  taxCode: '0109998873',
  address: 'Số 5, Phố Demo Bình Minh, Long Biên, Hà Nội',
} as const;

/** Standard Nova Việt reseller line naming the vendor so both simulated and model AI match the vendor name (SPEC A13). */
export function demoSellerName(vendorName: string): string {
  return `Công ty TNHH Nova Việt, đại lý ${vendorName} (giả định, dữ liệu demo)`;
}

export const DEMO_BUYER = {
  name: 'Công ty Cổ phần Công nghệ Sao Việt',
  taxCode: '0108887772',
  address: 'Tầng 12, Tòa nhà Sao Việt, Cầu Giấy, Hà Nội',
} as const;

/**
 * The PDFs the seed uploads (SPEC S23 section 4, decision Q-D): one A4 page each, written in Vietnamese with Noto Sans embedded, so the file the FE
 * opens shows the number, the amount and the names of the step that attached it. `lines` is the text that was drawn: the font is embedded as glyph
 * codes, so a test reads `lines`, never the bytes.
 */
export interface BuiltPdf extends BuiltFile {
  lines: string[];
}

/** From `steps/` and from `dist/cli/seed/steps/` alike, the font is one folder up and into `assets`. */
const FONT_PATH = join(__dirname, '../assets/fonts/NotoSans-Regular.ttf');
let fontBytes: Buffer | undefined;

const PAGE = { width: 595, height: 842, margin: 48 };
const BODY_SIZE = 10;
const HEADING_SIZE = 15;
const LINE_HEIGHT = 17;

/** `2000000` → `2.000.000`: the groups of thousands of the amounts the FE shows. */
export const grouped = (amount: string | number): string => String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function decodePdfStream(raw: Buffer): string {
  try {
    return inflateSync(raw).toString('latin1');
  } catch {
    return raw.toString('latin1');
  }
}

function decodeUtf16Hex(hex: string): string {
  let chars = '';
  for (let i = 0; i < hex.length; i += 4) chars += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
  return chars;
}

function parseToUnicodeCMap(decoded: string, toUnicode: Map<string, string>): void {
  for (const blk of decoded.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of blk[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      toUnicode.set(m[1].toUpperCase(), decodeUtf16Hex(m[2]));
    }
  }
  for (const blk of decoded.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of blk[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const start = parseInt(m[1], 16);
      const end = parseInt(m[2], 16);
      let code = parseInt(m[3], 16);
      const width = m[1].length;
      for (let gid = start; gid <= end; gid++, code++) {
        toUnicode.set(gid.toString(16).toUpperCase().padStart(width, '0'), String.fromCharCode(code));
      }
    }
  }
}

function extractTextOperators(content: string, decodeHex: (hex: string) => string): string[] {
  const lines: string[] = [];
  for (const m of content.matchAll(/<([0-9A-Fa-f]+)>\s*Tj|\(([^)]*)\)\s*Tj|\[([^\]]*)\]\s*TJ/g)) {
    if (m[1]) lines.push(decodeHex(m[1]));
    else if (m[2] !== undefined) lines.push(m[2]);
    else if (m[3]) {
      let part = '';
      for (const item of m[3].matchAll(/<([0-9A-Fa-f]+)>|\(([^)]*)\)/g)) {
        part += item[1] ? decodeHex(item[1]) : (item[2] ?? '');
      }
      lines.push(part);
    }
  }
  return lines;
}

/** Splits raw PDF stream payloads using the stream dictionary's direct `/Length`, falling back to `endstream` search. */
function readPdfStreams(buf: Buffer, latin1: string): Buffer[] {
  const out: Buffer[] = [];
  const opener = /\bstream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(latin1)) !== null) {
    const start = match.index + match[0].length;
    const dictEnd = latin1.lastIndexOf('>>', match.index);
    const dictStart = dictEnd >= 0 ? latin1.lastIndexOf('<<', dictEnd) : -1;
    const lenMatch =
      dictStart >= 0 ? /\/Length\s+(\d+)(?!\s+\d+\s+R)\b/.exec(latin1.slice(dictStart, dictEnd + 2)) : null;
    if (lenMatch) {
      const end = start + Number(lenMatch[1]);
      if (end <= buf.length) {
        out.push(buf.subarray(start, end));
        opener.lastIndex = end;
        continue;
      }
    }
    const endIdx = latin1.indexOf('endstream', start);
    if (endIdx < 0) break;
    out.push(Buffer.from(latin1.slice(start, endIdx).replace(/\r?\n$/, ''), 'latin1'));
    opener.lastIndex = endIdx + 'endstream'.length;
  }
  return out;
}

/** Extracts the Unicode text layer from a PDF buffer by decoding its `/ToUnicode` CMap and `Tj`/`TJ` operators. */
export function extractPdfText(bytes: Uint8Array): string {
  const buf = Buffer.from(bytes);
  const latin1 = buf.toString('latin1');
  const toUnicode = new Map<string, string>();
  const streams: string[] = [];
  for (const raw of readPdfStreams(buf, latin1)) {
    const decoded = decodePdfStream(raw);
    if (decoded.includes('begincmap')) {
      parseToUnicodeCMap(decoded, toUnicode);
    } else if (decoded.includes('BT') && (decoded.includes('Tj') || decoded.includes('TJ'))) {
      streams.push(decoded);
    }
  }
  const decodeHex = (hex: string): string => {
    const upper = hex.toUpperCase();
    let out = '';
    for (let i = 0; i < upper.length; i += 4) out += toUnicode.get(upper.slice(i, i + 4)) ?? '';
    return out;
  };
  return streams.flatMap((content) => extractTextOperators(content, decodeHex)).join('\n');
}

interface Sheet {
  /** The number of the document: the title in the file's properties. */
  number: string;
  fileName: string;
  heading: string;
  rows: readonly (readonly [label: string, value: string])[];
  footer: string;
  /** The day of the document (`YYYY-MM-DD`), its creation date in the file's properties. */
  date: string;
  /** What the simulated reader of invoices finds: written in the Info dictionary as an ASCII literal (`withSimInvoiceMarker`). */
  marker?: SimInvoicePayload;
}

type Font = Awaited<ReturnType<PDFDocument['embedFont']>>;

/** Breaks a text into lines no wider than `maxWidth`, at spaces (a word wider than the line stays on one). */
function wrap(text: string, font: Font, maxWidth: number): string[] {
  const out: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const next = current === '' ? word : `${current} ${word}`;
    if (current !== '' && font.widthOfTextAtSize(next, BODY_SIZE) > maxWidth) {
      out.push(current);
      current = word;
    } else current = next;
  }
  out.push(current);

  return out;
}

async function render(sheet: Sheet): Promise<BuiltPdf> {
  fontBytes ??= readFileSync(FONT_PATH);
  const document = await PDFDocument.create({ updateMetadata: false });
  document.registerFontkit(fontkit);
  // No `ccmp`: composing the vowels with a dot below (ạ ẹ ị ọ ụ ỵ) from a base and a mark leaves the mark without a Unicode value in the file,
  // so copying or searching the text would give `tri` for "trị". The precomposed glyphs of Noto Sans draw them the same.
  const font = await document.embedFont(fontBytes, { subset: true, features: { ccmp: false } });
  document.setTitle(sheet.number);
  document.setProducer('SaaS-Sentry demo dataset');
  document.setCreator('SaaS-Sentry seed');
  document.setCreationDate(new Date(`${sheet.date}T00:00:00Z`));
  document.setModificationDate(new Date(`${sheet.date}T00:00:00Z`));
  const page = document.addPage([PAGE.width, PAGE.height]);
  const width = PAGE.width - 2 * PAGE.margin;
  const lines: string[] = [sheet.heading];
  let y = PAGE.height - PAGE.margin;
  const draw = (text: string, size: number) => {
    page.drawText(text, { x: PAGE.margin, y, size, font, color: rgb(0.1, 0.1, 0.1) });
    y -= size === HEADING_SIZE ? LINE_HEIGHT + 14 : LINE_HEIGHT;
  };
  draw(sheet.heading, HEADING_SIZE);
  for (const [label, value] of sheet.rows) {
    for (const part of wrap(`${label}: ${value}`, font, width)) {
      lines.push(part);
      draw(part, BODY_SIZE);
    }
  }
  y -= LINE_HEIGHT;
  for (const part of wrap(sheet.footer, font, width)) {
    lines.push(part);
    draw(part, BODY_SIZE);
  }
  if (sheet.marker) withSimInvoiceMarker(document, sheet.marker);
  // Plain objects: the marker is found by scanning the bytes of the file.
  const bytes = await document.save({ useObjectStreams: false });

  return { fileName: sheet.fileName, contentType: 'application/pdf', bytes, lines };
}

const DEMO_NOTE = 'Chứng từ mô phỏng của bộ dữ liệu demo, không có giá trị pháp lý.';

export interface ContractSpec {
  number: string;
  name: string;
  vendor: string;
  effectiveFrom: string;
  effectiveTo: string;
}

/** A contract: its number, name, vendor and the days it is in force. */
export function contractPdf(spec: ContractSpec): Promise<BuiltPdf> {
  return render({
    date: spec.effectiveFrom,
    number: spec.number,
    fileName: `${spec.number}.pdf`,
    heading: `Hợp đồng ${spec.number}`,
    rows: [
      ['Số hợp đồng', spec.number],
      ['Tên hợp đồng', spec.name],
      ['Nhà cung cấp', spec.vendor],
      ['Hiệu lực từ', spec.effectiveFrom],
      ['Hiệu lực đến', spec.effectiveTo],
    ],
    footer: DEMO_NOTE,
  });
}

export interface InvoiceLineItem {
  description: string;
  period: string;
  quantity: number;
  /** Whole VND (or original currency if `currency` is set). */
  unitPrice: string;
  amount: string;
}

export interface InvoiceSpec {
  vendorInvoiceNumber: string;
  vendorName: string;
  /** Product and plan display name shown in the item table. */
  productName?: string;
  issuedOn: string;
  servicePeriodMonth: string;
  quantity: number;
  /** VND, whole (or original currency if `currency` is set). */
  unitPrice: string;
  netAmount: string;
  /** Optional multi-line items (e.g. Claude Team Standard + Premium on one invoice). */
  items?: readonly InvoiceLineItem[];
  /** VAT rate percent shown on the VAT invoice (default 10). */
  vatPercent?: number;
  /** Currency label for the table (default `VND`). */
  currency?: string;
  /** Optional seller override (defaults to Nova Việt naming `demoSellerName(vendorName)`). */
  seller?: { name: string; taxCode: string; address: string };
  /** What the simulated reader finds, and any extra rows the simulated reader checks. */
  marker?: SimInvoicePayload;
  pageRows?: readonly (readonly [label: string, value: string])[] | null;
}

const formatAmount = (amount: string | number, currency: string): string =>
  currency === 'VND' ? `${grouped(amount)} VND` : `${amount} ${currency}`;

function taxTotals(netAmount: string, vatPercent: number, currency: string): { vat: string; grand: string } {
  const netNumeric = Number(currency === 'VND' ? String(netAmount).replace(/\./g, '') : String(netAmount));
  if (!Number.isFinite(netNumeric)) return { vat: '0', grand: '0' };
  if (currency === 'VND') {
    const vat = Math.round((netNumeric * vatPercent) / 100);
    return { vat: String(vat), grand: String(netNumeric + vat) };
  }
  const netCents = Math.round(netNumeric * 100);
  const vatCents = Math.round((netCents * vatPercent) / 100);
  return { vat: (vatCents / 100).toFixed(2), grand: ((netCents + vatCents) / 100).toFixed(2) };
}

/** A Vietnamese VAT purchase invoice issued by the fictitious reseller with intact Unicode text layer. */
export function invoicePdf(spec: InvoiceSpec): Promise<BuiltPdf> {
  const currency = spec.currency ?? 'VND';
  const vatPercent = spec.vatPercent ?? 10;
  const { vat: vatAmount, grand: grandTotal } = taxTotals(spec.netAmount, vatPercent, currency);
  const productLabel = spec.productName ?? spec.vendorName;
  const items: readonly InvoiceLineItem[] =
    spec.items && spec.items.length > 0
      ? spec.items
      : [
          {
            description: productLabel,
            period: spec.servicePeriodMonth,
            quantity: spec.quantity,
            unitPrice: spec.unitPrice,
            amount: spec.netAmount,
          },
        ];
  const itemRows: (readonly [string, string])[] = items.map((item, idx) => [
    `Dòng ${idx + 1}`,
    `${item.description} (Kỳ ${item.period}) | SL: ${item.quantity} | Đơn giá: ${formatAmount(item.unitPrice, currency)} | Thành tiền: ${formatAmount(item.amount, currency)}`,
  ]);
  const noteRow = spec.pageRows?.find(([label]) => label === 'Ghi chú');
  const seller = spec.seller ?? {
    name: demoSellerName(spec.vendorName),
    taxCode: DEMO_RESELLER.taxCode,
    address: DEMO_RESELLER.address,
  };
  const serial = `1C${spec.issuedOn.slice(2, 4)}TNV`;

  return render({
    date: spec.issuedOn,
    number: spec.vendorInvoiceNumber,
    fileName: `${spec.vendorInvoiceNumber}.pdf`,
    heading: `Hóa đơn giá trị gia tăng — ${spec.vendorInvoiceNumber}`,
    ...(spec.marker ? { marker: spec.marker } : {}),
    rows: [
      ['Ký hiệu / Số hóa đơn', `${serial} · ${spec.vendorInvoiceNumber}`],
      ['Ngày phát hành', spec.issuedOn],
      ['Đơn vị bán hàng', seller.name],
      ['Mã số thuế (Bên bán)', seller.taxCode],
      ['Địa chỉ (Bên bán)', seller.address],
      ['Đơn vị mua hàng', DEMO_BUYER.name],
      ['Mã số thuế (Bên mua)', DEMO_BUYER.taxCode],
      ['Địa chỉ (Bên mua)', DEMO_BUYER.address],
      ['Kỳ dịch vụ', spec.servicePeriodMonth],
      ['Hãng phần mềm gốc', spec.vendorName],
      ...itemRows,
      ['Tổng số lượng', String(spec.quantity)],
      ['Cộng tiền hàng', formatAmount(spec.netAmount, currency)],
      [`Thuế GTGT (${vatPercent}%)`, formatAmount(vatAmount, currency)],
      ['Tổng cộng tiền thanh toán', formatAmount(grandTotal, currency)],
      ...(noteRow ? [noteRow] : []),
    ],
    footer: `${DEMO_NOTE} Bên bán là nhà phân phối giả định (dữ liệu demo), không đại diện cho hãng sản xuất.`,
  });
}

export interface SignatureSpec {
  assetCode: string;
  holder: string;
  noticeVersion: string;
  signedOn: string;
}

/** `BM-06`, the record a person signs when a device they hold is monitored: the device, the holder and the version of the notice. */
export function signaturePdf(spec: SignatureSpec): Promise<BuiltPdf> {
  return render({
    date: spec.signedOn,
    number: spec.assetCode,
    fileName: `BM-06-${spec.assetCode}.pdf`,
    heading: `BM-06 Bản ký xác nhận thông báo giám sát — ${spec.assetCode}`,
    rows: [
      ['Mã máy', spec.assetCode],
      ['Người giữ máy', spec.holder],
      ['Phiên bản thông báo', spec.noticeVersion],
      ['Ngày ký', spec.signedOn],
    ],
    footer: DEMO_NOTE,
  });
}

export interface EvidencePdfSpec {
  marker: string;
  key: string;
  title: string;
  detail: string;
  on: string;
}

export function evidencePdf(spec: EvidencePdfSpec): Promise<BuiltPdf> {
  return render({
    date: spec.on,
    number: spec.key,
    fileName: (spec.marker + '-' + spec.key).replace(/[^a-zA-Z0-9_-]+/g, '-') + '.pdf',
    heading: spec.title,
    rows: [
      ['Ngày ghi nhận', spec.on],
      ['Nội dung', spec.detail],
    ],
    footer: DEMO_NOTE,
  });
}
