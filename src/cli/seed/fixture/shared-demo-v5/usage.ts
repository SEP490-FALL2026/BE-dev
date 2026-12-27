import type { DemoFixture, DemoPersonnelEvent, DemoUsageSource } from '../demo-fixture.types';
import { ORGANIZATION_V5 } from './organization';

const DOMAIN = 'saoviet.example';
const mail = (code: string): string => {
  const found = ORGANIZATION_V5.people.find((person) => person.code === code);
  if (!found) throw new Error(`The usage fixture names a person it does not declare: ${code}`);

  return `${found.email}@${DOMAIN}`;
};
const row = (code: string, lastActivityDaysAgo: number | null) => ({ identifier: mail(code), lastActivityDaysAgo });
/** A member the vendor writes "Never" for, in the column of the last activity. */
const never = (code: string) => ({ identifier: mail(code), lastActivityDaysAgo: null, never: true as const });
const amount = (code: string, activityAmount: number) => ({ ...row(code, null), activityAmount });
const CHATGPT_WINDOWS = [
  [120, 76],
  [75, 46],
  [45, 16],
  [15, 1],
] as const;
const CHATGPT_MEMBERS = ['NV-ITA1', 'NV-FIN1', 'NV-ENG1', 'NV-ITA2', 'NV-ENG3'].map((code) => row(code, null));
const CHATGPT_TOKENS: DemoUsageSource['rows'][] = [
  [amount('NV-ITA1', 1000), amount('NV-FIN1', 1000), amount('NV-ITA2', 0), amount('NV-ENG3', 0)],
  [amount('NV-ITA1', 1000), amount('NV-FIN1', 0), amount('NV-ITA2', 0), amount('NV-ENG3', 0)],
  [amount('NV-ITA1', 1000), amount('NV-ENG1', 1000), amount('NV-ITA2', 0), amount('NV-ENG3', 0)],
  [amount('NV-ITA1', 1000), amount('NV-ENG1', 1000), amount('NV-ITA2', 0), amount('NV-ENG3', 0)],
];

/*
 * The usage the vendors report (SEED-TABLE §3.10), as files in the formats the vendors really give (`vendor-files.ts`, research of 02/12) and as the
 * template of today can read them. The IT Admin in charge imports each: the window is 120 days ending yesterday, and a person's days of inactivity are
 * counted from its end (a row of N days ago is N - 1 days idle). Thresholds: 30, 60, 90 days. What each vendor can tell sets what its file can detect:
 *
 * - Microsoft 365 (`Exchange Last Activity Date`, activity and absence): every holder has a recent row except the two cases. G3 (never used): ITA2, a member
 *   with an empty date. G4 (idle for long): DESH, 79 days (Review); FIN1 40 days and CEO 44 days (Watch: only IT sees them and may push them early to the head). ENG3's seat is granted today, so it has no row and is too new to judge.
 * - Jira (`Last seen in Jira`): G3 ENG5 (the word "Never": a row the template cannot read as a date, left out of the import, so absent), G4 FIN1 65 days
 *   (Review, exempted for 90 days by the head); ENG2 holds a seat granted today, with an empty date: too new. The grant for DES2 failed in R45.
 * - Figma (activity log, an event on each line; assumption: the log is the full log of the workspace, a person with no event in the window did nothing):
 *   G4 FINH 95 days (Action, reclaimed with default 0-day grace); FIN1·Figma (a seat 5 days old) and CEO·Figma (the file names an identity nobody could tie)
 *   give nothing.
 * - GitHub (a roster exported 10 days ago): the source is stale, its seats are left out of
 *   the rules. ChatGPT pairs Members with Tokens Leaderboard reports for four windows; Tokens including Chat remains unverified.
 * - Canva (Teams) has no report by person: no source. Google Workspace and Claude Team take none.
 */
const source = (
  key: string,
  application: string,
  name: string,
  importer: string,
  definition: string,
  rows: DemoUsageSource['rows'],
  window: Pick<DemoUsageSource, 'windowFromDaysAgo' | 'windowToDaysAgo' | 'notice'> = {
    windowFromDaysAgo: 120,
    windowToDaysAgo: 1,
    notice: 'CONFIRMED_DELIVERED',
  },
): DemoUsageSource => ({ key, application, name, importer, activityDefinition: definition, rows, ...window });

