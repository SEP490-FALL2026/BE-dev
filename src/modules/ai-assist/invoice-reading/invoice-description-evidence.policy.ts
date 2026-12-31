import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold, stripMarks } from '../invocation/text-fold.policy';
import { numberPattern } from './invoice-number.policy';

const INVOICE_UNIT_PHRASES = [
  'người dùng',
  'tháng',
  'năm',
  'gói',
  'bộ',
  'cái',
  'tài khoản',
  'giấy phép',
  'user',
  'users',
  'seat',
  'seats',
  'license',
  'licenses',
  'month',
  'months',
  'year',
  'years',
  'hr',
  'hrs',
].map((phrase) => fold(phrase, true).split(' '));

export function isInvoiceContentToken(token: string, currency: string | null, sourceLine: string): boolean {
  return (
    Boolean(token) &&
    !/^[\p{P}\p{S}]+$/u.test(token) &&
    (currency === null ||
      (/^[a-z]{3}$/u.test(token) &&
        !new RegExp(`(?<![\\p{L}\\p{N}_])${token.toUpperCase()}(?![\\p{L}\\p{N}_])`, 'u').test(sourceLine)))
  );
}

export function hasExtraDescriptionTokens(
  tokens: string[],
  quantityText: string | null,
  verifiedPeriodText: string | null,
  gap: string,
): boolean {
  const quantity = quantityText === null ? -1 : tokens.indexOf(fold(quantityText.trim(), true));
  const periodText = verifiedPeriodText === null ? '' : fold(verifiedPeriodText.trim(), true);
  const isPeriod = (remaining: string[]) =>
    remaining.length === 0 || (periodText !== '' && remaining.join(' ') === periodText && gap.includes(periodText));
  if (quantity >= 0) {
    const multiplication = quantity === tokens.length - 2 && tokens.at(-1) === 'x';
    tokens.splice(quantity, multiplication ? 2 : 1);
  }
  if (tokens.length > 0) {
    if (isPeriod(tokens)) return false;
    if (
      quantity >= 0 &&
      INVOICE_UNIT_PHRASES.some((phrase) =>
        [quantity - phrase.length, quantity].some(
          (start) =>
            start >= 0 &&
            phrase.every((word, offset) => {
              const token = tokens[start + offset] ?? '';
              return token === word || (stripMarks(token) === token && stripMarks(word) === token);
            }) &&
            isPeriod([...tokens.slice(0, start), ...tokens.slice(start + phrase.length)]),
        ),
      )
    )
      return false;
  }
  return tokens.length > 0;
}

const lastBefore = (source: string, text: string | undefined, limit: number, minIndex = 0) => {
  if (!text) return undefined;
  return [...source.matchAll(numberPattern(text))]
    .filter((match) => match.index >= minIndex && match.index + match[0].length <= limit)
    .at(-1);
};

