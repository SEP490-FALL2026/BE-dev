import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

const emailOf = (code: string) => `${F.people.find((person) => person.code === code)!.email}@${F.emailDomain}`;
const sourceOf = (application: string) => F.usageSources.find((candidate) => candidate.application === application)!;
const rowOf = (application: string, code: string) =>
  sourceOf(application).rows.find((row) => row.identifier === emailOf(code));
const subscriptionOf = (application: string) =>
  F.subscriptions.find((subscription) => subscription.key === application)!;

describe('shared dataset v5: usage, ghost seats and the people who leave (SEED-TABLE §3.7, §3.8, §3.10)', () => {
  it('reports the five sources (a communication application takes none) by the IT Admin who answers for the application, each of an application of the catalog', () => {
    expect(F.usageSources).toHaveLength(5);
    expect(F.usageSources.map((source) => source.application).sort()).toEqual([
      'adobe',
      'canva',
      'figma',
      'github',
      'jira',
    ]);
    for (const source of F.usageSources) {
      expect(F.applications.some((application) => application.key === source.application)).toBe(true);
      expect(source.importer).toBe(subscriptionOf(source.application).responsible);
    }
  });

  it('leaves the two never-used seats without a row (G3): ENG5·Jira and DESH·Adobe', () => {
    expect(rowOf('jira', 'NV-ENG5')).toBeUndefined();
    expect(rowOf('adobe', 'NV-DESH')).toBeUndefined();
    expect(F.seats.some((seat) => seat.subscription === 'jira' && seat.holder === 'NV-ENG5')).toBe(true);
    expect(F.seats.some((seat) => seat.subscription === 'adobe' && seat.holder === 'NV-DESH')).toBe(true);
  });

  it('puts the three long-idle seats at their tier (G4): FINH·Figma 95 days Action, DESH·Canva 79 Review, FIN1·Jira 65 Review', () => {
    // A row of N days ago is N - 1 days idle at the end of the window (yesterday).
    expect(rowOf('figma', 'NV-FINH')?.lastActivityDaysAgo).toBe(96);
    expect(rowOf('canva', 'NV-DESH')?.lastActivityDaysAgo).toBe(80);
    expect(rowOf('jira', 'NV-FIN1')?.lastActivityDaysAgo).toBe(66);
  });

  it('keeps the traps silent: a seat 5 days old, an identity nobody could tie (D-24), a source older than a week', () => {
    expect(F.seats.find((seat) => seat.subscription === 'figma' && seat.holder === 'NV-FIN1')?.grantedDaysAgo).toBe(5);
    expect(rowOf('figma', 'NV-CEO')).toBeUndefined();
    expect(sourceOf('figma').rows.some((row) => row.identifier.endsWith('saoviet-old.example'))).toBe(true);
    expect(sourceOf('github').windowToDaysAgo).toBeGreaterThan(7);
    for (const source of F.usageSources.filter((candidate) => candidate.application !== 'github'))
      expect(source.windowToDaysAgo).toBeLessThanOrEqual(1);
  });

  it('has the head of Finance decide two recommendations of his own department: reclaim FINH·Figma, exempt FIN1·Jira for 90 days', () => {
    expect(F.ghostDecisions.map((decision) => [decision.holder, decision.application, decision.choice])).toEqual([
      ['NV-FINH', 'figma', 'RECLAIM'],
      ['NV-FIN1', 'jira', 'EXEMPT'],
    ]);
    expect(F.ghostDecisions[1].exemptDays).toBe(90);
  });

  it('records the people who leave: ENG4 today (after R48–R50), DES3 and ITA3 on the third working day, FIN2 on the tenth', () => {
    expect(F.abruptDeparture).toEqual({ kind: 'OFFBOARDING', employee: 'NV-ENG4' });
    const events = F.personnel.map((event) => [event.kind, event.employee]);
    expect(events).toEqual(
      expect.arrayContaining([
        ['OFFBOARDING', 'NV-DES3'],
        ['OFFBOARDING', 'NV-FIN2'],
        ['OFFBOARDING', 'NV-ITA3'],
        ['TRANSFER', 'NV-DES4'],
      ]),
    );
    const lastDay = (code: string) =>
      F.personnel.find((event) => event.employee === code && event.kind === 'OFFBOARDING') as
        { lastDayInWorkingDays?: number } | undefined;
    expect(lastDay('NV-DES3')?.lastDayInWorkingDays).toBe(3);
    expect(lastDay('NV-ITA3')?.lastDayInWorkingDays).toBe(3);
    expect(lastDay('NV-FIN2')?.lastDayInWorkingDays).toBe(10);
  });

  it('transfers DES4 to Finance from tomorrow: the earliest day a person placed today can move, with no Request of his own', () => {
    const transfer = F.personnel.find((event) => event.kind === 'TRANSFER');
    expect(transfer).toEqual({ kind: 'TRANSFER', employee: 'NV-DES4', toDepartment: 'FIN', effectiveInDays: 1 });
    for (const request of F.requests) {
      expect(request.requester).not.toBe('NV-DES4');
      expect(request.beneficiaries ?? []).not.toContain('NV-DES4');
    }
    expect(F.seats.some((seat) => seat.subscription === 'slack' && seat.holder === 'NV-DES4')).toBe(true);
  });

  it('sends R48, R49 and R50 of ENG4 before the departure is recorded, as the sudden departure needs them', () => {
    const order = (key: string) => F.requests.findIndex((request) => request.key === key);
    for (const key of ['R48', 'R49', 'R50']) {
      expect(F.requests[order(key)].requester).toBe('NV-ENG4');
      expect(F.requests[order(key)].target).toBe('PENDING');
      // The IT Admin closes them in a second moment, after the departure is recorded.
      expect(F.requests.find((request) => request.key === key && request.phase === 2)?.target).toBe('CANCELLED');
    }
  });
});