const SOURCES: DemoUsageSource[] = [
  {
    ...source(
      'figma',
      'figma',
      '[W8] Figma — nhật ký hoạt động (Organization)',
      'NV-ITA2',
      'Xem hoặc sửa tệp thiết kế trong nhật ký hoạt động. Giả định: nhật ký là nhật ký đầy đủ của workspace trong cửa sổ, người không có sự kiện nào trong cửa sổ là không hoạt động; đăng nhập không tính là hoạt động.',
      [
        row('NV-FINH', 93),
        row('NV-ENG4', 4),
        row('NV-HCN2', 93),
        row('NV-FIN1', null),
        row('NV-ITA1', 3),
        // The identity of the Spending Approver in the report is one nobody could tie to the company: he has no row of his own.
        { identifier: 'an.nguyen@saoviet-old.example', lastActivityDaysAgo: 100 },
      ],
    ),
    profile: 'FIGMA_ACTIVITY_LOG',
  },
  {
    ...source(
      'm365',
      'm365',
      '[W8] Microsoft 365 — báo cáo Office 365 active user detail',
      'NV-ITA1',
      'Có hoạt động Exchange (thư) trong ngày; ngày hoạt động cuối đọc từ cột Exchange Last Activity Date.',
      [
        row('NV-ITA1', 1),
        row('NV-HCN1', null),
        // Idle 46 days (Watch): with ENGH·Jira, the IT Admin of Engineering (ITA1) and its head (ENGH) can show the push early twice alone.
        row('NV-ENGH', 47),
        row('NV-FINH', 4),
        // Idle 40 days: between the Watch (30) and Review (60) thresholds, a MONITOR recommendation only the IT Admin sees, for the push early to the head.
        row('NV-FIN1', 41),
        // Idle 44 days (Watch): a second case of the IT push early, to the queue of the head of Finance.
        row('NV-CEO', 45),
        row('NV-ITA3', 6),
        row('NV-DESH', 80),
        row('NV-DES2', 93),
      ],
    ),
    profile: 'M365_ACTIVE_USERS',
  },
  {
    ...source(
      'jira',
      'jira',
      '[W8] Jira — xuất người dùng từ Atlassian admin',
      'NV-ITA1',
      'Xem workspace Jira ít nhất 2 giây; ngày cuối đọc từ cột Last seen in Jira.',
      [
        row('NV-ITA1', 1),
        // Idle 35 days (Watch): a third case of the push early, to the head's own queue (a head decides their own seat with a reason).
        row('NV-ENGH', 36),
        row('NV-FIN1', 66),
        row('NV-ITA2', 93),
        never('NV-ENG5'),
        row('NV-ENG2', null),
      ],
    ),
    profile: 'JIRA_EXPORT_USERS',
  },
  {
    ...source(
      'github',
      'github',
      '[W8] GitHub — danh sách thành viên tổ chức, xuất 10 ngày trước',
      'NV-ITA1',
      'Có tên trong tổ chức GitHub (chỉ danh sách thành viên; cấu trúc tệp suy từ mô tả của hãng).',
      [
        row('NV-ENGH', null),
        row('NV-ENG4', null),
        row('NV-ITA1', null),
        row('NV-ENG5', null),
        row('NV-ENG8', null),
        row('NV-ENG9', null),
      ],
      { windowFromDaysAgo: 100, windowToDaysAgo: 10, notice: 'SYSTEM_SENT' },
    ),
    profile: 'GITHUB_MEMBERS',
  },
  {
    ...source(
      'chatgpt',
      'chatgpt',
      'ChatGPT Business — Members (xuất CSV)',
      'NV-ITA1',
      'Có tên trong workspace ChatGPT Business (chỉ danh sách thành viên).',
      CHATGPT_MEMBERS,
    ),
    profile: 'CHATGPT_MEMBERS',
    imports: CHATGPT_WINDOWS.map(([, to]) => ({ fromDaysAgo: to, toDaysAgo: to, rows: CHATGPT_MEMBERS })),
  },
  {
    ...source(
      'chatgpt-leaderboard',
      'chatgpt',
      'ChatGPT Business — User leaderboard (Tokens)',
      'NV-ITA1',
      'Tokens trong khoảng báo cáo; chưa xác minh Tokens gồm Chat hay chỉ Codex.',
      CHATGPT_TOKENS[0],
    ),
    profile: 'CHATGPT_LEADERBOARD',
    rosterOf: 'chatgpt',
    imports: CHATGPT_WINDOWS.map(([from, to], index) => ({
      fromDaysAgo: from,
      toDaysAgo: to,
      rows: CHATGPT_TOKENS[index],
    })),
  },
];