const INVOICE_NUMBER_EXCLUDED = /^(?:mau so|ky hieu|ma tra cuu|serial|ma so thue|mst)(?=$|[\s:./#-])/u;
const INVOICE_NUMBER_LABELS = [
  'invoice number',
  'so hoa don',
  'hoa don so',
  'invoice no',
  'invoice #',
  'invoice#',
  'so (no.)',
  'so (no)',
  'so hd',
  'no.',
  'so',
] as const;

function stripInvoiceNumberPrefix(raw: string, folded: string): string {
  const matched = INVOICE_NUMBER_LABELS.find((label) => {
    if (!folded.startsWith(label)) return false;
    if (label.endsWith('#')) return true;
    const next = folded[label.length];
    return next === undefined || /[\s:.]/u.test(next);
  });
  if (!matched) return raw;
  for (let cut = 1; cut <= raw.length; cut += 1) {
    if (stripMarks(fold(raw.slice(0, cut), true)) === matched) {
      return raw
        .slice(cut)
        .replace(/^[\s:.]+/u, '')
        .trim();
    }
  }
  return raw;
}

const SPACED_INVOICE_NUMBER = /^[A-Z][A-Z0-9/-]{0,9} \d[\dA-Z/-]{2,}$/u;

export function verifyVendorInvoiceNumberText(rawValue: string): string | null {
  const raw = rawValue.trim().normalize('NFC');
  const folded = stripMarks(fold(raw, true));
  if (INVOICE_NUMBER_EXCLUDED.test(folded)) return null;
  const stripped = stripInvoiceNumberPrefix(raw, folded);
  if (!/\d/u.test(stripped)) return null;
  if (/[\s():]/u.test(stripped)) return SPACED_INVOICE_NUMBER.test(stripped) ? stripped : null;
  return stripped;
}

const INVOICE_NUMBER_LABEL_BEFORE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${INVOICE_NUMBER_LABELS.map(
    (label) => `${escapeRegExp(label)}${label.endsWith('#') ? '[\\s:.]*' : '[\\s:.]+'}`,
  ).join('|')})`,
  'gu',
);

export function hasInvoiceNumberLabelBefore(sourceText: string, value: string): boolean {
  const needle = stripMarks(fold(value, true)).trim();
  if (!needle) return false;
  const suffix = escapeRegExp(needle);
  const pattern = new RegExp(`${INVOICE_NUMBER_LABEL_BEFORE_RE.source}${suffix}(?![\\p{L}\\p{N}])`, 'u');
  return sourceText.split(/\r?\n/u).some((line) => pattern.test(stripMarks(fold(line, true))));
}

const contentTokens = (
  text: string,
  sourceLine: string,
  currencyOf: (v: string, s: string) => string | null,
): string[] =>
  text
    .trim()
    .split(/\s+/u)
    .filter((token) => isInvoiceContentToken(token, currencyOf(token, ''), sourceLine));

function firstLineMoney(
  line: InvoiceParsedV2['lines'][number],
  sourceLine: string,
  after: number,
  currencyOf: (v: string, s: string) => string | null,
): number | undefined {
  const source = fold(sourceLine, true);
  const matches = (span: { text: string } | null) =>
    span?.text.trim()
      ? [...source.matchAll(numberPattern(span.text.trim()))].filter((match) => match.index >= after)
      : [];
  const amounts = matches(line.amount);
  const prices = matches(line.unitPrice);
  for (const amount of [...amounts].reverse()) {
    const price = prices.filter((match) => match.index + match[0].length <= amount.index).at(-1);
    if (
      price &&
      contentTokens(source.slice(price.index + price[0].length, amount.index), sourceLine, currencyOf).every(
        (token) => currencyOf(token, '') !== null,
      )
    )
      return price.index;
  }
  // shortcut: one money column cannot disambiguate numeric names; upgrade with reliable column coordinates.
  return amounts[0]?.index ?? prices[0]?.index;
}

export function truncatedDescription(
  line: InvoiceParsedV2['lines'][number],
  sourceText: string,
  period: { status: string },
  currencyOf: (v: string, s: string) => string | null,
): boolean {
  if (!line.description) return false;
  const description = fold(line.description.text.trim(), true);
  if (!description) return false;
  const quantityText = line.quantity?.text ?? null;
  const periodText = period.status === 'VERIFIED' ? (line.period?.text ?? null) : null;
  return sourceText.split(/\r?\n/u).some((sourceLine) => {
    const source = fold(sourceLine, true);
    const start = source.indexOf(description);
    if (start < 0) return false;
    const end = start + description.length;
    const firstMoney = firstLineMoney(line, sourceLine, end, currencyOf);
    if (firstMoney === undefined) return false;
    if (/[\p{L}\p{N}_]/u.test(source[start - 1] ?? '') || /[\p{L}\p{N}_]/u.test(source[end] ?? '')) return true;
    const gap = source.slice(end, firstMoney);
    return hasExtraDescriptionTokens(contentTokens(gap, sourceLine, currencyOf), quantityText, periodText, gap);
  });
}

function lineOverlapsNumericColumn(
  sourceLine: string,
  desc: string,
  amountText: string,
  raw: InvoiceParsedV2['lines'][number],
): boolean | null {
  const source = fold(sourceLine, true);
  const descStart = source.indexOf(desc);
  if (descStart < 0) return null;
  const amount = lastBefore(source, amountText, source.length, descStart);
  if (!amount) return null;
  const unitPrice = lastBefore(source, raw.unitPrice?.text.trim(), amount.index);
  const quantity = lastBefore(source, raw.quantity?.text.trim(), unitPrice?.index ?? amount.index);
  const descEnd = descStart + desc.length;
  return [amount, unitPrice, quantity].some(
    (match) => match !== undefined && descStart < match.index + match[0].length && match.index < descEnd,
  );
}

export function hasMergedDescriptionColumns(raw: InvoiceParsedV2['lines'][number], sourceText: string): boolean {
  const rawDesc = raw.description?.text;
  if (!rawDesc) return false;
  if (/[|\t]/u.test(rawDesc)) return true;
  const desc = fold(rawDesc.trim(), true);
  const amountText = raw.amount?.text.trim();
  if (!desc || !amountText) return false;
  for (const sourceLine of sourceText.split(/\r?\n/u)) {
    const overlap = lineOverlapsNumericColumn(sourceLine, desc, amountText, raw);
    if (overlap !== null) return overlap;
  }
  return false;
}
