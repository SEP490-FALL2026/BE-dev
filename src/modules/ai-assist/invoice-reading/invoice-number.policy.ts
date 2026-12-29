import { Prisma } from '../../../generated/prisma/client';

export type InvoiceLocale = 'vi' | 'en';

export function stripSign(raw: string): { unsigned: string; negative: boolean } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    return { unsigned: trimmed.slice(1, -1).trim(), negative: true };
  }
  if (trimmed.startsWith('-') || trimmed.startsWith('−')) {
    return { unsigned: trimmed.slice(1).trim(), negative: true };
  }
  return { unsigned: trimmed, negative: false };
}

export function numberOf(value: string, locale: InvoiceLocale, allowNegative: boolean): string | null {
  const { unsigned, negative } = stripSign(value);
  if (negative && !allowNegative) return null;
  const compact = unsigned.replace(/[\u00a0\u202f]/gu, ' ');
  const match = /^(\d{1,3})([., ])(\d{3})$/u.exec(compact);
  if (match && match[2] !== ' ') return null;
  const english = /^(?:\d+|\d{1,3}(?:[, ]\d{3})+)(?:\.\d+)?$/u;
  const vietnamese = /^(?:\d+|\d{1,3}(?:[. ]\d{3})+)(?:,\d+)?$/u;
  const grammar = locale === 'vi' ? vietnamese : english;
  if (!grammar.test(compact)) return null;
  const canonical = locale === 'vi' ? compact.replace(/[. ]/gu, '').replace(',', '.') : compact.replace(/[, ]/gu, '');
  const decimal = new Prisma.Decimal(canonical);
  return (negative ? decimal.negated() : decimal).toFixed();
}

export function vndGroupedNumberOf(value: string, sep: '.' | ',', allowNegative: boolean): string | null {
  const { unsigned, negative } = stripSign(value);
  if (negative && !allowNegative) return null;
  const pattern = sep === '.' ? /^\d{1,3}(?:\.\d{3})+$/u : /^\d{1,3}(?:,\d{3})+$/u;
  if (!pattern.test(unsigned)) return null;
  const decimal = new Prisma.Decimal(unsigned.replaceAll(sep, ''));
  return (negative ? decimal.negated() : decimal).toFixed();
}
