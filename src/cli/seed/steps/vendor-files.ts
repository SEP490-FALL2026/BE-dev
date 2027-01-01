import { dayOffset } from '../demo-dates';
import type { DemoRunContext } from '../demo-run.types';
import { emailOf } from '../demo-step-kit';
import type { DemoSeat, DemoUsageSource } from '../fixture/demo-fixture.types';
import { grantedOnOf } from './baseline.steps';
import { csvCell, USAGE_REPORT_COLUMNS } from './file-builders';

/**
 * The usage files of the vendors (`Docs/Research-AI/vendors/nguon-usage-theo-vendor-2026-12-02.md` §3), each with the template that reads exactly its headers
 * and the capabilities the vendor can honestly give. The identities are the fake ones of the dataset (the emails of its people), never a real one. A file that
 * the template can read faithfully is made here; ChatGPT Leaderboard window semantics require the tool-vendor backend package.
 */
export interface VendorFile {
  identifierType: 'EMAIL';
  reportShape: 'AGGREGATE' | 'EVENT';
  template: {
    columns: {
      identifier: string;
      lastActivityDate?: string;
      date?: string;
      eventType?: string;
      activityAmount?: string;
    };
    eventClasses: Record<string, 'VALUE' | 'PASSIVE' | 'AUTH_ONLY' | 'IGNORED'>;
    dateFormat: 'YYYY-MM-DD';
    activityThreshold?: number;
  };
  capabilities: { memberList: boolean; lastActivity: boolean; eventDetail: boolean };
  evidenceDirection: 'POSITIVE_ONLY' | 'POSITIVE_AND_NEGATIVE';
  timeZone: string;
  fileName: string;
  content: string;
  /** The rows of the file the template cannot read (a date the vendor writes as a word): the preview shows them as invalid and they are left out. */
  expectedInvalid: number;
}

type Row = DemoUsageSource['rows'][number];

const personOf = (ctx: DemoRunContext, identifier: string) =>
  ctx.fixture.people.find((person) => `${person.email}@${ctx.fixture.emailDomain}` === identifier);
const nameOf = (ctx: DemoRunContext, identifier: string): string =>
  personOf(ctx, identifier)?.fullName ?? identifier.split('@')[0];
const dayOf = (ctx: DemoRunContext, daysAgo: number): string => dayOffset(ctx.today, -daysAgo);
const lines = (header: string, rows: readonly string[]): string => [header, ...rows].join('\n');

const baselineSeatOnApp = (ctx: DemoRunContext, applicationKey: string, employeeCode: string): DemoSeat | undefined => {
  const appPlans = new Set(
    ctx.fixture.applications.find((app) => app.key === applicationKey)?.plans.map((plan) => plan.key) ?? [],
  );
  const appSubs = new Set(
    ctx.fixture.subscriptions
      .filter((sub) => {
        const subPlans = sub.plan ? [sub.plan] : (sub.lines?.map((line) => line.plan) ?? []);
        return subPlans.some((planKey) => appPlans.has(planKey));
      })
      .map((sub) => sub.key),
  );

  return ctx.fixture.seats.find((seat) => seat.holder === employeeCode && appSubs.has(seat.subscription));
};

const hasBaselineSeatOnApp = (ctx: DemoRunContext, applicationKey: string, employeeCode: string): boolean =>
  baselineSeatOnApp(ctx, applicationKey, employeeCode) !== undefined;

/** Never date a baseline seat holder's activity before their seat's valid_from (early-month startMonthsAgo < 93d). */
const activityDayOf = (ctx: DemoRunContext, spec: DemoUsageSource, identifier: string, daysAgo: number): string => {
  const day = dayOf(ctx, daysAgo);
  const person = personOf(ctx, identifier);
  const seat = person ? baselineSeatOnApp(ctx, spec.application, person.code) : undefined;
  if (!seat) return day;
  const granted = grantedOnOf(ctx, seat);
  return day < granted ? granted : day;
};

