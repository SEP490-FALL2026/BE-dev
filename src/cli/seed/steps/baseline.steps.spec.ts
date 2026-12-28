import type { DemoRunContext } from '../demo-run.types';
import { emailOf } from '../demo-step-kit';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { grantedOnOf, lineOf } from './baseline.steps';
import { subscriptionStartDate } from './catalog.steps';

/**
 * The seat file is read by the seat baseline import, which takes personal seats only (`QĐ-110m`): a service account is refused with
 * `SERVICE_ACCOUNT_NOT_SUPPORTED` and a machine account is flagged after the seat is granted, never written by the import.
 */
describe('the lines of the baseline seat file', () => {
  const ctx = { fixture: SHARED_DEMO_V5, today: '2026-11-10' } as unknown as DemoRunContext;

  it('writes every seat of the dataset as a personal seat of a declared person, the only kind the import accepts', () => {
    const people = SHARED_DEMO_V5.people.map((person) => person.code);

    for (const seat of SHARED_DEMO_V5.seats) {
      const [employeeCode, accountIdentifier, kind] = lineOf(ctx, seat).split(',');

      expect(people).toContain(employeeCode);
      expect(accountIdentifier).toMatch(/^[^@\s]+@[^@\s]+$/);
      expect(kind).toBe('personal');
    }
  });

  it('Debt 97: keeps fixture company email on baseline seats even when SEED_DEMO_*_EMAIL overrides are set', () => {
    const demoEmails = {
      finance: 'finance@example.net',
      itAdmin: 'it@example.net',
      spendingApprover: 'approver@example.net',
    };
    const overridden: DemoRunContext = { ...ctx, demoEmails };
    const people = [
      { holder: 'NV-FIN1', override: demoEmails.finance },
      { holder: 'NV-ITA2', override: demoEmails.itAdmin },
      { holder: 'NV-CEO', override: demoEmails.spendingApprover },
    ];
    for (const { holder, override } of people) {
      const [, accountIdentifier] = lineOf(overridden, { subscription: 'figma', holder }).split(',');
      expect(emailOf(overridden, holder)).toBe(override);
      expect(accountIdentifier).toBe(emailOf(ctx, holder));
    }
  });
});

/** Q-C (ii): the seats of the people of T1 are granted at different days so the spending of a department grows month by month; a day is never before the subscription or the person exists. */
describe('the day a baseline seat was granted (T8)', () => {
  const ctxOn = (today: string) => ({ fixture: SHARED_DEMO_V5, today }) as unknown as DemoRunContext;
  const seat = (subscription: string, holder: string) =>
    SHARED_DEMO_V5.seats.find((s) => s.subscription === subscription && s.holder === holder)!;

  it('counts back from today by the days of the seat, clamped to the subscription start for a seat that names none', () => {
    // jira is monthly: on 2026-11-17, startDate is 2026-08-01 (first day of D0-100 month), later than D0-130 (2026-07-10).
    expect(grantedOnOf(ctxOn('2026-11-17'), seat('jira', 'NV-ENG5'))).toBe('2026-08-01');
    expect(grantedOnOf(ctxOn('2026-11-17'), seat('figma', 'NV-FIN1'))).toBe('2026-11-12');
    // Without a subscription start floor, default is 130 days before today.
    expect(grantedOnOf(ctxOn('2026-11-17'), { subscription: 'unknown-sub', holder: 'NV-ENG5' })).toBe('2026-07-10');
  });

  it('never grants a seat before its subscription starts, whatever the days the seat names', () => {
    for (const declared of SHARED_DEMO_V5.seats) {
      const subscription = SHARED_DEMO_V5.subscriptions.find((candidate) => candidate.key === declared.subscription)!;
      const old = { ...declared, grantedDaysAgo: 300 };
      expect(
        grantedOnOf(ctxOn('2026-11-17'), old) >= subscriptionStartDate({ today: '2026-11-17' }, subscription),
      ).toBe(true);
    }
  });

  it('never grants a seat before the person was hired or before the subscription starts', () => {
    const old = { subscription: 'jira', holder: 'NV-ENG5', grantedDaysAgo: 900 };

    expect(grantedOnOf(ctxOn('2026-11-17'), old)).toBe('2026-08-01');
    expect(
      grantedOnOf(ctxOn('2026-11-17'), { subscription: 'unknown-sub', holder: 'NV-ENG5', grantedDaysAgo: 900 }),
    ).toBe('2025-09-13');
  });

  it.each(['2026-10-01', '2026-11-17', '2026-12-31'])(
    'puts no seat that ends before today earlier than the day it ends on %s',
    (today) => {
      for (const declared of SHARED_DEMO_V5.seats.filter((s) => s.endInDays !== undefined)) {
        const end = new Date(`${today}T00:00:00Z`).getTime() + declared.endInDays! * 86_400_000;

        expect(new Date(`${grantedOnOf(ctxOn(today), declared)}T00:00:00Z`).getTime()).toBeLessThanOrEqual(end);
      }
    },
  );

  it('writes the granted day of every seat into its line of the file', () => {
    const line = lineOf(ctxOn('2026-11-17'), seat('m365', 'NV-ITA1')).split(',');

    expect(line[3]).toBe(grantedOnOf(ctxOn('2026-11-17'), seat('m365', 'NV-ITA1')));
  });

  it.each(['2026-11-18', '2026-12-31', '2027-01-03', '2027-01-10'])(
    'never writes a seat that ends before it was granted, early in January too (SL-R1), on %s',
    (today) => {
      for (const declared of SHARED_DEMO_V5.seats.filter((candidate) => candidate.endInDays !== undefined)) {
        const [, , , granted, end] = lineOf(ctxOn(today), declared).split(',');

        expect(end >= granted).toBe(true);
        expect(end <= today).toBe(declared.endInDays! <= 0);
      }
    },
  );
});
