import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { vendorFileOf } from './vendor-files';
import type { DemoUsageSource } from '../fixture/demo-fixture.types';

const ctx = { fixture: F, today: '2026-12-01' } as unknown as DemoRunContext;
const fileOf = (application: string) =>
  vendorFileOf(
    ctx,
    F.usageSources.find((source) => source.application === application)!,
  );
const header = (application: string) => fileOf(application).content.split('\n')[0].split(',');
const body = (application: string) => fileOf(application).content.split('\n').slice(1);

describe('the usage files of the vendors (research 02/12, section 3)', () => {
  it('writes the exact ChatGPT Leaderboard header and declares Tokens as window activity', () => {
    const spec = {
      ...F.usageSources.find((source) => source.profile === 'CHATGPT_MEMBERS')!,
      profile: 'CHATGPT_LEADERBOARD',
      rows: [{ identifier: 'demo@saoviet.example', lastActivityDaysAgo: null, activityAmount: 1840000 }],
    } as DemoUsageSource;
    const file = vendorFileOf(ctx, spec);
    expect(file.content.split('\n')[0]).toBe(
      'Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code',
    );
    expect(file.template.columns).toEqual({ identifier: 'Email', activityAmount: 'Tokens' });
    expect(file.template.activityThreshold).toBe(0);
    expect(file.evidenceDirection).toBe('POSITIVE_AND_NEGATIVE');
    expect(file.capabilities).toEqual({ memberList: false, lastActivity: false, eventDetail: false });
    expect(file.content.split('\n')[1].split(',')[7]).toBe('1840000');
  });
  it('writes the 24 columns of the Microsoft 365 report and reads Exchange Last Activity Date of the User Principal Name', () => {
    const file = fileOf('m365');
    expect(header('m365')).toHaveLength(24);
    expect(header('m365')).toEqual(
      expect.arrayContaining(['User Principal Name', 'Exchange Last Activity Date', 'Assigned Products']),
    );
    expect(file.template.columns).toEqual({
      identifier: 'User Principal Name',
      lastActivityDate: 'Exchange Last Activity Date',
    });
    for (const line of body('m365')) expect(line.split(',')).toHaveLength(24);
    const rows = Object.fromEntries(body('m365').map((line) => [line.split(',')[1], line.split(',')[11]]));
    expect(rows['khanh.bui@saoviet.example']).toBe('2026-09-12');
    expect(rows['mai.ta@saoviet.example']).toBe('');
    expect(file.evidenceDirection).toBe('POSITIVE_AND_NEGATIVE');
  });

  it('writes the Jira export with both an empty cell and the word Never in the column of the last seen', () => {
    const cells = body('jira').map((line) => line.split(',')[6]);
    expect(header('jira')[6]).toBe('Last seen in Jira - saas-sentry-demo');
    expect(cells).toContain('Never');
    expect(cells).toContain('');
    expect(fileOf('jira').expectedInvalid).toBe(1);
  });

  it('writes the Figma log as events: a view is a value, a sign-in only an authentication, and says nothing of a person with no event', () => {
    const file = fileOf('figma');
    expect(file.reportShape).toBe('EVENT');
    expect(file.template.eventClasses).toEqual({
      'Viewed file': 'VALUE',
      'Edited file': 'VALUE',
      'Signed in': 'AUTH_ONLY',
    });
    expect(file.content.split('\n')[0]).toBe('Event,Team member,Email,Date (UTC),Product,Team');
    expect(file.content).toContain('Viewed file,');
    expect(file.content).toContain('Signed in,');
  });

  it('gives a roster, with no activity column and no absence conclusion, for GitHub and ChatGPT', () => {
    for (const application of ['github', 'chatgpt']) {
      const file = fileOf(application);
      expect(file.capabilities).toEqual({ memberList: true, lastActivity: false, eventDetail: false });
      expect(file.evidenceDirection).toBe('POSITIVE_ONLY');
      expect(file.template.columns).not.toHaveProperty('lastActivityDate');
    }
    expect(header('chatgpt')).toEqual(['name', 'email', 'role', 'seat_type']);
  });

  it('uses only the emails of the people of the dataset (never a real identity), but the one nobody could tie in the Figma log', () => {
    const emails = new Set(F.people.map((person) => `${person.email}@${F.emailDomain}`));
    for (const source of F.usageSources)
      for (const row of source.rows)
        if (!row.identifier.endsWith('saoviet-old.example')) expect(emails.has(row.identifier)).toBe(true);
  });

  it('Debt 97: keeps fixture email for seat holders on the app, and uses demoEmails override for non-seat holders', () => {
    const overridden = {
      fixture: F,
      today: '2026-12-01',
      demoEmails: {
        finance: 'real.fin@gmail.com',
        itAdmin: 'real.it@gmail.com',
        spendingApprover: 'real.ceo@gmail.com',
      },
    } as unknown as DemoRunContext;
    // NV-FIN1 holds baseline seats on chatgpt, m365, jira, figma -> keeps fixture email (lan.pham@saoviet.example)
    const chatgptMembers = vendorFileOf(
      overridden,
      F.usageSources.find((s) => s.key === 'chatgpt')!,
    ).content;
    const finFixtureEmail = `${F.people.find((p) => p.code === 'NV-FIN1')!.email}@${F.emailDomain}`;
    expect(chatgptMembers).toContain(finFixtureEmail);
    expect(chatgptMembers).not.toContain('real.fin@gmail.com');

    // NV-ITA2 has NO seat on chatgpt -> uses demoEmails.itAdmin so it matches employees.work_email without OPEN unmatched identity
    expect(chatgptMembers).toContain('real.it@gmail.com');
    const chatgptLeaderboard = vendorFileOf(
      overridden,
      F.usageSources.find((s) => s.key === 'chatgpt-leaderboard')!,
    ).content;
    expect(chatgptLeaderboard).toContain('real.it@gmail.com');

    // NV-ITA2 DOES hold a baseline seat on jira -> keeps fixture email in jira report
    const ita2FixtureEmail = `${F.people.find((p) => p.code === 'NV-ITA2')!.email}@${F.emailDomain}`;
    const jiraReport = vendorFileOf(
      overridden,
      F.usageSources.find((s) => s.key === 'jira')!,
    ).content;
    expect(jiraReport).toContain(ita2FixtureEmail);
    expect(jiraReport).not.toContain('real.it@gmail.com');
  });

  it('VD-7A1-0101: clamps a baseline seat holder activity date to grantedOn so early-month runs never open bogus NO_ASSIGNMENT', () => {
    const jiraSpec = F.usageSources.find((s) => s.key === 'jira')!;
    const seenOn = (today: string) => {
      const content = vendorFileOf({ fixture: F, today } as unknown as DemoRunContext, jiraSpec).content;
      const line = content.split('\n').find((row) => row.includes('rang.mai@saoviet.example'))!;
      return line.split(',')[6];
    };
    // On 2027-01-01, jira starts 2026-10-01 (92d ago) while NV-ITA2 row is 93d ago (2026-09-30): must clamp to 2026-10-01.
    expect(seenOn('2027-01-01')).toBe('2026-10-01');
    // On 2027-05-01, jira starts 2027-02-01 (89d ago): must clamp to 2027-02-01.
    expect(seenOn('2027-05-01')).toBe('2027-02-01');
    // On 2027-01-08, 93d ago is 2026-10-07 >= 2026-10-01: unchanged.
    expect(seenOn('2027-01-08')).toBe('2026-10-07');
  });
});
