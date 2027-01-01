import { escapeRegExp, fold, stripMarks } from '../../invocation/text-fold.policy';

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

export function hasDateSpan(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}])(?<![\\p{L}\\p{M}\\p{N}][\\p{Pd}\\u2212_/.])${escapeRegExp(needle)}(?![\\p{L}\\p{M}\\p{N}])(?![\\p{Pd}\\u2212_/.][\\p{L}\\p{M}\\p{N}])`,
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

const PARTIAL_ISO_RANGE_RE =
  /(?<![\d/.-])(\d{4}-\d{2}-\d{2})\s*(?:[-–—]|\.\.|to|đến(?:\s+ngày)?)\s*(\d{4}-\d{2}-\d{2})(?![/.-]?\d)/iu;
const PARTIAL_SLASH_RANGE_RE =
  /(?<![\d/.-])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*(?:[-–—]|\.\.|to|đến(?:\s+ngày)?)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![/.-]?\d)/iu;
const PARTIAL_DOT_RANGE_RE =
  /(?<![\d/.-])(\d{1,2})\.(\d{1,2})\.(\d{4})\s*(?:[-–—]|\.\.|to|đến(?:\s+ngày)?)\s*(\d{1,2})\.(\d{1,2})\.(\d{4})(?![/.-]?\d)/iu;
const PARTIAL_MON_RANGE_RE =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?\s*(?:[-–—]|\.\.|to)\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?(?![,.\s/-]?\d)/iu;

function inclusiveDaysBetween(startIso: string | null, endIso: string | null): number | null {
  if (!startIso || !endIso || endIso < startIso) return null;
  return Math.round((Date.parse(`${endIso}T00:00:00Z`) - Date.parse(`${startIso}T00:00:00Z`)) / 86_400_000) + 1;
}

function durationWithOptionalYears(
  sm: string,
  sd: string,
  sy: string | undefined,
  em: string,
  ed: string,
  ey: string | undefined,
): number | null {
  if (sy && ey) return inclusiveDaysBetween(strictDate(sy, sm, sd), strictDate(ey, em, ed));
  if (sy && !ey) {
    return (
      inclusiveDaysBetween(strictDate(sy, sm, sd), strictDate(sy, em, ed)) ??
      inclusiveDaysBetween(strictDate(sy, sm, sd), strictDate(String(Number(sy) + 1), em, ed))
    );
  }
  if (!sy && ey) {
    return (
      inclusiveDaysBetween(strictDate(ey, sm, sd), strictDate(ey, em, ed)) ??
      inclusiveDaysBetween(strictDate(String(Number(ey) - 1), sm, sd), strictDate(ey, em, ed))
    );
  }
  const base = 2026;
  return (
    inclusiveDaysBetween(strictDate(String(base), sm, sd), strictDate(String(base), em, ed)) ??
    inclusiveDaysBetween(strictDate(String(base), sm, sd), strictDate(String(base + 1), em, ed))
  );
}

function slashRangeDuration(slash: RegExpExecArray): number | null {
  const dmy = durationWithOptionalYears(slash[2], slash[1], slash[3], slash[5], slash[4], slash[6]);
  const mdy = durationWithOptionalYears(slash[1], slash[2], slash[3], slash[4], slash[5], slash[6]);
  const durations = [dmy, mdy].filter((d): d is number => d !== null);
  return durations.length === 0 || (durations.length === 2 && durations[0] !== durations[1]) ? null : durations[0];
}

function monRangeDuration(mon: RegExpExecArray): number | null {
  const sm = monthByName.get(mon[1].toLowerCase());
  const em = monthByName.get(mon[4].toLowerCase());
  return sm && em ? durationWithOptionalYears(sm, mon[2], mon[3], em, mon[5], mon[6]) : null;
}

function partialRangeDaysOf(text: string): number | null {
  const iso = PARTIAL_ISO_RANGE_RE.exec(text);
  if (iso) {
    return inclusiveDaysBetween(
      strictDate(iso[1].slice(0, 4), iso[1].slice(5, 7), iso[1].slice(8, 10)),
      strictDate(iso[2].slice(0, 4), iso[2].slice(5, 7), iso[2].slice(8, 10)),
    );
  }
  const dot = PARTIAL_DOT_RANGE_RE.exec(text);
  if (dot) return inclusiveDaysBetween(strictDate(dot[3], dot[2], dot[1]), strictDate(dot[6], dot[5], dot[4]));
  const slash = PARTIAL_SLASH_RANGE_RE.exec(text);
  if (slash) return slashRangeDuration(slash);
  const mon = PARTIAL_MON_RANGE_RE.exec(text);
  return mon ? monRangeDuration(mon) : null;
}

/** Returns true when `text` is an unambiguous date range shorter than 28 inclusive days (S11). */
export function isPartialPeriodText(text: string): boolean {
  const days = partialRangeDaysOf(text);
  return days !== null && days > 0 && days < 28;
}
