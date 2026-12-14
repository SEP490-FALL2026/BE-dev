import { addDays, monthBoundsOf, type BusinessDate } from './business-date';
import { addMonths, fiscalYearOf } from './fiscal-year';

/**
 * The term a request may ask for (`QĐ-98`, `US-05-01` AC-4): at most a year. A right is not cut at the end of the calendar
 * year: its last day is the day before the same day `months` later (`QĐ-104a`, `US-05-23`). Pure: the services read the facts
 * (when does it start) and these decide.
 */

/** The most months any request asks for; a longer stay is renewed by a new request, not confirmed in words. */
export const TERM_LIMIT_MONTHS = 12;

export interface TermLimit {
  maxMonths: number;
}

export const termLimitOf = (): TermLimit => ({ maxMonths: TERM_LIMIT_MONTHS });

/** The last day of a term of `months` months that begins on `start`: the day before the same day `months` later. */
export const termEndOf = (start: BusinessDate, months: number): BusinessDate => addDays(addMonths(start, months), -1);

/**
 * The end a seat has once its grant is completed on `grantedOn` (`BR-MF1-06a`, `QĐ-106b`): the end the request asked for, at the latest a
 * year after that day, the day before the same day twelve months later. A right with no end keeps none.
 */
export const endAfterGrant = (facts: {
  expectedEndDate: BusinessDate | null;
  grantedOn: BusinessDate;
}): BusinessDate | null => {
  if (facts.expectedEndDate === null) return null;
  const latest = termEndOf(facts.grantedOn, TERM_LIMIT_MONTHS);

  return facts.expectedEndDate > latest ? latest : facts.expectedEndDate;
};

export type TermKind = 'K1' | 'K2' | 'K3' | 'K4' | 'K5';

/** The most months a request for `K1` asks for: a plan bought by the month is not a plan to keep (`QĐ-106b`, `QĐ-111i`). */
export const K1_TERM_LIMIT_MONTHS = 12;

/** The fixed commitment length in months for an annual K1 plan (`QĐ-116d`). */
export const K1_ANNUAL_COMMITMENT_MONTHS = 12;

/** Why the time of use a request gives is refused (`QĐ-111i`, `FR-2.8`, `INV-07`). */
export type TermRefusal =
  | 'TERM_REQUIRED'
  | 'TERM_MONTHS_OUT_OF_RANGE'
  | 'TERM_NOT_ASKED'
  | 'TERM_LONG_TERM_NOT_ALLOWED'
  | 'TERM_CONTRACT_ENDED'
  | 'K1_ANNUAL_TERM_FIXED'
  | 'K1_ANNUAL_CONTRACT_TOO_SHORT';

/**
 * Whether the time of use is asked for a kind of grant, and how long it may be: `K1`, `K2`, and `K5` ask 1 to 12 months
 * (omitted means until 31 December of the start year); `K4` is a purchase and asks nothing. Long-term (no end) is not allowed.
 */
export const termRuleOf = (kind: TermKind): { asked: boolean; maxMonths: number; longTermAllowed: boolean } => {
  if (kind === 'K4') return { asked: false, maxMonths: 0, longTermAllowed: false };
  if (kind === 'K1') return { asked: true, maxMonths: K1_TERM_LIMIT_MONTHS, longTermAllowed: false };

  return { asked: true, maxMonths: TERM_LIMIT_MONTHS, longTermAllowed: false };
};

/**
 * What is wrong with the time of use a request gives for a kind of grant, or null when it is fine. `termMonths` is the number, null for
 * _Dùng lâu dài_, undefined when the form says nothing; a person with a term (a contractor, a freelancer, an intern) gives the months and
 * is never granted a right with no end (`INV-07`): saying nothing is a missing field, null is a refused answer.
 */
const isK1Annual = (facts: { kind: TermKind; referenceCommitmentMonths?: number | null }): boolean =>
  facts.kind === 'K1' && facts.referenceCommitmentMonths === K1_ANNUAL_COMMITMENT_MONTHS;