/** Debt 97 (`SPEC-DOT-5 §10`): seat holders keep fixture email; non-seat holders use `emailOf` so overrides match `work_email`. */
const reportEmailOf = (ctx: DemoRunContext, spec: DemoUsageSource, identifier: string): string => {
  const person = personOf(ctx, identifier);
  if (!person) return identifier;

  return hasBaselineSeatOnApp(ctx, spec.application, person.code) ? identifier : emailOf(ctx, person.code);
};

/** The one template of the dataset: `email,last_active_date`, the last day of activity (empty for a member with none). */
function generic(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows = spec.rows.map(
    (row) =>
      `${reportEmailOf(ctx, spec, row.identifier)},${row.lastActivityDaysAgo === null ? '' : activityDayOf(ctx, spec, row.identifier, row.lastActivityDaysAgo)}`,
  );

  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: {
      columns: { identifier: USAGE_REPORT_COLUMNS.identifier, lastActivityDate: USAGE_REPORT_COLUMNS.lastActivityDate },
      eventClasses: {},
      dateFormat: 'YYYY-MM-DD',
    },
    capabilities: { memberList: true, lastActivity: true, eventDetail: false },
    evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    timeZone: 'Asia/Ho_Chi_Minh',
    fileName: `${ctx.fixture.marker}-${spec.key}-usage.csv`,
    content: lines(`${USAGE_REPORT_COLUMNS.identifier},${USAGE_REPORT_COLUMNS.lastActivityDate}`, rows),
    expectedInvalid: 0,
  };
}

const M365_HEADER =
  'Report Refresh Date,User Principal Name,Display Name,Is Deleted,Deleted Date,Has Exchange License,Has OneDrive License,Has SharePoint License,Has Skype For Business License,Has Yammer License,Has Teams License,Exchange Last Activity Date,OneDrive Last Activity Date,SharePoint Last Activity Date,Skype For Business Last Activity Date,Yammer Last Activity Date,Teams Last Activity Date,Exchange License Assign Date,OneDrive License Assign Date,SharePoint License Assign Date,Skype For Business License Assign Date,Yammer License Assign Date,Teams License Assign Date,Assigned Products';

/** Microsoft 365 `Office 365 active user detail` (header of the documentation): the column read is the last activity of Exchange, which everybody uses. */
function m365(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const assigned = dayOf(ctx, 130);
  const rows = spec.rows.map((row) => {
    const email = reportEmailOf(ctx, spec, row.identifier);
    const last =
      row.lastActivityDaysAgo === null ? '' : activityDayOf(ctx, spec, row.identifier, row.lastActivityDaysAgo);
    const teams =
      row.lastActivityDaysAgo === null
        ? ''
        : activityDayOf(ctx, spec, row.identifier, Math.max(0, row.lastActivityDaysAgo - 1));
    const cells = [
      dayOf(ctx, spec.windowToDaysAgo),
      email,
      nameOf(ctx, row.identifier),
      'False',
      '',
      'True',
      'True',
      'True',
      'False',
      'False',
      'True',
      last,
      '',
      '',
      '',
      '',
      teams,
      assigned,
      assigned,
      assigned,
      '',
      '',
      assigned,
      'MICROSOFT 365 BUSINESS STANDARD',
    ];

    return cells.map(csvCell).join(',');
  });

  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: {
      columns: { identifier: 'User Principal Name', lastActivityDate: 'Exchange Last Activity Date' },
      eventClasses: {},
      dateFormat: 'YYYY-MM-DD',
    },
    capabilities: { memberList: true, lastActivity: true, eventDetail: false },
    evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    timeZone: 'UTC',
    fileName: 'm365-office365-active-user-detail-D30.csv',
    content: lines(M365_HEADER, rows),
    expectedInvalid: 0,
  };
}

const JIRA_COLUMN = 'Last seen in Jira - saas-sentry-demo';

