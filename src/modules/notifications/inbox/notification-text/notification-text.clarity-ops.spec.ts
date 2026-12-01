import { renderNotificationText } from './inbox-notification-text.policy';
import type { NotificationLocale } from './notification-text.types';

const AN = '00000000-0000-0000-0000-000000000001';
const DES = '00000000-0000-0000-0000-000000000004';
const NEW_DEPT = '00000000-0000-0000-0000-000000000005';
const CASE_ID = '00000000-0000-0000-0000-000000000006';
const NAMES = new Map([
  ['EMPLOYEE:' + AN, 'Nguyễn Văn An'],
  ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
  ['DEPARTMENT:' + DES, 'Thiết kế'],
  ['DEPARTMENT:' + NEW_DEPT, 'Kỹ thuật'],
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
});
