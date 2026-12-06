import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

const emailOf = (code: string) => `${F.people.find((person) => person.code === code)!.email}@${F.emailDomain}`;
const sourceOf = (application: string) => F.usageSources.find((candidate) => candidate.application === application)!;
const rowOf = (application: string, code: string) =>
  sourceOf(application).rows.find((row) => row.identifier === emailOf(code));
const subscriptionOf = (application: string) =>
  F.subscriptions.find((subscription) => subscription.key === application)!;

describe('shared dataset v5: usage, ghost seats and the people who leave (SEED-TABLE §3.7, §3.8, §3.10)', () => {
  it('reports six sources including paired ChatGPT files, each by the usable subscription responsible IT Admin', () => {
    expect(F.usageSources.map((source) => [source.application, source.profile])).toEqual([
      ['figma', 'FIGMA_ACTIVITY_LOG'],
      ['m365', 'M365_ACTIVE_USERS'],
      ['jira', 'JIRA_EXPORT_USERS'],
      ['github', 'GITHUB_MEMBERS'],
      ['chatgpt', 'CHATGPT_MEMBERS'],
      ['chatgpt', 'CHATGPT_LEADERBOARD'],
    ]);
    for (const source of F.usageSources) {
      expect(F.applications.some((application) => application.key === source.application)).toBe(true);
      expect(source.importer).toBe(subscriptionOf(source.application).responsible);
    }
  });

  it('gives Microsoft 365 a recent row for every holder but the G3/G4/T2 cases (ITA2 and ITA3 never used, DESH idle 79 days, FIN1 idle 40 days, CEO idle 44 days, ENGH idle 46 days, DES2 long leave); ENG3, granted today, has none', () => {
    const holders = F.seats.filter((seat) => seat.subscription === 'm365').map((seat) => seat.holder);
    for (const code of holders) expect(rowOf('m365', code)).toBeDefined();
    expect(rowOf('m365', 'NV-ITA2')?.lastActivityDaysAgo).toBeNull();
    expect(rowOf('m365', 'NV-ITA3')?.lastActivityDaysAgo).toBe(6);
    expect(rowOf('m365', 'NV-DESH')?.lastActivityDaysAgo).toBe(80);
    expect(rowOf('m365', 'NV-FIN1')?.lastActivityDaysAgo).toBe(41);
    expect(rowOf('m365', 'NV-CEO')?.lastActivityDaysAgo).toBe(45);
    expect(rowOf('m365', 'NV-ENGH')?.lastActivityDaysAgo).toBe(47);
    for (const code of holders.filter(
      (code) => !['NV-ITA2', 'NV-DESH', 'NV-FIN1', 'NV-CEO', 'NV-ENGH', 'NV-DES2'].includes(code),
    ))
      expect(rowOf('m365', code)!.lastActivityDaysAgo!).toBeLessThanOrEqual(7);
    expect(rowOf('m365', 'NV-ENG3')).toBeUndefined();
  });

  it('shows Jira with "Never" for ENG5 and an empty cell for ENG2, excluding DES2 whose grant failed', () => {
    expect(rowOf('jira', 'NV-ENG5')).toMatchObject({ lastActivityDaysAgo: null, never: true });
    expect(rowOf('jira', 'NV-ENG2')).toMatchObject({ lastActivityDaysAgo: null });
    expect(rowOf('jira', 'NV-ENGH')?.lastActivityDaysAgo).toBe(36);
    expect(rowOf('jira', 'NV-DES2')).toBeUndefined();
    expect(rowOf('jira', 'NV-FIN1')?.lastActivityDaysAgo).toBe(66);
  });

  it('puts the long-idle seats at their tier (G4): FINH·Figma 95 days Action, DESH·Microsoft 365 79 Review, FIN1·Jira 65 Review', () => {
    // A row of N days ago is N - 1 days idle at the end of the window (yesterday); >= 90d while staying after startDate (D0-95).
    expect(rowOf('figma', 'NV-FINH')?.lastActivityDaysAgo).toBe(93);
    expect(rowOf('figma', 'NV-ITA2')?.lastActivityDaysAgo).toBe(93);
    expect(rowOf('m365', 'NV-DESH')?.lastActivityDaysAgo).toBe(80);
    expect(rowOf('jira', 'NV-FIN1')?.lastActivityDaysAgo).toBe(66);
  });

  it('gives GitHub and ChatGPT a roster with no activity date, and Canva no source (what the vendors can give, Q1 = A)', () => {
    for (const application of ['github', 'chatgpt']) {
      expect(sourceOf(application).rows.length).toBeGreaterThan(0);
      expect(sourceOf(application).rows.every((row) => row.lastActivityDaysAgo === null)).toBe(true);
    }
    expect(F.usageSources.some((source) => source.application === 'canva')).toBe(false);
  });

  it('keeps the traps silent: a seat 5 days old, an identity nobody could tie (D-24), a source older than a week', () => {
    expect(F.seats.find((seat) => seat.subscription === 'figma' && seat.holder === 'NV-FIN1')?.grantedDaysAgo).toBe(5);
    expect(rowOf('figma', 'NV-CEO')).toBeUndefined();
    expect(sourceOf('figma').rows.some((row) => row.identifier.endsWith('saoviet-old.example'))).toBe(true);
    expect(sourceOf('github').windowToDaysAgo).toBeGreaterThan(7);
    for (const source of F.usageSources.filter((candidate) => candidate.application !== 'github'))
      expect(source.windowToDaysAgo).toBeLessThanOrEqual(1);
  });

  it('has the heads decide three recommendations: reclaim FINH·Figma, exempt FIN1·Jira for 90 days, keep DESH·M365', () => {
    expect(F.ghostDecisions.map((decision) => [decision.holder, decision.application, decision.choice])).toEqual([
      ['NV-FINH', 'figma', 'RECLAIM'],
      ['NV-FIN1', 'jira', 'EXEMPT'],
      ['NV-DESH', 'm365', 'KEEP'],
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
    const transfer = F.personnel.find((event) => event.kind === 'TRANSFER' && event.employee === 'NV-DES4');
    expect(transfer).toEqual({ kind: 'TRANSFER', employee: 'NV-DES4', toDepartment: 'FIN', effectiveInDays: 7 });
    for (const request of F.requests) {
      expect(request.requester).not.toBe('NV-DES4');
      expect(request.beneficiaries ?? []).not.toContain('NV-DES4');
    }
  });

  // MF-2 and MF-3 shown on the day of the seed (Owner 02/12/2026).
  it('records ENG6 as a sudden departure of today (no last day) and the transfer of ITO1 to ENG that takes effect today', () => {
    expect(F.personnel).toContainEqual({ kind: 'OFFBOARDING', employee: 'NV-ENG6' });
    expect(F.personnel).toContainEqual({
      kind: 'TRANSFER',
      employee: 'NV-ITO1',
      toDepartment: 'ENG',
      effectiveInDays: 0,
    });
  });

  it('has the Requests of the two people sent before their event, read by the head when the sender cannot sign in, and the two a job closes', () => {
    const request = (key: string) => F.requests.find((candidate) => candidate.key === key)!;

    expect(request('R51')).toMatchObject({
      requester: 'NV-ENG6',
      plan: 'chatgpt-plus',
      target: 'COMPLETED',
      grant: 'PURCHASE',
      readAs: 'NV-ENGH',
    });
    expect(request('R52')).toMatchObject({
      requester: 'NV-ENG6',
      plan: 'github-team',
      target: 'AWAITING_EXECUTION',
      readAs: 'NV-ENGH',
      closedBySystem: 'SYSTEM_BENEFICIARY_LEFT',
    });
    expect(request('R53')).toMatchObject({
      requester: 'NV-ITO1',
      plan: 'jira-standard',
      target: 'WAITING_CONTROLLED',
      closedBySystem: 'SYSTEM_BENEFICIARY_TRANSFERRED',
    });
    expect(F.requests.filter((candidate) => candidate.closedBySystem).map((candidate) => candidate.key)).toEqual([
      'R52',
      'R53',
    ]);
    // No Request of either is in the second moment or the one after the departure: nobody closes R51 to R53 by hand.
    for (const key of ['R51', 'R52', 'R53']) expect(request(key).phase).toBeUndefined();
    for (const key of ['R51', 'R52', 'R53'])
      expect(F.requests.findIndex((candidate) => candidate.key === key)).toBeLessThan(
        F.requests.findIndex((candidate) => candidate.key === 'R48'),
      );
  });

  it('gives ENG6 no revocation to open: nobody handles his departure (the case of "nobody has touched it")', () => {
    expect(F.abruptDeparture.employee).toBe('NV-ENG4');
    expect(F.newDevices.find((device) => device.holder === 'NV-ENG6')?.hostname).toBe('SV-NEW-0005');
  });

  it('places the machine, leave and short-coverage traps before rules without changing the importers', () => {
    expect(rowOf('jira', 'NV-ITA2')?.lastActivityDaysAgo).toBe(93);
    expect(rowOf('m365', 'NV-DES2')?.lastActivityDaysAgo).toBe(93);
    expect(rowOf('figma', 'NV-ITA1')?.lastActivityDaysAgo).toBe(3);
    expect(rowOf('figma', 'NV-FIN1')?.lastActivityDaysAgo).toBeNull();
    expect(F.personnel).toContainEqual({ kind: 'LONG_LEAVE', employee: 'NV-DES2', returnInDays: 30 });
    expect(
      F.usageSources.filter((source) => source.application !== 'chatgpt').map((source) => source.importer),
    ).toEqual(['NV-ITA2', 'NV-ITA1', 'NV-ITA1', 'NV-ITA1']);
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
