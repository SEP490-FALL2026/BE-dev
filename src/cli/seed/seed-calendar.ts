import { businessDateAt } from '../../core/business-date';

export interface CalendarFacts {
  mode: 'plan' | 'apply';
  /** The business day of the organization, `YYYY-MM-DD`. */
  today: string;
  /** The year this fixture was first applied in on this database (from its audit events); null when never applied. */
  datasetYear: number | null;
}

/**
 * The business year of an instant in the organization's time zone: an apply early on the 1st of January east of UTC is
 * still the 31st of December in UTC, and must count in the year the organization lives in.
 */
export function businessYearOf(occurredAt: string, timeZone: string): number {
  return Number(businessDateAt(new Date(occurredAt), timeZone).slice(0, 4));
}

/** Why the calendar does not allow this run, or null. */
export function calendarRefusal(facts: CalendarFacts): string | null {
  const year = Number(facts.today.slice(0, 4));
  if (facts.datasetYear !== null && facts.datasetYear !== year) {
    return (
      `The dataset was applied in ${facts.datasetYear}; its subscriptions and budget belong to that year and this is ` +
      `${year}. Running it again would write into another year: run the seed wrapper and choose reset. Nothing written.`
    );
  }

  return null;
}
