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
  it('keeps the words of the 7 moved codes', () => {
    const expected: readonly [InAppNotificationCode, NotificationLocale, string, string][] = [
      [
        'REQUEST_READY_FOR_GRANT',
        'vi',
        'Yêu cầu chờ cấp quyền',
        'Yêu cầu (không rõ tên) đã được duyệt đủ và đang chờ bạn cấp quyền.',
      ],
      [
        'REQUEST_READY_FOR_GRANT',
        'en',
        'Request ready to grant',
        'Request (unnamed) is fully approved and waits for you to grant access.',
      ],
      ['STEP_ASSIGNED', 'vi', 'Bạn có việc cần xử lý', 'Bạn được giao bước X của yêu cầu (không rõ tên) (X).'],
      [
        'STEP_ASSIGNED',
        'en',
        'You have a task to handle',
        'You have been assigned the X step of request (unnamed) (X).',
      ],
      [
        'STEP_CLOSED_BY_WITHDRAWAL',
        'vi',
        'Bước bạn phụ trách đã đóng',
        'Yêu cầu (không rõ tên) đã được rút nên bước X bạn đang giữ được đóng. Bạn không cần xử lý nữa.',
      ],
      [
        'STEP_CLOSED_BY_WITHDRAWAL',
        'en',
        'A step you held was closed',
        'Request (unnamed) was withdrawn, so the X step you held is closed. You do not need to act on it any more.',
      ],
      [
        'WITHDRAWAL_AWAITING_IT_CLOSE',
        'vi',
        'Cần đóng tác vụ cấp quyền',
        'Yêu cầu (không rõ tên) đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.',
      ],
      [
        'WITHDRAWAL_AWAITING_IT_CLOSE',
        'en',
        'A grant task needs to be closed',
        'Request (unnamed) was withdrawn but its grant had failed. Please check and close the task to finish the request.',
      ],
      [
        'GRANT_TASK_CANCELLED',
        'vi',
        'Tác vụ cấp quyền đã bị hủy',
        'Tác vụ cấp quyền của yêu cầu (không rõ tên) đã bị hủy; bạn không cần xử lý tác vụ này nữa.',
      ],
      [
        'GRANT_TASK_CANCELLED',
        'en',
        'Grant task cancelled',
        'The grant task for request (unnamed) was cancelled; you do not need to work on it any more.',
      ],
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
});
