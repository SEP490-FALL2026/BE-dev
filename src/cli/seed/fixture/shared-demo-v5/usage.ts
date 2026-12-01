import type { DemoFixture, DemoPersonnelEvent, DemoUsageSource } from '../demo-fixture.types';
import { ORGANIZATION_V5 } from './organization';

const DOMAIN = 'saoviet.example';
const mail = (code: string): string => {
  const found = ORGANIZATION_V5.people.find((person) => person.code === code);
  if (!found) throw new Error(`The usage fixture names a person it does not declare: ${code}`);

  return `${found.email}@${DOMAIN}`;
};
const row = (code: string, lastActivityDaysAgo: number | null) => ({ identifier: mail(code), lastActivityDaysAgo });

/*
 * The usage the vendors report (SEED-TABLE §3.10), imported by the IT Admin in charge as a file of the template: the window is 120 days ending
 * yesterday, and a person's days of inactivity are counted from its end (a row of N days ago is N - 1 days idle). Thresholds: 30, 60, 90 days.
 *
 * - G3 (never used): ENG5·Jira and DESH·Adobe hold a baseline seat and have no row.
 * - G4 (idle for long): FINH·Figma 95 days (Action), DESH·Canva 79 (Review), FIN1·Jira 65 (Review, exempted for 90 days by the head).
 * - Traps that must give nothing: FIN1·Figma (a seat 5 days old), CEO·Figma (the file names an identity nobody could tie), and the seats the
 *   Requests granted today (too new to judge).
 * - Slack and Zoom have no source: a communication application takes none (`USAGE_SOURCE.COMMUNICATION_APP`), so FIN2·Zoom and FINH·Slack of
 *   SEED-TABLE move to FIN1·Jira and CEO·Figma (D-24).
 * - GitHub is reported by a file 10 days old: older than a week, so its source is stale and its seats are left out of the rules (SEED-TABLE §3.10).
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
  source('figma', 'figma', '[W8] Figma — xuất từ trang quản trị', 'NV-ITA2', 'Mở hoặc chỉnh sửa tệp thiết kế', [
    row('NV-FINH', 96),
    row('NV-ENG4', 4),
    row('NV-ITA2', 2),
    row('NV-FIN1', 3),
    // The identity of the Spending Approver in the report is one nobody could tie to the company: he has no row of his own.
    { identifier: 'an.nguyen@saoviet-old.example', lastActivityDaysAgo: 100 },
  ]),
  source('canva', 'canva', '[W8] Canva — xuất từ Canva Teams', 'NV-ITA2', 'Mở hoặc chỉnh sửa thiết kế', [
    row('NV-DESH', 80),
    row('NV-ITA2', 3),
  ]),
  source('adobe', 'adobe', '[W8] Adobe — Admin Console', 'NV-ITA2', 'Mở một ứng dụng Creative Cloud', [
    row('NV-ITA2', 4),
  ]),
  source('jira', 'jira', '[W8] Jira — xuất từ Atlassian admin', 'NV-ITA1', 'Xem hoặc cập nhật issue', [
    row('NV-ITA1', 1),
    row('NV-ENGH', 3),
    row('NV-FIN1', 66),
  ]),
  source(
    'github',
    'github',
    '[W8] GitHub — xuất tay',
    'NV-ITA1',
    'Đẩy mã hoặc mở pull request',
    [row('NV-ENGH', 12), row('NV-ENG4', 15), row('NV-ITA1', 20), row('NV-ENG5', 90)],
    { windowFromDaysAgo: 100, windowToDaysAgo: 10, notice: 'SYSTEM_SENT' },
  ),
];

const PERSONNEL: DemoPersonnelEvent[] = [
  // IT Admin who leaves on the third working day from today: the handover to ITA1 is S3b2.
  { kind: 'OFFBOARDING', employee: 'NV-ITA3', lastDayInWorkingDays: 3 },
  // Notice of departure with a last working day ahead: their seats and open Requests stay until the day (SEED-TABLE §3.7).
  { kind: 'OFFBOARDING', employee: 'NV-DES3', lastDayInWorkingDays: 3 },
  { kind: 'OFFBOARDING', employee: 'NV-FIN2', lastDayInWorkingDays: 10 },
  // Transfer DES -> FIN effective tomorrow, the earliest day a person placed today can move (SEED-TABLE §3.8); he has no open Request.
  { kind: 'TRANSFER', employee: 'NV-DES4', toDepartment: 'FIN', effectiveInDays: 1 },
];

export const USAGE_V5: Pick<DemoFixture, 'usageSources' | 'ghostDecisions' | 'personnel' | 'abruptDeparture'> = {
  usageSources: SOURCES,
  // The head of Finance decides two of what the rules raised (SEED-TABLE §3.10): the Figma seat idle for 95 days is reclaimed (7 days of grace),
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
  ],
  personnel: PERSONNEL,
  // The person who leaves suddenly: access is blocked today, after the three Requests he sent (R48 to R50) so that a job cancels them.
  abruptDeparture: { kind: 'OFFBOARDING', employee: 'NV-ENG4' },
};