export function checkTermMonths(facts: {
  kind: TermKind;
  termMonths: number | null | undefined;
  fixedTermPerson: boolean;
  /** Plan reference commitment in months (`12` = K1 annual commitment; `1`/null = monthly). */
  referenceCommitmentMonths?: number | null;
  /**
   * The end of the contract of the person is known. A plan bought once asks no months, so the seat of a person with a term can end only
   * there (`INV-07`): without it the right would have no end, which is refused as any right with no end for them.
   */
  contractEndKnown?: boolean;
  /**
   * The time of use is the one of a request to go on using a right (`QĐ-111l`): a plan bought once has no end to move, so it is never renewed,
   * whoever asks and whatever they answer, and is refused as a plan that asks no time of use.
   */
  renewing?: boolean;
  /**
   * The last day of the contract of the person with a term, and the day the term begins: a contract that ended before it leaves no day of
   * the right to give, so nothing is granted or carried on whatever the kind of plan (`INV-07`, R-38). The day the contract ends is still a day.
   */
  contractEndDate?: BusinessDate | null;
  termStart?: BusinessDate;
  /** Override minimum contract end date (e.g. paidThroughOn during K1 annual transfer-grace replacement). */
  requiredEndDate?: BusinessDate;
}): TermRefusal | null {
  if (contractEnded(facts)) return 'TERM_CONTRACT_ENDED';
  if (isK1Annual(facts)) return checkK1AnnualTerm(facts);

  return checkStandardTerm(facts);
}

function checkStandardTerm(facts: {
  kind: TermKind;
  termMonths: number | null | undefined;
  fixedTermPerson: boolean;
  contractEndKnown?: boolean;
  renewing?: boolean;
}): TermRefusal | null {
  const rule = termRuleOf(facts.kind);
  const { termMonths } = facts;
  if (!rule.asked) {
    if (facts.renewing === true || typeof termMonths === 'number') return 'TERM_NOT_ASKED';

    return facts.fixedTermPerson && facts.contractEndKnown !== true ? 'TERM_LONG_TERM_NOT_ALLOWED' : null;
  }
  if (typeof termMonths === 'number') {
    return Number.isInteger(termMonths) && termMonths >= 1 && termMonths <= rule.maxMonths
      ? null
      : 'TERM_MONTHS_OUT_OF_RANGE';
  }

  return checkNoMonths(termMonths);
}

/** Annual K1 requires exactly 12 months (`K1_ANNUAL_TERM_FIXED`) and a contract lasting through the commitment period (`K1_ANNUAL_CONTRACT_TOO_SHORT`). */
function checkK1AnnualTerm(facts: {
  termMonths: number | null | undefined;
  contractEndDate?: BusinessDate | null;
  termStart?: BusinessDate;
  requiredEndDate?: BusinessDate;
}): TermRefusal | null {
  if (facts.termMonths !== K1_ANNUAL_COMMITMENT_MONTHS) return 'K1_ANNUAL_TERM_FIXED';
  const { contractEndDate, termStart } = facts;
  if (contractEndDate !== undefined && contractEndDate !== null && termStart !== undefined) {
    const requiredEnd = facts.requiredEndDate ?? termEndOf(termStart, K1_ANNUAL_COMMITMENT_MONTHS);
    if (contractEndDate < requiredEnd) return 'K1_ANNUAL_CONTRACT_TOO_SHORT';
  }

  return null;
}

/** Whether the contract of a person with a term ended before the day the term begins: no day of the right is left to give. */
function contractEnded(facts: {
  fixedTermPerson: boolean;
  contractEndDate?: BusinessDate | null;
  termStart?: BusinessDate;
}): boolean {
  const { contractEndDate, termStart } = facts;
  if (!facts.fixedTermPerson || contractEndDate === undefined || contractEndDate === null) return false;

  return termStart !== undefined && contractEndDate < termStart;
}

/**
 * No months were given: explicit null asks for a right with no end (refused for everyone); undefined means until 31 December of the start year.
 */
function checkNoMonths(termMonths: null | undefined): TermRefusal | null {
  return termMonths === null ? 'TERM_LONG_TERM_NOT_ALLOWED' : null;
}

/** Months from `start` through December of the same calendar year (`13 - month`). */
export const monthsUntilYearEnd = (start: BusinessDate): number => 13 - Number(start.slice(5, 7));

/** A term as it runs for one person from the day it begins (`QĐ-111i`, `QĐ-111j`, R-38, R-39). */
export interface TermRun {
  start: BusinessDate;
  /** The months asked; null for a right with no end. */
  months: number | null;
  /** The last day of the right; null for a right with no end. */
  end: BusinessDate | null;
  /** The last day of the contract when it cut the term short; null when nothing was cut. */
  cutAt: BusinessDate | null;
  /** The months that have begun by the end, each one counted whole (R-39); null for a right with no end. */
  startedMonths: number | null;
}

