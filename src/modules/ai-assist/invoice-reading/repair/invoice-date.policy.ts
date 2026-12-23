import { fold, stripMarks } from '../../invocation/text-fold.policy';

const monthNames = 'january february march april may june july august september october november december'.split(' ');
const monthByName = new Map(
  monthNames.flatMap((month, index) => [
    [month, String(index + 1)],
    [month.slice(0, 3), String(index + 1)],
  ]),
);
monthByName.set('sept', '9');

export function strictDate(year: string, month: string, day: string): string | null {
  const value = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

export function namedDateOf(value: string): string | null {
  const normalized = stripMarks(fold(value, true));
  const vietnamese = /^(?:ngay )?(\d{1,2}) thang (\d{1,2})(?: nam |, )(\d{4})$/u.exec(normalized);
  if (vietnamese) return strictDate(vietnamese[3], vietnamese[2], vietnamese[1]);
  const english = /^(?:(\d{1,2}) ([a-z]+) |([a-z]+) (\d{1,2}),? )(\d{4})$/u.exec(normalized);
  if (!english) return null;
  const month = monthByName.get(english[2] ?? english[3]);
  return month ? strictDate(english[5], month, english[1] ?? english[4]) : null;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

export function hasDateSpan(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}])(?<![\\p{L}\\p{M}\\p{N}][-/.])${escapeRegExp(needle)}(?![\\p{L}\\p{M}\\p{N}])(?![-/.][\\p{L}\\p{M}\\p{N}])`,
    'u',
  ).test(haystack);
}

export function dateOf(value: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (iso) return strictDate(iso[1], iso[2], iso[3]);
  const local = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/u.exec(value);
  if (!local) return namedDateOf(value);
  const left = strictDate(local[4], local[1], local[3]);
  const right = strictDate(local[4], local[3], local[1]);
  return left && right && left !== right ? null : (left ?? right);
}

export function dayFirstDateOf(value: string): string | null {
  const local = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/u.exec(value);
  return local ? strictDate(local[4], local[3], local[1]) : null;
}

function numericRangeMonthOf(first: RegExpExecArray, last: RegExpExecArray): string | null {
  const starts = new Set<string>();
  for (const [day, month] of [
    [1, 2],
    [2, 1],
  ]) {
    const from = strictDate(first[3], first[month], first[day]);
    const through = strictDate(last[3], last[month], last[day]);
    if (from && through && from <= through) starts.add(from);
  }
  const [from] = starts;
  return starts.size === 1 && from.endsWith('-01') ? from.slice(0, 7) : null;
}

function rangeMonthOf(start: string, end: string): string | null {
  const numericDate = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/u;
  const first = numericDate.exec(start);
  const last = numericDate.exec(end);
  if (first && last) return numericRangeMonthOf(first, last);
  const through = dateOf(end);
  if (!through) return null;
  const from = dateOf(start) ?? namedDateOf(`${start}, ${through.slice(0, 4)}`);
  return from?.endsWith('-01') && from <= through ? from.slice(0, 7) : null;
}

const monthOnly = (year: string, month: string) => strictDate(year, month, '1')?.slice(0, 7) ?? null;

export function periodOf(value: string): string | null {
  const endpoints = value.split(/\s*[–—]\s*|\s+-\s+/u);
  if (endpoints.length === 2) return rangeMonthOf(endpoints[0], endpoints[1]);
  const iso = /^(\d{4})-(\d{2})$/u.exec(value);
  if (iso) return monthOnly(iso[1], iso[2]);
  const normalized = stripMarks(fold(value, true));
  const local = /^(?:thang |t)?(\d{1,2})(?:\/| nam )(\d{4})$/u.exec(normalized);
  if (local) return monthOnly(local[2], local[1]);
  const named = /^([a-z]+) (\d{4})$/u.exec(normalized);
  const month = named ? monthByName.get(named[1]) : undefined;
  return month && named ? monthOnly(named[2], month) : null;
}
