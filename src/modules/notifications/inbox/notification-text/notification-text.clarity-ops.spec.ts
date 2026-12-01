import { renderNotificationText } from './inbox-notification-text.policy';
import type { NotificationLocale } from './notification-text.types';

const AN = '00000000-0000-0000-0000-000000000001';
const DES = '00000000-0000-0000-0000-000000000004';
const NEW_DEPT = '00000000-0000-0000-0000-000000000005';
const CASE_ID = '00000000-0000-0000-0000-000000000006';
const PLAN = '00000000-0000-0000-0000-000000000007';
const APP = '00000000-0000-0000-0000-000000000008';
const NAMES = new Map([
  ['EMPLOYEE:' + AN, 'Nguyễn Văn An'],
  ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
  ['DEPARTMENT:' + DES, 'Thiết kế'],
  ['DEPARTMENT:' + NEW_DEPT, 'Kỹ thuật'],
  ['PLAN:' + PLAN, 'Figma – Professional'],
  ['APPLICATION:' + APP, 'Figma'],
]);

describe('Ops and personnel notification texts (notify-clarity)', () => {
  it('renders departure and transfer notices with :person and department (T8, vi and en)', () => {
    const cases: readonly [
      Parameters<typeof renderNotificationText>[0],
      Record<string, unknown>,
      NotificationLocale,
      string,
    ][] = [
      [
        'REVOCATION_OVERDUE',
        { caseId: CASE_ID, employeeId: AN, dueOn: '2026-10-01', rightCount: 2, departmentId: DES },
        'vi',
        'Nguyễn Văn An (NV0001), phòng Thiết kế, đã nghỉ việc nhưng còn 2 quyền phần mềm chưa được thu hồi, đã quá hạn 01/10/2026. Vui lòng xử lý ngay.',
      ],
      [
        'REVOCATION_OVERDUE',
        { caseId: CASE_ID, employeeId: AN, dueOn: '2026-10-01', rightCount: 2, departmentId: null },
        'en',
        'Nguyễn Văn An (NV0001) has left but 2 software rights are still not revoked, past the deadline of 01 Oct 2026. Please act now.',
      ],
      [
        'ACCOUNT_LOCK_OVERDUE',
        { caseId: CASE_ID, employeeId: AN, blockedOn: '2026-10-01', departmentId: DES },
        'vi',
        'Nguyễn Văn An (NV0001), phòng Thiết kế, bị chặn truy cập từ 01/10/2026 nhưng việc khóa tài khoản công ty (đặt lại mật khẩu hộp thư, đăng xuất mọi phiên) vẫn chưa được ghi nhận. Vui lòng thực hiện và ghi nhận ngay.',
      ],
      [
        'ACCOUNT_LOCK_OVERDUE',
        { caseId: CASE_ID, employeeId: AN, blockedOn: '2026-10-01', departmentId: DES },
        'en',
        'Nguyễn Văn An (NV0001), department Thiết kế, has been blocked since 01 Oct 2026, but locking the company account (reset the mailbox password, sign out every session) is still not recorded. Please do it and record it now.',
      ],
      [
        'DEPARTURE_ACCESS_BLOCKED',
        { caseId: CASE_ID, employeeId: AN, blockedOn: '2026-10-01', audience: 'SUPER_ADMIN', departmentId: DES },
        'vi',
        'Nguyễn Văn An (NV0001), phòng Thiết kế, bị từ chối truy cập từ 01/10/2026. Vui lòng đánh dấu người này đã nghỉ việc.',
      ],
      [
        'DEPARTURE_ACCESS_BLOCKED',
        { caseId: CASE_ID, employeeId: AN, blockedOn: '2026-10-01', audience: 'SUPER_ADMIN', departmentId: DES },
        'en',
        'Nguyễn Văn An (NV0001), department Thiết kế, is refused access from 01 Oct 2026. Please mark this person as left.',
      ],
      [
        'TRANSFER_RIGHTS_REVOKING',
        { transferId: CASE_ID, employeeId: AN, rightCount: 3, toDepartmentId: NEW_DEPT },
        'vi',
        'Thời gian giữ quyền đã hết; 3 quyền phần mềm của Nguyễn Văn An (NV0001) thuộc phòng cũ đang được thu hồi (đã chuyển sang phòng Kỹ thuật).',
      ],
      [
        'TRANSFER_RIGHTS_REVOKING',
        { transferId: CASE_ID, employeeId: AN, rightCount: 3, toDepartmentId: NEW_DEPT },
        'en',
        'The grace period is over; 3 software rights of Nguyễn Văn An (NV0001) from the old department are being revoked (moved to Kỹ thuật).',
      ],
      [
        'ABRUPT_DEPARTURE_RECORDED',
        { caseId: CASE_ID, employeeId: AN, effectiveOn: '2026-10-01', departmentId: DES },
        'vi',
        'Nguyễn Văn An (NV0001), phòng Thiết kế, nghỉ việc đột xuất, có hiệu lực từ 01/10/2026. Truy cập của người này đã bị chặn; cần khóa tài khoản công ty và thu hồi quyền phần mềm.',
      ],
      [
        'ABRUPT_DEPARTURE_RECORDED',
        { caseId: CASE_ID, employeeId: AN, effectiveOn: '2026-10-01', departmentId: DES },
        'en',
        'Nguyễn Văn An (NV0001), department Thiết kế, is leaving abruptly, effective 01 Oct 2026. Their access has been blocked; the company account must be locked and software access revoked.',
      ],
    ];

    for (const [code, params, locale, message] of cases) {
      expect(renderNotificationText(code, params, locale, NAMES).message).toBe(message);
    }
  });

  it('renders LEAVER_K1_ACCESS_RUNS_ON and UNPLACED_WORK_* with :person, department, and plan (T9, vi and en)', () => {
    const cases: readonly [
      Parameters<typeof renderNotificationText>[0],
      Record<string, unknown>,
      NotificationLocale,
      string,
    ][] = [
      [
        'LEAVER_K1_ACCESS_RUNS_ON',
        {
          taskId: CASE_ID,
          assignmentId: CASE_ID,
          employeeId: AN,
          planId: PLAN,
          accessUntil: '2026-11-30',
          departmentId: DES,
        },
        'vi',
        'Việc hủy gia hạn Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, đã được ghi nhận, nhưng người này vẫn dùng được phần mềm đến hết 30/11/2026 (hết kỳ đã thanh toán).',
      ],
      [
        'LEAVER_K1_ACCESS_RUNS_ON',
        { taskId: CASE_ID, assignmentId: CASE_ID, employeeId: AN, planId: PLAN, accessUntil: '2026-11-30' },
        'en',
        'The renewal of Figma – Professional for Nguyễn Văn An (NV0001) has been cancelled, but the person can still use the software until 30 Nov 2026 (end of the paid period).',
      ],
      [
        'UNPLACED_WORK_WAITING',
        { workKind: 'PROVISIONING_TASK', workId: CASE_ID, employeeId: AN, planId: PLAN },
        'vi',
        'Công việc (tác vụ thu hồi quyền Figma – Professional) của Nguyễn Văn An (NV0001) chưa có IT Admin xử lý. Vui lòng chỉ định IT Admin cho việc này.',
      ],
      [
        'UNPLACED_WORK_WAITING',
        { workKind: 'PROVISIONING_TASK', workId: CASE_ID, employeeId: AN },
        'en',
        'Work (revocation task) for Nguyễn Văn An (NV0001) has no acting IT Admin. Please designate an IT Admin for it.',
      ],
      [
        'UNPLACED_WORK_DESIGNATED',
        { workKind: 'PROVISIONING_TASK', workId: CASE_ID, employeeId: AN },
        'vi',
        'Bạn được chỉ định làm IT Admin xử lý tác vụ thu hồi quyền của Nguyễn Văn An (NV0001).',
      ],
      [
        'UNPLACED_WORK_DESIGNATED',
        { workKind: 'PROVISIONING_TASK', workId: CASE_ID, employeeId: AN },
        'en',
        'You were designated as IT Admin for the revocation task of Nguyễn Văn An (NV0001).',
      ],
    ];
    for (const [code, params, locale, message] of cases) {
      expect(renderNotificationText(code, params, locale, NAMES).message).toBe(message);
    }
  });

  it('renders REVOCATION_TASK_OPENED for IT_ADMIN and SUPER_ADMIN, with and without notBefore, across all 3 sources (T10, vi and en)', () => {
    const cases: readonly [Record<string, unknown>, NotificationLocale, string, string][] = [
      [
        {
          taskId: CASE_ID,
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'RETURN',
          notBefore: null,
          audience: 'IT_ADMIN',
        },
        'vi',
        'Có tác vụ thu hồi quyền mới',
        'Có tác vụ thu hồi quyền Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, vì nhân viên trả quyền. Vui lòng thu hồi ở nhà cung cấp và ghi nhận khi xong.',
      ],
      [
        {
          taskId: CASE_ID,
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'GHOST_SEAT',
          notBefore: '2026-12-10',
          audience: 'IT_ADMIN',
        },
        'vi',
        'Có tác vụ thu hồi quyền mới',
        'Có tác vụ thu hồi quyền Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, vì trưởng phòng quyết thu hồi chỗ ít được sử dụng. Không thu hồi trước ngày 10/12/2026. Vui lòng thu hồi ở nhà cung cấp và ghi nhận khi xong.',
      ],
      [
        {
          taskId: CASE_ID,
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'MANAGER_NOT_NEEDED',
          notBefore: '2026-12-10',
          audience: 'IT_ADMIN',
        },
        'en',
        'New revocation task',
        'There is a new task to revoke Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, because the head confirmed it is no longer needed. Do not revoke before 10 Dec 2026. Please revoke it at the vendor and record it when done.',
      ],
      [
        {
          taskId: CASE_ID,
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'RETURN',
          notBefore: null,
          audience: 'SUPER_ADMIN',
        },
        'vi',
        'Tác vụ thu hồi quyền chờ chỉ định IT Admin làm thay',
        'Có tác vụ thu hồi quyền Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, vì nhân viên trả quyền, nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.',
      ],
      [
        {
          taskId: CASE_ID,
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'RETURN',
          notBefore: null,
          audience: 'SUPER_ADMIN',
        },
        'en',
        'A revocation task waits for a substitute IT Admin',
        'There is a new task to revoke Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, because the holder returned it, but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.',
      ],
    ];
    for (const [params, locale, title, message] of cases) {
      expect(renderNotificationText('REVOCATION_TASK_OPENED', params, locale, NAMES)).toEqual({
        title,
        message,
      });
    }
  });

  it('renders USAGE_SOURCE_STALE for IT_ADMIN, SUPER_ADMIN, and legacy params (T11, vi and en)', () => {
    const base = { applicationId: APP, source: 'Okta CSV', coverageTo: '2026-11-10', freshnessDays: 9 };
    expect(
      renderNotificationText('USAGE_SOURCE_STALE', { ...base, audience: 'SUPER_ADMIN' }, 'vi', NAMES).message,
    ).toBe(
      'Nguồn "Okta CSV" của Figma chỉ có dữ liệu đến 10/11/2026 (cũ 9 ngày) và ứng dụng chưa có IT Admin phụ trách dùng được. Vui lòng đổi IT Admin phụ trách ứng dụng để người đó nhập báo cáo mới.',
    );
    expect(
      renderNotificationText('USAGE_SOURCE_STALE', { ...base, audience: 'SUPER_ADMIN' }, 'en', NAMES).message,
    ).toBe(
      'The source "Okta CSV" for Figma only covers data up to 10 Nov 2026 (9 days old) and the application has no usable IT Admin in charge. Please change the IT Admin in charge of the application so they import a newer report.',
    );
    expect(renderNotificationText('USAGE_SOURCE_STALE', base, 'vi', NAMES).message).toBe(
      'Nguồn "Okta CSV" của Figma chỉ có dữ liệu đến 10/11/2026 (cũ 9 ngày), nên chưa thể xác định chỗ nào không được dùng. Vui lòng nhập báo cáo mới.',
    );
    expect(renderNotificationText('USAGE_SOURCE_STALE', base, 'en', NAMES).message).toBe(
      'The source "Okta CSV" for Figma only covers data up to 10 Nov 2026 (9 days old), so unused seats cannot be determined yet. Please import a newer report.',
    );
  });
});