const PERSONNEL: DemoPersonnelEvent[] = [
  { kind: 'LONG_LEAVE', employee: 'NV-DES2', returnInDays: 30 },
  // IT Admin who leaves on the third working day from today: the handover to ITA1 is S3b2.
  { kind: 'OFFBOARDING', employee: 'NV-ITA3', lastDayInWorkingDays: 3 },
  // Notice of departure with a last working day ahead: their seats and open Requests stay until the day (SEED-TABLE §3.7).
  { kind: 'OFFBOARDING', employee: 'NV-DES3', lastDayInWorkingDays: 3 },
  { kind: 'OFFBOARDING', employee: 'NV-FIN2', lastDayInWorkingDays: 10 },
  // Leaves suddenly today and nobody has handled it (MF-2): the record blocks access at once (BLOCK_NOW), the rights and the machine wait for IT. It comes after R51
  // and R52, which he sent, and the system closes R52 afterwards.
  { kind: 'OFFBOARDING', employee: 'NV-ENG6' },
  // ITO -> ENG effective today (MF-3, NV-ITO1 is placed from his hire date): phase REVOKING immediately, R53 is closed.
  { kind: 'TRANSFER', employee: 'NV-ITO1', toDepartment: 'ENG', effectiveInDays: 0 },
  // Transfer DES -> FIN effective in 7 days (>= D0+3b demo window, FIX-1 D); he has no open Request.
  { kind: 'TRANSFER', employee: 'NV-DES4', toDepartment: 'FIN', effectiveInDays: 7 },
  // Second PENDING transfer (ENG -> DES in 7 days) and 0-right EFFECTIVE transfer (ITO -> ENG today, auto-closes on first sweep).
  { kind: 'TRANSFER', employee: 'NV-ENG3', toDepartment: 'DES', effectiveInDays: 7 },
  { kind: 'TRANSFER', employee: 'NV-ITO2', toDepartment: 'ENG', effectiveInDays: 0 },
  // Second REVOKING transfer (ENG -> DES today, GitHub seat) and CLOSED transfer (ENG -> FIN today, GitHub revoked) per SPEC §14.4.
  { kind: 'TRANSFER', employee: 'NV-ENG8', toDepartment: 'DES', effectiveInDays: 0 },
  { kind: 'TRANSFER', employee: 'NV-ENG9', toDepartment: 'FIN', effectiveInDays: 0, closeAfterRevoke: true },
  // Two closed MF-2 departures (BLOCK_NOW + account-lock + mailbox-lock -> closedAt set by system) for VD-8.
  { kind: 'OFFBOARDING', employee: 'NV-ENG7', closeAfterBlock: true },
  { kind: 'OFFBOARDING', employee: 'NV-DES5', closeAfterBlock: true },
];

export const USAGE_V5: Pick<DemoFixture, 'usageSources' | 'ghostDecisions' | 'personnel' | 'abruptDeparture'> = {
  usageSources: SOURCES,
  // The head of Finance decides two of what the rules raised (SEED-TABLE §3.10): the Figma seat idle for 95 days is reclaimed (default 0-day grace),
  // the Jira seat idle for 65 days is exempted for 90 days. DESH·Canva and the two never-used seats stay waiting for the demo.
  ghostDecisions: [
    {
      holder: 'NV-FINH',
      application: 'figma',
      choice: 'RECLAIM',
      reason: 'Đã chuyển việc duyệt thiết kế sang công cụ khác từ quý trước.',
    },
    {
      holder: 'NV-FIN1',
      application: 'jira',
      choice: 'EXEMPT',
      reason: 'Theo dõi công việc đối soát theo mùa, sẽ dùng lại khi chốt quyết toán cuối năm.',
      exemptDays: 90,
    },
    {
      holder: 'NV-DESH',
      application: 'm365',
      choice: 'KEEP',
      reason: 'Trưởng phòng Thiết kế vẫn cần hộp thư công ty cho công việc phê duyệt định kỳ.',
    },
  ],
  personnel: PERSONNEL,
  // The person who leaves suddenly: access is blocked today, after the three Requests he sent (R48 to R50) so that a job cancels them.
  abruptDeparture: { kind: 'OFFBOARDING', employee: 'NV-ENG4' },
};
