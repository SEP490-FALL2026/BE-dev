import { isUnaccented } from '../invocation/text-fold.policy';
import type { AnalysisFacts } from './analysis-facts.types';

export type TermRelation = { relation: 'SILENT' | 'CONSISTENT' | 'CONTRADICTS'; quote: string | null };
const silent: TermRelation = { relation: 'SILENT', quote: null };
const termRatio = 2;
const minimumDifferenceInMonths = 1;

const numbers = new Map<string, number>();
const numberWords = [
  'one|a|an|một|mot',
  'two|hai',
  'three',
  'four|bốn|bon',
  'five|năm',
  'six|sáu',
  'seven|bảy',
  'eight|tám',
  'nine|chín|chin',
  'ten|mười|muoi',
  'eleven|mười một|muoi mot',
  'twelve|mười hai|muoi hai',
];
for (const [index, words] of numberWords.entries()) {
  for (const word of words.split('|')) numbers.set(word, index + 1);
}
for (const word of ['half', 'half a', 'half an', 'nửa', 'nua']) numbers.set(word, 0.5);

const units = new Map<string, number>();
for (const [months, words] of [
  [1 / 30, 'day|days|ngày|ngay'],
  [7 / 30, 'week|weeks|tuần|tuan'],
  [1, 'month|months|tháng|thang'],
  [3, 'quarter|quarters|quý|quy'],
  [12, 'year|years|năm|nam'],
] as const) {
  for (const word of words.split('|')) units.set(word, months);
}
const longerFirst = (left: string, right: string) => right.length - left.length;
const unitPattern = [...units.keys()].sort(longerFirst).join('|');
const durationCore = `([0-9]+(?:[.,][0-9]+)?|${[...numbers.keys()].sort(longerFirst).join('|')})\\s+(${unitPattern})`;
const duration = new RegExp(`(?<![\\p{L}\\p{N}])${durationCore}(?![\\p{L}\\p{N}])`, 'giu');
const ambiguous = /(?:\d\s*(?:[-–—]|to|or|đến|hoặc)|\b(?:at least)|ít nhất)\s*$/iu;
const approximate = /(?<!\p{L})(?:about|around|khoảng|khoang|ước chừng)\s*$/iu;

function durationScale(months: number): 'days-or-weeks' | 'months' | 'years' {
  if (months < 1) return 'days-or-weeks';
  return months < 12 ? 'months' : 'years';
}
const calendarDay = String.raw`(?:0?[1-9]|[12]\d|3[01])`;
const vietnameseMonth = String.raw`(?:tháng|thang)\s+(?:0?[1-9]|1[0-2])`;
const vietnameseYear = String.raw`(?:(?:năm|nam)\s+)?\d{4}|(?:năm|nam)\s+(?:nay|sau|tới|toi|trước|truoc|ngoái|ngoai)`;
const vietnameseDate = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?<!\d[.,])(?:(?:(?:ngày|ngay)\s+)?${calendarDay}\s+${vietnameseMonth}(?:\s+(?:${vietnameseYear}))?|${vietnameseMonth}\s+(?:${vietnameseYear}))(?![\p{L}\p{N}]|[.,]\d)`,
  'giu',
);
const frequencyOf = (count: string, times: string) => {
  const before = `(?:once|twice|times|every|each|per|mỗi|${times === 'lan' ? `(?:${count})\\s+lan` : 'lần'})`;
  const after = `(?:\\s+(?:${count})\\s+${times}|\\s*\\/\\s*${times})`;
  return new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${before}\\s+${durationCore}|${durationCore}${after})(?![\\p{L}\\p{N}])`,
    'giu',
  );
};
const frequencyAccented = frequencyOf('[0-9]+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười', 'lần');
const frequencyPlain = frequencyOf('[0-9]+|mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi', 'lan');
const mask = (value: string) => ' '.repeat(value.length);
// Số đơn vị trên một đơn vị lớn hơn (3 ngày/tuần) là tần suất; đơn vị sau không lớn hơn, hoặc có số theo sau (năm 2027), thì không phải.
const unitPerUnit = new RegExp(
  `(?<![\\p{L}\\p{N}])${durationCore}(?:\\s*\\/\\s*|\\s+(?:mỗi|moi|một|mot|per|a|each|every)\\s+)(${unitPattern})(?![\\p{L}\\p{N}])(?!\\s*\\d)`,
  'giu',
);

function maskUnitPerUnit(value: string, _count: string, small: string, large: string): string {
  const smallMonths = units.get(small.toLowerCase());
  const largeMonths = units.get(large.toLowerCase());
  return smallMonths !== undefined && largeMonths !== undefined && smallMonths < largeMonths ? mask(value) : value;
}

function monthsOf(match: RegExpMatchArray): number | null {
  const count = match[1].toLowerCase();
  const amount = numbers.get(count) ?? Number(count.replace(',', '.'));
  const unit = units.get(match[2].toLowerCase());
  return Number.isFinite(amount) && amount > 0 && unit !== undefined ? amount * unit : null;
}

function quoteOf(prefix: string, duration: string, months: number, requested: number): string | null {
  if (ambiguous.test(prefix)) return null;
  const qualifier = prefix.match(approximate)?.[0];
  if (qualifier && durationScale(months) === durationScale(requested)) return null;
  return (qualifier ?? '') + duration;
}

export function termRelationOf(reason: string, termMonths: number | null): TermRelation {
  if (termMonths === null) return silent;
  const durations = new Map<number, string>();
  const masked = reason
    .replace(vietnameseDate, mask)
    .replace(unitPerUnit, maskUnitPerUnit)
    .replace(isUnaccented(reason) ? frequencyPlain : frequencyAccented, mask);
  for (const match of masked.matchAll(duration)) {
    const months = monthsOf(match);
    if (months === null) return silent;
    const quote = quoteOf(masked.slice(0, match.index), match[0], months, termMonths);
    if (quote === null) return silent;
    if (!durations.has(months)) durations.set(months, quote);
  }
  if (durations.size !== 1) return silent;
  const [[months, quote]] = durations;
  return {
    relation:
      termMonths > months * termRatio && termMonths - months >= minimumDifferenceInMonths
        ? 'CONTRADICTS'
        : 'CONSISTENT',
    quote,
  };
}

export function termReadingOf(source: AnalysisFacts): TermRelation | null {
  const term = source.facts.find((fact) => fact.code === 'TERM');
  return term ? termRelationOf(source.businessReason, typeof term.value === 'number' ? term.value : null) : null;
}
