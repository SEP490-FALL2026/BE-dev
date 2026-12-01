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
const duration = new RegExp(
  `(?<![\\p{L}\\p{N}])([0-9]+(?:[.,][0-9]+)?|${[...numbers.keys()].sort(longerFirst).join('|')})\\s+(${[...units.keys()].sort(longerFirst).join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
);
const ambiguous = /(?:\d\s*(?:[-–—]|to|or|đến|hoặc)|\b(?:about|around|at least)|khoảng|ước chừng|ít nhất)\s*$/iu;
const calendarDay = String.raw`(?:0?[1-9]|[12]\d|3[01])`;
const vietnameseMonth = String.raw`(?:tháng|thang)\s+(?:0?[1-9]|1[0-2])`;
const vietnameseYear = String.raw`(?:(?:năm|nam)\s+)?\d{4}|(?:năm|nam)\s+(?:nay|sau|tới|toi|trước|truoc|ngoái|ngoai)`;
const vietnameseDate = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?<!\d[.,])(?:(?:(?:ngày|ngay)\s+)?${calendarDay}\s+${vietnameseMonth}(?:\s+(?:${vietnameseYear}))?|${vietnameseMonth}\s+(?:${vietnameseYear}))(?![\p{L}\p{N}]|[.,]\d)`,
  'giu',
);

export function termRelationOf(reason: string, termMonths: number | null): TermRelation {
  if (termMonths === null) return silent;
  const durations = new Map<number, string>();
  const withoutDates = reason.replace(vietnameseDate, (date) => ' '.repeat(date.length));
  for (const match of withoutDates.matchAll(duration)) {
    if (ambiguous.test(withoutDates.slice(0, match.index))) return silent;
    const count = match[1].toLowerCase();
    const amount = numbers.get(count) ?? Number(count.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) return silent;
    const unit = units.get(match[2].toLowerCase());
    if (unit === undefined) return silent;
    const months = amount * unit;
    if (!durations.has(months)) durations.set(months, match[0]);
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