/** Atlassian `Export users`: the last seen of the Jira workspace, empty or the word "Never" for a person who never came in. */
function jira(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows = spec.rows.map((row, index) => {
    const email = reportEmailOf(ctx, spec, row.identifier);
    const seen = row.never
      ? 'Never'
      : row.lastActivityDaysAgo === null
        ? ''
        : activityDayOf(ctx, spec, row.identifier, row.lastActivityDaysAgo);
    const cells = [
      `712020:0000demo-${String(index + 1).padStart(4, '0')}`,
      nameOf(ctx, row.identifier),
      email,
      'Active',
      dayOf(ctx, 130),
      'None',
      seen,
      'User',
      'jira-users-saas-sentry-demo',
    ];

    return cells.map(csvCell).join(',');
  });

  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: {
      columns: { identifier: 'Email', lastActivityDate: JIRA_COLUMN },
      eventClasses: {},
      dateFormat: 'YYYY-MM-DD',
    },
    capabilities: { memberList: true, lastActivity: true, eventDetail: false },
    evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    timeZone: 'UTC',
    fileName: 'atlassian-export-users.csv',
    content: lines(
      `User ID,User name,Email,User status,Added to org,Org role,${JIRA_COLUMN},Role - Jira - saas-sentry-demo,Group membership`,
      rows,
    ),
    expectedInvalid: spec.rows.filter((row) => row.never).length,
  };
}

/** Figma `Activity log` (Organization): one event per line, the sign-in is no activity. The names of the columns follow the description of the vendor. */
function figma(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows: string[] = [];
  const event = (type: string, row: Row, daysAgo: number, time: string) =>
    rows.push(
      [
        type,
        nameOf(ctx, row.identifier),
        reportEmailOf(ctx, spec, row.identifier),
        `${activityDayOf(ctx, spec, row.identifier, daysAgo)} ${time}`,
        type === 'Signed in' ? '' : 'Figma Design',
        type === 'Signed in' ? '' : 'Design Team',
      ]
        .map(csvCell)
        .join(','),
    );
  for (const row of spec.rows) {
    if (row.lastActivityDaysAgo === null) continue;
    event('Viewed file', row, row.lastActivityDaysAgo, '08:15:02');
    if (row.lastActivityDaysAgo + 1 <= spec.windowFromDaysAgo)
      event('Edited file', row, row.lastActivityDaysAgo + 1, '03:40:11');
    if (row.lastActivityDaysAgo <= 10) event('Signed in', row, row.lastActivityDaysAgo, '02:00:41');
  }

  return {
    identifierType: 'EMAIL',
    reportShape: 'EVENT',
    template: {
      columns: { identifier: 'Email', date: 'Date (UTC)', eventType: 'Event' },
      eventClasses: { 'Viewed file': 'VALUE', 'Edited file': 'VALUE', 'Signed in': 'AUTH_ONLY' },
      dateFormat: 'YYYY-MM-DD',
    },
    capabilities: { memberList: false, lastActivity: false, eventDetail: true },
    evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    timeZone: 'UTC',
    fileName: 'figma-activity-log.csv',
    content: lines('Event,Team member,Email,Date (UTC),Product,Team', rows),
    expectedInvalid: 0,
  };
}

const splitName = (full: string): { first: string; last: string } => {
  const parts = full.trim().split(/\s+/);

  return { first: parts[parts.length - 1] ?? '', last: parts.slice(0, -1).join(' ') };
};

/** Adobe `Export users list to CSV` (fields of the documentation): a roster with no activity, so it can only tell who is a member. */
function adobe(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows = spec.rows.map((row) => {
    const email = reportEmailOf(ctx, spec, row.identifier);
    const { first, last } = splitName(nameOf(ctx, row.identifier));
    const cells = [
      'Adobe ID',
      email,
      ctx.fixture.emailDomain,
      email,
      first,
      last,
      'VN',
      '',
      'Creative Cloud All Apps',
      '',
      '',
      'Design',
      '',
      '',
      '',
      '',
      'Adobe Express',
    ];

    return cells.map(csvCell).join(',');
  });

  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: { columns: { identifier: 'Email' }, eventClasses: {}, dateFormat: 'YYYY-MM-DD' },
    capabilities: { memberList: true, lastActivity: false, eventDetail: false },
    evidenceDirection: 'POSITIVE_ONLY',
    timeZone: 'UTC',
    fileName: 'adobe-admin-users.csv',
    content: lines(
      'Identity Type,Username,Domain,Email,First Name,Last Name,Country Code,ID,Product Configurations,Admin Roles,Product Configurations Administered,User Groups,User Groups Administered,Enterprise Products,Products Administered,Developer Access,Auto Assigned Products',
      rows,
    ),
    expectedInvalid: 0,
  };
}

