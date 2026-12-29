import { renderNotificationText } from './inbox-notification-text.policy';
import type { NotificationLocale } from './notification-text.types';

const AN = '00000000-0000-0000-0000-000000000001';
const DES = '00000000-0000-0000-0000-000000000004';
const NEW_DEPT = '00000000-0000-0000-0000-000000000005';
const CASE_ID = '00000000-0000-0000-0000-000000000006';
const PLAN = '00000000-0000-0000-0000-000000000007';
const APP = '00000000-0000-0000-0000-000000000008';
const REQ = '00000000-0000-0000-0000-000000000009';
const NAMES = new Map([
  ['EMPLOYEE:' + AN, 'Nguyễn Văn An'],
  ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
  ['DEPARTMENT:' + DES, 'Thiết kế'],
  ['DEPARTMENT:' + NEW_DEPT, 'Kỹ thuật'],
  ['PLAN:' + PLAN, 'Figma Pro'],
  ['APPLICATION:' + APP, 'Figma'],
  ['REQUEST:' + REQ, 'YC-01'],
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
        'Nguyễn Văn An (NV0001), phòng Thiết kế, bị chặn truy cập từ 01/10/2026. Vui lòng đánh dấu người này đã nghỉ việc.',
      ],
      [
        'DEPARTURE_ACCESS_BLOCKED',
        { caseId: CASE_ID, employeeId: AN, blockedOn: '2026-10-01', audience: 'SUPER_ADMIN', departmentId: DES },
        'en',
        'Nguyễn Văn An (NV0001), department Thiết kế, is refused access from 01 Oct 2026. Please mark this person as left.',
      ],
      [
        'TRANSFER_RIGHTS_REVOKING',
        { transferId: CASE_ID, employeeId: AN, rightCount: 3, dueOn: '2026-12-14', audience: 'IT_ADMIN' },
        'vi',
        'Nguyễn Văn An (NV0001) chuyển phòng: quyền của phòng cũ (3 phần mềm) được thu hồi từ 14/12/2026.',
      ],
      [
        'TRANSFER_RIGHTS_REVOKING',
        { transferId: CASE_ID, employeeId: AN, rightCount: 3, dueOn: '2026-12-14', audience: 'IT_ADMIN' },
        'en',
        'Nguyễn Văn An (NV0001) moved department: the rights of the old department (3 software) are revoked from 14 Dec 2026.',
      ],
      [
        'TRANSFER_RIGHTS_REVOKING',
        { transferId: CASE_ID, employeeId: AN, rightCount: 3, dueOn: '2026-12-14', audience: 'MOVER' },
        'vi',
        'Quyền của phòng cũ (3 phần mềm) được thu hồi từ 14/12/2026. Cần dùng tiếp ở phòng mới thì gửi Request sau khi IT thu hồi xong.',
      ],
      [
        'TRANSFER_RIGHTS_REVOKING',
        { transferId: CASE_ID, employeeId: AN, rightCount: 3, dueOn: '2026-12-14', audience: 'MOVER' },
        'en',
        'The rights of the old department (3 software) are revoked from 14 Dec 2026. To keep using one in the new department, send a request after IT has revoked it.',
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

  it('prints department on EMPLOYEE_PROFILE_UPDATED and PERSONNEL_EVENT_RECORDED, and holder on STEP_SLA_NO_SUPERIOR (T15)', () => {
    expect(
      renderNotificationText('EMPLOYEE_PROFILE_UPDATED', { employeeId: AN, departmentId: DES }, 'vi', NAMES).message,
    ).toBe(
      'Hồ sơ của Nguyễn Văn An, phòng Thiết kế, vừa được cập nhật thông tin chính thức. Hãy mở hồ sơ để xem nội dung mới.',
    );
    expect(
      renderNotificationText('EMPLOYEE_PROFILE_UPDATED', { employeeId: AN, departmentId: DES }, 'en', NAMES).message,
    ).toBe(
      "The official details in Nguyễn Văn An's profile (department Thiết kế) were updated. Open the profile to see the new details.",
    );

    const personnelCases: readonly [string, NotificationLocale, string][] = [
      ['TRANSFER_RECORDED', 'vi', 'Nguyễn Văn An: được điều chuyển sang phòng Thiết kế, có hiệu lực từ 01/10/2026.'],
      ['TRANSFER_RECORDED', 'en', 'Nguyễn Văn An: was transferred to Thiết kế, effective 01 Oct 2026.'],
      ['TRANSFER_RESCHEDULED', 'vi', 'Nguyễn Văn An: lịch điều chuyển sang phòng Thiết kế đổi sang ngày 01/10/2026.'],
      ['TRANSFER_RESCHEDULED', 'en', 'Nguyễn Văn An: transfer to Thiết kế rescheduled to 01 Oct 2026.'],
      ['TRANSFER_CANCELLED', 'vi', 'Nguyễn Văn An: điều chuyển sang phòng Thiết kế dự kiến ngày 01/10/2026 đã bị hủy.'],
      ['TRANSFER_CANCELLED', 'en', 'Nguyễn Văn An: the transfer to Thiết kế planned for 01 Oct 2026 was cancelled.'],
      ['LONG_LEAVE_STARTED', 'vi', 'Nguyễn Văn An, phòng Thiết kế: bắt đầu nghỉ dài hạn từ 01/10/2026.'],
      ['LONG_LEAVE_STARTED', 'en', 'Nguyễn Văn An (department Thiết kế): started long leave on 01 Oct 2026.'],
      [
        'LONG_LEAVE_RETURN_DATE_CHANGED',
        'vi',
        'Nguyễn Văn An, phòng Thiết kế: ngày dự kiến quay lại đổi sang 01/10/2026.',
      ],
      [
        'LONG_LEAVE_RETURN_DATE_CHANGED',
        'en',
        'Nguyễn Văn An (department Thiết kế): expected return date changed to 01 Oct 2026.',
      ],
      ['LONG_LEAVE_RETURNED', 'vi', 'Nguyễn Văn An, phòng Thiết kế: đã quay lại làm việc ngày 01/10/2026.'],
      ['LONG_LEAVE_RETURNED', 'en', 'Nguyễn Văn An (department Thiết kế): returned to work on 01 Oct 2026.'],
      ['DEPARTURE_RECORDED', 'vi', 'Nguyễn Văn An, phòng Thiết kế: đã ghi nhận nghỉ việc, có hiệu lực từ 01/10/2026.'],
      ['DEPARTURE_RECORDED', 'en', 'Nguyễn Văn An (department Thiết kế): departure recorded, effective 01 Oct 2026.'],
      ['DEPARTURE_LAST_DAY_CHANGED', 'vi', 'Nguyễn Văn An, phòng Thiết kế: ngày nghỉ việc đổi sang 01/10/2026.'],
      [
        'DEPARTURE_LAST_DAY_CHANGED',
        'en',
        'Nguyễn Văn An (department Thiết kế): departure date changed to 01 Oct 2026.',
      ],
      ['DEPARTURE_CANCELLED', 'vi', 'Nguyễn Văn An, phòng Thiết kế: việc nghỉ việc dự kiến ngày 01/10/2026 đã bị hủy.'],
      [
        'DEPARTURE_CANCELLED',
        'en',
        'Nguyễn Văn An (department Thiết kế): the departure planned for 01 Oct 2026 was cancelled.',
      ],
      ['DEPARTURE_MARKED_LEFT', 'vi', 'Nguyễn Văn An, phòng Thiết kế: đã được đánh dấu nghỉ việc.'],
      ['DEPARTURE_MARKED_LEFT', 'en', 'Nguyễn Văn An (department Thiết kế): was marked as left.'],
      ['OTHER_EVENT', 'vi', 'Nguyễn Văn An, phòng Thiết kế: OTHER_EVENT.'],
      ['OTHER_EVENT', 'en', 'Nguyễn Văn An (department Thiết kế): OTHER_EVENT.'],
    ];
    for (const [eventKind, locale, message] of personnelCases) {
      expect(
        renderNotificationText(
          'PERSONNEL_EVENT_RECORDED',
          { employeeId: AN, departmentId: DES, eventKind, effectiveOn: '2026-10-01' },
          locale,
          NAMES,
        ).message,
      ).toBe(message);
    }
    const selfNames = new Map([...NAMES, ['EMPLOYEE:' + AN, 'Bạn']]);
    expect(
      renderNotificationText(
        'PERSONNEL_EVENT_RECORDED',
        { employeeId: AN, departmentId: DES, eventKind: 'DEPARTURE_RECORDED', effectiveOn: '2026-10-01' },
        'vi',
        selfNames,
      ).message,
    ).toBe('Bạn, phòng Thiết kế: đã ghi nhận nghỉ việc, có hiệu lực từ 01/10/2026.');

    const sla = {
      stepKind: 'NEED',
      requestId: REQ,
      holderEmployeeId: AN,
      overdueWorkingDays: 2,
      reminderNumber: 1,
      cause: 'NO_SUPERIOR',
    };
    expect(renderNotificationText('STEP_SLA_NO_SUPERIOR', sla, 'vi', NAMES).message).toBe(
      'Bước duyệt nhu cầu của yêu cầu YC-01 do Nguyễn Văn An phụ trách đã quá hạn 2 ngày làm việc (nhắc lần 1): người giữ bước không có cấp trên để báo.',
    );
    expect(renderNotificationText('STEP_SLA_NO_SUPERIOR', sla, 'en', NAMES).message).toBe(
      'The need approval step of request YC-01, held by Nguyễn Văn An, is overdue by 2 working days (reminder 1): the holder has no superior to tell.',
    );
    expect(
      renderNotificationText('STEP_SLA_NO_SUPERIOR', { ...sla, holderEmployeeId: null }, 'vi', NAMES).message,
    ).toBe(
      'Bước duyệt nhu cầu của yêu cầu YC-01 đã quá hạn 2 ngày làm việc (nhắc lần 1): người giữ bước không có cấp trên để báo.',
    );
  });

  it('renders LEAVER_K1_ACCESS_RUNS_ON, UNPLACED_WORK_*, REVOCATION_TASK_OPENED and USAGE_SOURCE_STALE (T9-T11, vi + en)', () => {
    const cases: readonly [
      Parameters<typeof renderNotificationText>[0],
      Record<string, unknown>,
      NotificationLocale,
      string,
    ][] = [
      [
        'LEAVER_K1_ACCESS_RUNS_ON',
        { employeeId: AN, planId: PLAN, accessUntil: '2026-12-31', departmentId: DES },
        'vi',
        'Việc hủy gia hạn Figma Pro của Nguyễn Văn An (NV0001), phòng Thiết kế, đã được ghi nhận, nhưng người này vẫn dùng được phần mềm đến hết 31/12/2026 (hết kỳ đã thanh toán).',
      ],
      [
        'LEAVER_K1_ACCESS_RUNS_ON',
        { employeeId: AN, planId: PLAN, accessUntil: '2026-12-31', departmentId: null },
        'en',
        'The renewal of Figma Pro for Nguyễn Văn An (NV0001) has been cancelled, but the person can still use the software until 31 Dec 2026 (end of the paid period).',
      ],
      [
        'UNPLACED_WORK_WAITING',
        { workKind: 'PROVISIONING_TASK', employeeId: AN, planId: PLAN },
        'vi',
        'Công việc (tác vụ thu hồi quyền Figma Pro) của Nguyễn Văn An (NV0001) chưa có IT Admin xử lý. Vui lòng chỉ định IT Admin cho việc này.',
      ],
      [
        'UNPLACED_WORK_WAITING',
        { workKind: 'OFFBOARDING_CASE', employeeId: AN, planId: null },
        'en',
        'Work (offboarding case) for Nguyễn Văn An (NV0001) has no acting IT Admin. Please designate an IT Admin for it.',
      ],
      [
        'UNPLACED_WORK_DESIGNATED',
        { workKind: 'PROVISIONING_TASK', employeeId: AN },
        'vi',
        'Bạn được chỉ định làm IT Admin xử lý tác vụ thu hồi quyền của Nguyễn Văn An (NV0001).',
      ],
      [
        'UNPLACED_WORK_DESIGNATED',
        { workKind: 'PROVISIONING_TASK', employeeId: AN },
        'en',
        'You were designated as IT Admin for the revocation task of Nguyễn Văn An (NV0001).',
      ],
      [
        'REVOCATION_TASK_OPENED',
        { employeeId: AN, planId: PLAN, departmentId: DES, source: 'RETURN', notBefore: null, audience: 'IT_ADMIN' },
        'vi',
        'Có tác vụ thu hồi quyền Figma Pro của Nguyễn Văn An (NV0001), phòng Thiết kế, vì nhân viên trả quyền. Vui lòng thu hồi ở nhà cung cấp và ghi nhận khi xong.',
      ],
      [
        'REVOCATION_TASK_OPENED',
        {
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'GHOST_SEAT',
          notBefore: '2026-12-20',
          audience: 'IT_ADMIN',
        },
        'en',
        'There is a new task to revoke Figma Pro from Nguyễn Văn An (NV0001), department Thiết kế, because the head decided to reclaim a rarely used seat. Do not revoke before 20 Dec 2026. Please revoke it at the vendor and record it when done.',
      ],
      [
        'REVOCATION_TASK_OPENED',
        {
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'MANAGER_NOT_NEEDED',
          notBefore: null,
          audience: 'SUPER_ADMIN',
        },
        'vi',
        'Có tác vụ thu hồi quyền Figma Pro của Nguyễn Văn An (NV0001), phòng Thiết kế, vì trưởng phòng xác nhận không còn cần, nhưng phòng chưa có IT Admin phụ trách đang làm việc; vui lòng chỉ định IT Admin làm thay.',
      ],
      [
        'REVOCATION_TASK_OPENED',
        {
          employeeId: AN,
          planId: PLAN,
          departmentId: DES,
          source: 'MANAGER_NOT_NEEDED',
          notBefore: null,
          audience: 'SUPER_ADMIN',
        },
        'en',
        'There is a new task to revoke Figma Pro from Nguyễn Văn An (NV0001), department Thiết kế, because the head confirmed it is no longer needed, but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.',
      ],
      [
        'USAGE_SOURCE_STALE',
        { source: 'Okta CSV', applicationId: APP, coverageTo: '2026-11-10', freshnessDays: 9, audience: 'SUPER_ADMIN' },
        'vi',
        'Nguồn "Okta CSV" của Figma chỉ có dữ liệu đến 10/11/2026 (cũ 9 ngày) và ứng dụng chưa có IT Admin phụ trách đang làm việc. Vui lòng đổi IT Admin phụ trách ứng dụng để người đó nhập báo cáo mới.',
      ],
      [
        'USAGE_SOURCE_STALE',
        { source: 'Okta CSV', applicationId: APP, coverageTo: '2026-11-10', freshnessDays: 9, audience: 'SUPER_ADMIN' },
        'en',
        'The source "Okta CSV" for Figma only covers data up to 10 Nov 2026 (9 days old) and the application has no usable IT Admin in charge. Please change the IT Admin in charge of the application so they import a newer report.',
      ],
      [
        'USAGE_SOURCE_STALE',
        { source: 'Okta CSV', applicationId: APP, coverageTo: '2026-11-10', freshnessDays: 9 },
        'vi',
        'Nguồn "Okta CSV" của Figma chỉ có dữ liệu đến 10/11/2026 (cũ 9 ngày), nên chưa thể xác định seat nào không được dùng. Vui lòng nhập báo cáo mới.',
      ],
      [
        'USAGE_SOURCE_STALE',
        { source: 'Okta CSV', applicationId: APP, coverageTo: '2026-11-10', freshnessDays: 9 },
        'en',
        'The source "Okta CSV" for Figma only covers data up to 10 Nov 2026 (9 days old), so unused seats cannot be determined yet. Please import a newer report.',
      ],
    ];
    for (const [code, params, locale, message] of cases) {
      expect(renderNotificationText(code, params, locale, NAMES).message).toBe(message);
    }
  });

  it('VD-20: uses updated R2 notification wording and seat terminology while keeping budget reserve wording', () => {
    expect(renderNotificationText('STEP_BACKLOG_ALERT', {}, 'vi', NAMES).title).toBe(
      'Có người đang tồn đọng nhiều bước duyệt',
    );
    expect(renderNotificationText('STOCK_IDLE_TASK_OPENED', {}, 'vi', NAMES).title).toBe(
      'Cần xử lý kho: chi phí seat trống vượt 10%',
    );
    expect(
      renderNotificationText('GHOST_SEAT_G2_DETECTED', { employeeId: AN, applicationId: APP }, 'vi', NAMES),
    ).toEqual({
      title: 'Phát hiện seat phần mềm do người đã nghỉ việc giữ',
      message: 'Nguyễn Văn An đã nghỉ việc nhưng vẫn giữ một seat Figma. Vui lòng xem xét và thu hồi.',
    });
    expect(renderNotificationText('MACHINE_ACCOUNT_FLAG_SET', { employeeId: AN, planId: PLAN }, 'vi', NAMES)).toEqual({
      title: 'Seat được đánh dấu tài khoản máy',
      message: 'Seat của Nguyễn Văn An (NV0001) thuộc gói Figma Pro đã được đánh dấu dùng cho tài khoản máy.',
    });
    expect(renderNotificationText('SEAT_LEDGER_VENDOR_RECORDED', {}, 'vi', NAMES).title).toBe(
      'Đối chiếu số seat với nhà cung cấp',
    );
    expect(renderNotificationText('COMMITMENT_RELEASED_BY_WITHDRAWAL', {}, 'vi', NAMES).title).toBe(
      'Ngân sách giữ chỗ đã được hoàn trả',
    );
  });
});