/**
 * The run of `months` months from `start` for a person whose contract ends on `contractEndDate` (null: none known). The last day is the day
 * before the same day `months` later, cut at the end of the contract when that comes first (R-38: the person is not refused, the term is
 * cut); a month counts as soon as it begins (R-39): month k begins `k − 1` months after `start`. A contract that ended already still leaves
 * the day the right begins and one month, so no right ends before it begins: a request is never judged on such a run, it is refused first
 * (`checkTermMonths`, `TERM_CONTRACT_ENDED`), and this is what the readings made later (a check of the budget) give a person whose contract
 * ended after the request was sent. A right with no end is never cut.
 */
export function termRunOf(facts: {
  start: BusinessDate;
  months: number | null;
  contractEndDate: BusinessDate | null;
}): TermRun {
  const { start, months, contractEndDate } = facts;
  if (months === null) return { start, months, end: null, cutAt: null, startedMonths: null };
  const derived = termEndOf(start, months);
  const cut = contractEndDate !== null && contractEndDate < derived;
  const end = cut ? (contractEndDate > start ? contractEndDate : start) : derived;
  let startedMonths = 0;
  for (let month = 0; month < months && addMonths(start, month) <= end; month += 1) startedMonths += 1;

  return { start, months, end, cutAt: cut ? end : null, startedMonths: Math.max(1, startedMonths) };
}

/**
 * Term run honoring `termUntilYearEnd`: when true and granted in the same calendar year as submission, runs through 31 December
 * (still cut by contractEndDate when earlier); when granted in a later year than submission, keeps the saved `months` from `start`.
 */
export function termRunWithFlagOf(facts: {
  start: BusinessDate;
  months: number | null;
  contractEndDate: BusinessDate | null;
  termUntilYearEnd?: boolean;
  submittedOn?: BusinessDate;
}): TermRun {
  if (facts.termUntilYearEnd !== true) {
    return termRunOf({ start: facts.start, months: facts.months, contractEndDate: facts.contractEndDate });
  }
  const startYear = fiscalYearOf(facts.start);
  const submittedYear = facts.submittedOn !== undefined ? fiscalYearOf(facts.submittedOn) : startYear;
  if (startYear > submittedYear) {
    return termRunOf({ start: facts.start, months: facts.months, contractEndDate: facts.contractEndDate });
  }
  const months = monthsUntilYearEnd(facts.start);
  const yearEnd = `${startYear}-12-31`;
  const cap = facts.contractEndDate !== null && facts.contractEndDate < yearEnd ? facts.contractEndDate : yearEnd;
  const run = termRunOf({ start: facts.start, months, contractEndDate: cap });
  const cutByContract =
    facts.contractEndDate !== null &&
    facts.contractEndDate < yearEnd &&
    facts.contractEndDate < termEndOf(facts.start, months);

  return { ...run, cutAt: cutByContract ? run.end : null };
}

/**
 * The day the last month of a term begins on: the last of the days `start` plus a whole number of months that is not after `end` (R-39: a month that
 * has begun counts whole, so the months are those the term has begun, one for each such day). A term of `n` months ends the day before the same day
 * `n` months later, so its last month began on `start` plus `n - 1` months; a term cut short by a contract ends on any day, and the last month is the
 * last that had begun by then. `end` is never before `start`.
 */
export function lastMonthBeginsOn(facts: { start: BusinessDate; end: BusinessDate }): BusinessDate {
  let last = facts.start;
  for (let month = 1; addMonths(facts.start, month) <= facts.end; month += 1) last = addMonths(facts.start, month);

  return last;
}

/**
 * The months of a term that begin in `year`: a month begins every month from `start` until `end` (for ever with no end) and belongs to the
 * year of the day it begins (`QĐ-111j`). What each year costs is the price of a month times this.
 */
export function monthsBeginningIn(facts: { start: BusinessDate; end: BusinessDate | null; year: number }): number {
  let count = 0;
  for (let month = 0; ; month += 1) {
    const day = addMonths(facts.start, month);
    const year = fiscalYearOf(day);
    if (year > facts.year || (facts.end !== null && day > facts.end)) return count;
    if (year === facts.year) count += 1;
  }
}