/** GitHub organization `People › Export`: the vendor does not publish the columns, so the structure is the one its description gives (members, role, 2FA). */
function github(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows = spec.rows.map((row) => {
    const email = reportEmailOf(ctx, spec, row.identifier);
    return [email.split('@')[0], nameOf(ctx, row.identifier), email, 'member', 'true'].map(csvCell).join(',');
  });

  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: { columns: { identifier: 'Email' }, eventClasses: {}, dateFormat: 'YYYY-MM-DD' },
    capabilities: { memberList: true, lastActivity: false, eventDetail: false },
    evidenceDirection: 'POSITIVE_ONLY',
    timeZone: 'UTC',
    fileName: 'github-org-members.csv',
    content: lines('Username,Display name,Email,Role,Two-factor', rows),
    expectedInvalid: 0,
  };
}

/** ChatGPT Business `Members › Export CSV` (real header): who is in the workspace and with which seat, no activity. */
function chatgpt(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows = spec.rows.map((row) =>
    [nameOf(ctx, row.identifier), reportEmailOf(ctx, spec, row.identifier), 'standard-user', 'default']
      .map(csvCell)
      .join(','),
  );

  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: { columns: { identifier: 'email' }, eventClasses: {}, dateFormat: 'YYYY-MM-DD' },
    capabilities: { memberList: true, lastActivity: false, eventDetail: false },
    evidenceDirection: 'POSITIVE_ONLY',
    timeZone: 'UTC',
    fileName: 'active-members.csv',
    content: lines('name,email,role,seat_type', rows),
    expectedInvalid: 0,
  };
}

function chatgptLeaderboard(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  const rows = spec.rows.map((row, index) =>
    [
      index + 1,
      `user-DEMO-${index + 1}`,
      nameOf(ctx, row.identifier),
      reportEmailOf(ctx, spec, row.identifier),
      0,
      0,
      'USD',
      row.activityAmount ?? 0,
      0,
    ]
      .map((value) => csvCell(String(value)))
      .join(','),
  );
  return {
    identifierType: 'EMAIL',
    reportShape: 'AGGREGATE',
    template: {
      columns: { identifier: 'Email', activityAmount: 'Tokens' },
      activityThreshold: 0,
      eventClasses: {},
      dateFormat: 'YYYY-MM-DD',
    },
    capabilities: { memberList: false, lastActivity: false, eventDetail: false },
    evidenceDirection: 'POSITIVE_AND_NEGATIVE',
    timeZone: 'UTC',
    fileName: `leaderboard-users_workspace-saoviet_${dayOf(ctx, spec.windowFromDaysAgo)}-to-${dayOf(ctx, spec.windowToDaysAgo)}.csv`,
    content: lines(
      'Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code',
      rows,
    ),
    expectedInvalid: 0,
  };
}

/** The file, the template and the capabilities of a source of the fixture. */
export function vendorFileOf(ctx: DemoRunContext, spec: DemoUsageSource): VendorFile {
  switch (spec.profile ?? 'GENERIC') {
    case 'M365_ACTIVE_USERS':
      return m365(ctx, spec);
    case 'JIRA_EXPORT_USERS':
      return jira(ctx, spec);
    case 'FIGMA_ACTIVITY_LOG':
      return figma(ctx, spec);
    case 'ADOBE_ADMIN_USERS':
      return adobe(ctx, spec);
    case 'GITHUB_MEMBERS':
      return github(ctx, spec);
    case 'CHATGPT_MEMBERS':
      return chatgpt(ctx, spec);
    case 'CHATGPT_LEADERBOARD':
      return chatgptLeaderboard(ctx, spec);
    case 'GENERIC':
      return generic(ctx, spec);
  }
}
