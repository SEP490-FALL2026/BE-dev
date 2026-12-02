import type { ParsedVcbRates } from './vcb-json-parser.policy';

const RATE_NUMBER = /^\d{1,7}(?:\.\d{1,4})?$/;
const DATE_TIME_TAG =
  /<DateTime>\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s+(AM|PM)\s*<\/DateTime>/i;
const EXRATE_TAG = /<Exrate\s+[^>]*?\/>/g;
const CURRENCY_ATTR = /\bCurrencyCode="([A-Za-z]{3})"/;
const SELL_ATTR = /\bSell="([0-9,.-]+)"/;

function parseXmlDate(raw: string): string {
  const dtMatch = DATE_TIME_TAG.exec(raw);
  if (!dtMatch) throw new Error('Missing or invalid VCB XML <DateTime>');
  const month = Number(dtMatch[1]);
  const day = Number(dtMatch[2]);
  const year = Number(dtMatch[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    throw new Error(`Invalid VCB XML date ${month}/${day}/${year}`);
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseExrateTag(tag: string): { currency: string; sell: string } | null {
  const currency = CURRENCY_ATTR.exec(tag)?.[1]?.toUpperCase();
  const sellRaw = SELL_ATTR.exec(tag)?.[1];
  if (!currency || !sellRaw || currency === 'VND') return null;
  const sell = sellRaw.replaceAll(',', '').trim();
  if (!RATE_NUMBER.test(sell) || Number(sell) <= 0) return null;
  return { currency, sell };
}

/**
 * Parses VCB XML without an XML/DTD parser (rejecting <!DOCTYPE / <!ENTITY outright).
 * DateTime is US format `M/d/yyyy h:mm:ss tt` (SPEC §3.6(2), R3-M3).
 */
export function parseVcbXml(raw: string): ParsedVcbRates {
  if (/<!(?:DOCTYPE|ENTITY)/i.test(raw)) {
    throw new Error('XML DTD/entity declarations are forbidden');
  }
  const rateDate = parseXmlDate(raw);
  const rates: Array<{ currency: string; sell: string }> = [];
  for (const tag of raw.match(EXRATE_TAG) ?? []) {
    const parsed = parseExrateTag(tag);
    if (parsed) rates.push(parsed);
  }
  return { rateDate, rates };
}
