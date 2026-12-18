import type { InvoiceParsedV2 } from '../ai-service/ai-contract-v2.types';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import { numberPattern } from './invoice-money-role.policy';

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

export function hasMergedDescriptionColumns(
  raw: InvoiceParsedV2['lines'][number],
  sourceText: string,
): boolean {
  const rawDesc = raw.description?.text;
  if (!rawDesc) return false;
  if (/[|\t]/u.test(rawDesc)) return true;
  const desc = fold(rawDesc.trim(), true);
  const amountText = raw.amount?.text.trim();
  if (!desc || !amountText) return false;
  for (const sourceLine of sourceText.split(/\r?\n/u)) {
    const source = fold(sourceLine, true);
    const descStart = source.indexOf(desc);
    if (descStart < 0) continue;
    const amount = lastBefore(source, amountText, source.length, descStart);
    if (!amount) continue;
    const unitPrice = lastBefore(source, raw.unitPrice?.text.trim(), amount.index);
    const quantity = lastBefore(source, raw.quantity?.text.trim(), unitPrice?.index ?? amount.index);
    const descEnd = descStart + desc.length;
    return [amount, unitPrice, quantity].some(
      (match) => match !== undefined && descStart < match.index + match[0].length && match.index < descEnd,
    );
  }
  return false;
}