/**
 * The calendar months of `year` during which at least one day of a seat is held, from the month containing `start`
 * through the month containing `lastHeldOn` (or December when `lastHeldOn` is null) (`QĐ-104k`(1)).
 * Returns 0 when `start` is after `year`, `lastHeldOn` is before `year`, or `lastHeldOn < start`.
 */
export function calendarMonthsIn(facts: {
  start: BusinessDate;
  lastHeldOn: BusinessDate | null;
  year: number;
}): number {
  const yearStart = `${facts.year}-01-01`;
  const yearEnd = `${facts.year}-12-31`;
  const first = facts.start > yearStart ? facts.start : yearStart;
  const last = facts.lastHeldOn !== null && facts.lastHeldOn < yearEnd ? facts.lastHeldOn : yearEnd;
  if (first > last || fiscalYearOf(first) !== facts.year || fiscalYearOf(last) !== facts.year) return 0;

  return Number(last.slice(5, 7)) - Number(first.slice(5, 7)) + 1;
}

/** The limit when the term is longer than a request may ask for, or null when it is allowed. */
export function checkTerm(facts: { months: number }): TermLimit | null {
  const limit = termLimitOf();
  if (facts.months > limit.maxMonths) return limit;

  return null;
}

/** The day a renewal begins: the day after the right ends, or today when the right has ended already (`QĐ-98`). */
export const renewalStartOf = (facts: { previousEnd: BusinessDate; today: BusinessDate }): BusinessDate =>
  facts.today <= facts.previousEnd ? addDays(facts.previousEnd, 1) : facts.today;

/**
 * The last day of a renewal that asks for `months` more (`QĐ-98`, R-15): it begins on `renewalStartOf` and runs for the
 * months asked, never cut at the end of a calendar year.
 */
export const renewalEndOf = (facts: { previousEnd: BusinessDate; today: BusinessDate; months: number }): BusinessDate =>
  effectiveEndOf({ start: renewalStartOf(facts), months: facts.months });

/** A K2 renewal skips its boundary month when the previous right already counted it. */
export function renewalChargedFrom(facts: {
  previousEnd: BusinessDate;
  start: BusinessDate;
  kind: TermKind | undefined;
  boundaryCounted: boolean;
}): BusinessDate {
  if (facts.kind !== 'K2' || !facts.boundaryCounted) return facts.start;

  const { nextStart } = monthBoundsOf(facts.previousEnd);

  return facts.start > nextStart ? facts.start : nextStart;
}

/**
 * The last day of a term of `months` months that begins on `start`: the day a seat granted for the term ends when nobody
 * gave it another (`QĐ-98`, R-15).
 */
export const effectiveEndOf = (facts: { start: BusinessDate; months: number }): BusinessDate =>
  termEndOf(facts.start, facts.months);

/**
 * Last day of the K1 rolling commitment period covering `asOf` (`billingAnchorOn + k * commitmentMonths - 1 day`, smallest `k >= 1`).
 */
export function k1PaidThroughOn(
  billingAnchorOn: BusinessDate,
  asOf: BusinessDate,
  commitmentMonths: 1 | 12 = 12,
): BusinessDate {
  for (let period = 1; ; period += 1) {
    const end = termEndOf(billingAnchorOn, commitmentMonths * period);
    if (end >= asOf) return end;
  }
}

/**
 * Next billing anchor date on or after `asOf` (`billingAnchorOn + n months >= asOf`, smallest `n >= 1`).
 */
export function k1NextBillingOn(billingAnchorOn: BusinessDate, asOf: BusinessDate): BusinessDate {
  for (let month = 1; ; month += 1) {
    const day = addMonths(billingAnchorOn, month);
    if (day >= asOf) return day;
  }
}

/**
 * First day of the next monthly billing cycle strictly after the rolling cycle containing `asOf` (e.g. transfer on `2027-03-20`
 * anchored `2026-11-05`: running cycle `05/03–04/04` stays with the old department, remaining starts `2027-04-05`).
 */
export function k1RemainingBillingStart(billingAnchorOn: BusinessDate, asOf: BusinessDate): BusinessDate {
  return addDays(k1PaidThroughOn(billingAnchorOn, asOf, 1), 1);
}
