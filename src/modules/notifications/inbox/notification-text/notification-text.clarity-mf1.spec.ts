import { PARAM_KEYS_BY_CODE } from '../inbox.policy';
import type { InAppNotificationCode } from '../../public/notifications.types';
import { renderNotificationText } from './inbox-notification-text.policy';
import type { NotificationLocale } from './notification-text.types';

const UUID = '00000000-0000-0000-0000-000000000000';

function baseParams(code: InAppNotificationCode): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const key of PARAM_KEYS_BY_CODE[code]) params[key] = /Ids?$/.test(key) ? UUID : 'X';
  return params;
}

describe('MF-1 IT notification texts (notify-clarity)', () => {
  it('keeps the words of the remaining moved codes', () => {
    const expected: readonly [InAppNotificationCode, NotificationLocale, string, string][] = [
      [
        'REQUEST_BENEFICIARY_GONE_IT_CHECK',
        'vi',
        'Cần kiểm tra yêu cầu đang cấp quyền',
        'một nhân viên đã nghỉ việc hoặc chuyển phòng nhưng yêu cầu (không rõ tên) đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu.',
      ],
      [
        'REQUEST_BENEFICIARY_GONE_IT_CHECK',
        'en',
        'A request being granted needs a check',
        'an employee has left or moved departments but request (unnamed) is being granted, so the system did not close it. Please check with the vendor, take back any invitation and close the request.',
      ],
      [
        'IT_ADMIN_SELF_EXECUTED',
        'vi',
        'IT Admin tự xử lý quyền của chính mình',
        'IT Admin một nhân viên đã tự xử lý tác vụ cấp hoặc thu hồi quyền của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.',
      ],
      [
        'IT_ADMIN_SELF_EXECUTED',
        'en',
        'IT Admin handled their own access',
        'IT Admin an employee handled a grant or revocation task for their own access because no other IT Admin was available. Please review it.',
      ],
    ];

    for (const [code, locale, title, message] of expected) {
      expect(renderNotificationText(code, baseParams(code), locale, new Map())).toEqual({ title, message });
    }
  });

  it('renders REQUEST_READY_FOR_GRANT for self, group, SUPER_ADMIN, and legacy params (vi and en)', () => {
    const AN = '00000000-0000-0000-0000-000000000001';
    const BINH = '00000000-0000-0000-0000-000000000002';
    const REQ = '00000000-0000-0000-0000-000000000003';
    const DES = '00000000-0000-0000-0000-000000000004';
    const names = new Map([
      ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
      ['EMPLOYEE_DETAIL:' + BINH, 'Trần Thị Bình (NV0002)'],
      ['REQUEST:' + REQ, 'Figma – Professional'],
      ['DEPARTMENT:' + DES, 'Thiết kế'],
    ]);
    const self = {
      requestId: REQ,
      beneficiaryCount: 1,
      requesterEmployeeId: AN,
      beneficiaryEmployeeId: null,
      moreBeneficiaries: 0,
      departmentId: DES,
      audience: 'IT_ADMIN',
    };
    const group = {
      requestId: REQ,
      beneficiaryCount: 3,
      requesterEmployeeId: BINH,
      beneficiaryEmployeeId: AN,
      moreBeneficiaries: 2,
      departmentId: DES,
      audience: 'IT_ADMIN',
    };
    const sa = { ...self, audience: 'SUPER_ADMIN' };
    const legacy = { requestId: REQ, beneficiaryCount: 1 };

    const cases: readonly [Record<string, unknown>, NotificationLocale, string, string][] = [
      [
        self,
        'vi',
        'Yêu cầu chờ cấp quyền',
        'Yêu cầu Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, đã được duyệt đủ và đang chờ bạn cấp quyền.',
      ],
      [
        self,
        'en',
        'Request ready to grant',
        'Request Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, is fully approved and waits for you to grant access.',
      ],
      [
        group,
        'vi',
        'Yêu cầu chờ cấp quyền',
        'Yêu cầu Figma – Professional của Trần Thị Bình (NV0002) cho Nguyễn Văn An (NV0001) và 2 người khác, phòng Thiết kế, đã được duyệt đủ và đang chờ bạn cấp quyền.',
      ],
      [
        group,
        'en',
        'Request ready to grant',
        'Request Figma – Professional from Trần Thị Bình (NV0002) for Nguyễn Văn An (NV0001) and 2 more, department Thiết kế, is fully approved and waits for you to grant access.',
      ],
      [
        sa,
        'vi',
        'Yêu cầu chờ chỉ định IT Admin làm thay',
        'Yêu cầu Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, đã được duyệt đủ nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.',
      ],
      [
        sa,
        'en',
        'Request waits for a substitute IT Admin',
        'Request Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, is fully approved but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.',
      ],
      [
        legacy,
        'vi',
        'Yêu cầu chờ cấp quyền',
        'Yêu cầu Figma – Professional đã được duyệt đủ và đang chờ bạn cấp quyền.',
      ],
      [
        legacy,
        'en',
        'Request ready to grant',
        'Request Figma – Professional is fully approved and waits for you to grant access.',
      ],
    ];
    for (const [params, locale, title, message] of cases) {
      expect(renderNotificationText('REQUEST_READY_FOR_GRANT', params, locale, names)).toEqual({ title, message });
    }
  });

  it('renders STEP_ASSIGNED and STEP_CLOSED_BY_WITHDRAWAL with :name for non-IT steps, :person for IT_ASSESSMENT, and legacy R-OLD (vi and en)', () => {
    const AN = '00000000-0000-0000-0000-000000000001';
    const BINH = '00000000-0000-0000-0000-000000000002';
    const REQ = '00000000-0000-0000-0000-000000000003';
    const DES = '00000000-0000-0000-0000-000000000004';
    const names = new Map([
      ['EMPLOYEE:' + AN, 'Nguyễn Văn An'],
      ['EMPLOYEE:' + BINH, 'Trần Thị Bình'],
      ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
      ['EMPLOYEE_DETAIL:' + BINH, 'Trần Thị Bình (NV0002)'],
      ['REQUEST:' + REQ, 'Figma – Professional'],
      ['DEPARTMENT:' + DES, 'Thiết kế'],
    ]);

    const needSelf = {
      requestId: REQ,
      stepKind: 'NEED',
      cause: 'SUBMITTED',
      requesterEmployeeId: AN,
      beneficiaryEmployeeId: null,
      moreBeneficiaries: 0,
      departmentId: DES,
    };
    const itGroup = {
      requestId: REQ,
      stepKind: 'IT_ASSESSMENT',
      cause: 'ASSESSMENT',
      requesterEmployeeId: BINH,
      beneficiaryEmployeeId: AN,
      moreBeneficiaries: 2,
      departmentId: DES,
    };
    const assignedCases: readonly [Record<string, unknown>, NotificationLocale, string][] = [
      [
        needSelf,
        'vi',
        'Bạn được giao bước duyệt nhu cầu của yêu cầu Figma – Professional của Nguyễn Văn An, phòng Thiết kế (yêu cầu mới gửi).',
      ],
      [
        needSelf,
        'en',
        'You have been assigned the need approval step of request Figma – Professional from Nguyễn Văn An, department Thiết kế (newly sent).',
      ],
      [
        itGroup,
        'vi',
        'Bạn được giao bước đánh giá của IT Admin của yêu cầu Figma – Professional của Trần Thị Bình (NV0002) cho Nguyễn Văn An (NV0001) và 2 người khác, phòng Thiết kế (nhu cầu đã duyệt, cần đánh giá).',
      ],
      [
        itGroup,
        'en',
        'You have been assigned the IT assessment step of request Figma – Professional from Trần Thị Bình (NV0002) for Nguyễn Văn An (NV0001) and 2 more, department Thiết kế (need approved, assessment needed).',
      ],
      [
        { requestId: REQ, stepKind: 'NEED', cause: 'SUBMITTED' },
        'vi',
        'Bạn được giao bước duyệt nhu cầu của yêu cầu Figma – Professional (yêu cầu mới gửi).',
      ],
      [
        { requestId: REQ, stepKind: 'IT_ASSESSMENT', cause: 'ASSESSMENT' },
        'en',
        'You have been assigned the IT assessment step of request Figma – Professional (need approved, assessment needed).',
      ],
    ];
    for (const [params, locale, message] of assignedCases) {
      expect(renderNotificationText('STEP_ASSIGNED', params, locale, names).message).toBe(message);
    }

    const closedCases: readonly [Record<string, unknown>, NotificationLocale, string][] = [
      [
        { requestId: REQ, stepKind: 'NEED', requesterEmployeeId: BINH },
        'vi',
        'Yêu cầu Figma – Professional của Trần Thị Bình đã được rút nên bước duyệt nhu cầu bạn đang giữ được đóng. Bạn không cần xử lý nữa.',
      ],
      [
        { requestId: REQ, stepKind: 'NEED', requesterEmployeeId: BINH },
        'en',
        'Request Figma – Professional from Trần Thị Bình was withdrawn, so the need approval step you held is closed. You do not need to act on it any more.',
      ],
      [
        { requestId: REQ, stepKind: 'IT_ASSESSMENT', requesterEmployeeId: BINH },
        'vi',
        'Yêu cầu Figma – Professional của Trần Thị Bình (NV0002) đã được rút nên bước đánh giá của IT Admin bạn đang giữ được đóng. Bạn không cần xử lý nữa.',
      ],
      [
        { requestId: REQ, stepKind: 'IT_ASSESSMENT', requesterEmployeeId: BINH },
        'en',
        'Request Figma – Professional from Trần Thị Bình (NV0002) was withdrawn, so the IT assessment step you held is closed. You do not need to act on it any more.',
      ],
      [
        { requestId: REQ, stepKind: 'NEED' },
        'vi',
        'Yêu cầu Figma – Professional đã được rút nên bước duyệt nhu cầu bạn đang giữ được đóng. Bạn không cần xử lý nữa.',
      ],
      [
        { requestId: REQ, stepKind: 'IT_ASSESSMENT' },
        'en',
        'Request Figma – Professional was withdrawn, so the IT assessment step you held is closed. You do not need to act on it any more.',
      ],
    ];
    for (const [params, locale, message] of closedCases) {
      expect(renderNotificationText('STEP_CLOSED_BY_WITHDRAWAL', params, locale, names).message).toBe(message);
    }
  });

  it('renders WITHDRAWAL_AWAITING_IT_CLOSE and GRANT_TASK_CANCELLED for IT_ADMIN, SUPER_ADMIN, and legacy R-OLD (vi and en)', () => {
    const AN = '00000000-0000-0000-0000-000000000001';
    const BINH = '00000000-0000-0000-0000-000000000002';
    const REQ = '00000000-0000-0000-0000-000000000003';
    const DES = '00000000-0000-0000-0000-000000000004';
    const TASK = '00000000-0000-0000-0000-000000000005';
    const names = new Map([
      ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
      ['EMPLOYEE_DETAIL:' + BINH, 'Trần Thị Bình (NV0002)'],
      ['REQUEST:' + REQ, 'Figma – Professional'],
      ['DEPARTMENT:' + DES, 'Thiết kế'],
    ]);
    const selfIt = {
      requestId: REQ,
      taskId: TASK,
      requesterEmployeeId: AN,
      beneficiaryEmployeeId: null,
      moreBeneficiaries: 0,
      departmentId: DES,
      audience: 'IT_ADMIN',
    };
    const selfSa = { ...selfIt, audience: 'SUPER_ADMIN' };
    const legacy = { requestId: REQ, taskId: TASK };

    const awaitingCases: readonly [Record<string, unknown>, NotificationLocale, string, string][] = [
      [
        selfIt,
        'vi',
        'Cần đóng tác vụ cấp quyền',
        'Yêu cầu Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.',
      ],
      [
        selfIt,
        'en',
        'A grant task needs to be closed',
        'Request Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, was withdrawn but its grant had failed. Please check and close the task to finish the request.',
      ],
      [
        selfSa,
        'vi',
        'Tác vụ cấp quyền chờ chỉ định IT Admin làm thay',
        'Yêu cầu Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, đã bị rút nhưng việc cấp quyền từng thất bại, và phòng chưa có IT Admin phụ trách dùng được để đóng tác vụ; vui lòng chỉ định IT Admin làm thay.',
      ],
      [
        selfSa,
        'en',
        'A grant task waits for a substitute IT Admin',
        'Request Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, was withdrawn but its grant had failed, and the department has no usable IT Admin in charge to close the task; please appoint a substitute IT Admin.',
      ],
      [
        legacy,
        'vi',
        'Cần đóng tác vụ cấp quyền',
        'Yêu cầu Figma – Professional đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.',
      ],
      [
        legacy,
        'en',
        'A grant task needs to be closed',
        'Request Figma – Professional was withdrawn but its grant had failed. Please check and close the task to finish the request.',
      ],
    ];
    for (const [params, locale, title, message] of awaitingCases) {
      expect(renderNotificationText('WITHDRAWAL_AWAITING_IT_CLOSE', params, locale, names)).toEqual({ title, message });
    }

    const groupLineIt = {
      requestId: REQ,
      taskId: TASK,
      requesterEmployeeId: BINH,
      beneficiaryEmployeeId: AN,
      moreBeneficiaries: 0,
      departmentId: DES,
      audience: 'IT_ADMIN',
    };
    const cancelledCases: readonly [Record<string, unknown>, NotificationLocale, string, string][] = [
      [
        groupLineIt,
        'vi',
        'Tác vụ cấp quyền đã bị hủy',
        'Tác vụ cấp quyền của yêu cầu Figma – Professional của Trần Thị Bình (NV0002) cho Nguyễn Văn An (NV0001), phòng Thiết kế, đã bị hủy; bạn không cần xử lý tác vụ này nữa.',
      ],
      [
        groupLineIt,
        'en',
        'Grant task cancelled',
        'The grant task for request Figma – Professional from Trần Thị Bình (NV0002) for Nguyễn Văn An (NV0001), department Thiết kế, was cancelled; you do not need to work on it any more.',
      ],
      [
        selfSa,
        'vi',
        'Tác vụ cấp quyền đã bị hủy',
        'Tác vụ cấp quyền của yêu cầu Figma – Professional của Nguyễn Văn An (NV0001), phòng Thiết kế, đã bị hủy. Phòng chưa có IT Admin phụ trách dùng được nên bạn nhận thông báo này; không cần xử lý tác vụ.',
      ],
      [
        selfSa,
        'en',
        'Grant task cancelled',
        'The grant task for request Figma – Professional from Nguyễn Văn An (NV0001), department Thiết kế, was cancelled. The department has no usable IT Admin in charge, so you are told instead; no action on the task is needed.',
      ],
      [
        legacy,
        'vi',
        'Tác vụ cấp quyền đã bị hủy',
        'Tác vụ cấp quyền của yêu cầu Figma – Professional đã bị hủy; bạn không cần xử lý tác vụ này nữa.',
      ],
      [
        legacy,
        'en',
        'Grant task cancelled',
        'The grant task for request Figma – Professional was cancelled; you do not need to work on it any more.',
      ],
    ];
    for (const [params, locale, title, message] of cancelledCases) {
      expect(renderNotificationText('GRANT_TASK_CANCELLED', params, locale, names)).toEqual({ title, message });
    }
  });
});
