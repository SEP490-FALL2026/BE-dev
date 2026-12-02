import type { InAppNotificationCode } from '../../public/notifications.types';
import type { NotificationTexts } from './notification-text.types';

/**
 * Sentences for grant, step assignment, withdrawal, and IT-facing revocation/check events of MF-1.
 */
export const MF1_IT_TEXTS = {
  REQUEST_READY_FOR_GRANT: {
    vi: {
      title: {
        by: 'audience',
        cases: { SUPER_ADMIN: 'Yêu cầu chờ chỉ định IT Admin làm thay' },
        otherwise: 'Yêu cầu chờ cấp quyền',
      },
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name},] đã được duyệt đủ nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.',
        },
        otherwise:
          'Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name},] đã được duyệt đủ và đang chờ bạn cấp quyền.',
      },
    },
    en: {
      title: {
        by: 'audience',
        cases: { SUPER_ADMIN: 'Request waits for a substitute IT Admin' },
        otherwise: 'Request ready to grant',
      },
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name},] is fully approved but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.',
        },
        otherwise:
          'Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name},] is fully approved and waits for you to grant access.',
      },
    },
  },
  STEP_ASSIGNED: {
    vi: {
      title: 'Bạn có việc cần xử lý',
      message: {
        by: 'stepKind',
        cases: {
          IT_ASSESSMENT:
            'Bạn được giao bước[ {stepKind:enum}] của yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name}] ({cause:enum}).',
        },
        otherwise:
          'Bạn được giao bước[ {stepKind:enum}] của yêu cầu {requestId:name}[ của {requesterEmployeeId:name}][ cho {beneficiaryEmployeeId:name}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name}] ({cause:enum}).',
      },
    },
    en: {
      title: 'You have a task to handle',
      message: {
        by: 'stepKind',
        cases: {
          IT_ASSESSMENT:
            'You have been assigned the[ {stepKind:enum}] step of request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name}] ({cause:enum}).',
        },
        otherwise:
          'You have been assigned the[ {stepKind:enum}] step of request {requestId:name}[ from {requesterEmployeeId:name}][ for {beneficiaryEmployeeId:name}][ and {moreBeneficiaries} more][, department {departmentId:name}] ({cause:enum}).',
      },
    },
  },
  STEP_CLOSED_BY_WITHDRAWAL: {
    vi: {
      title: 'Bước bạn phụ trách đã đóng',
      message: {
        by: 'stepKind',
        cases: {
          IT_ASSESSMENT:
            'Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}] đã được rút nên bước {stepKind:enum} bạn đang giữ được đóng. Bạn không cần xử lý nữa.',
        },
        otherwise:
          'Yêu cầu {requestId:name}[ của {requesterEmployeeId:name}] đã được rút nên bước {stepKind:enum} bạn đang giữ được đóng. Bạn không cần xử lý nữa.',
      },
    },
    en: {
      title: 'A step you held was closed',
      message: {
        by: 'stepKind',
        cases: {
          IT_ASSESSMENT:
            'Request {requestId:name}[ from {requesterEmployeeId:person}] was withdrawn, so the {stepKind:enum} step you held is closed. You do not need to act on it any more.',
        },
        otherwise:
          'Request {requestId:name}[ from {requesterEmployeeId:name}] was withdrawn, so the {stepKind:enum} step you held is closed. You do not need to act on it any more.',
      },
    },
  },
  WITHDRAWAL_AWAITING_IT_CLOSE: {
    vi: {
      title: {
        by: 'audience',
        cases: { SUPER_ADMIN: 'Tác vụ cấp quyền chờ chỉ định IT Admin làm thay' },
        otherwise: 'Cần đóng tác vụ cấp quyền',
      },
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name},] đã bị rút nhưng việc cấp quyền từng thất bại, và phòng chưa có IT Admin phụ trách dùng được để đóng tác vụ; vui lòng chỉ định IT Admin làm thay.',
        },
        otherwise:
          'Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name},] đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.',
      },
    },
    en: {
      title: {
        by: 'audience',
        cases: { SUPER_ADMIN: 'A grant task waits for a substitute IT Admin' },
        otherwise: 'A grant task needs to be closed',
      },
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name},] was withdrawn but its grant had failed, and the department has no usable IT Admin in charge to close the task; please appoint a substitute IT Admin.',
        },
        otherwise:
          'Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name},] was withdrawn but its grant had failed. Please check and close the task to finish the request.',
      },
    },
  },
  GRANT_TASK_CANCELLED: {
    vi: {
      title: 'Tác vụ cấp quyền đã bị hủy',
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'Tác vụ cấp quyền của yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name},] đã bị hủy. Phòng chưa có IT Admin phụ trách dùng được nên bạn nhận thông báo này; không cần xử lý tác vụ.',
        },
        otherwise:
          'Tác vụ cấp quyền của yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][, phòng {departmentId:name},] đã bị hủy; bạn không cần xử lý tác vụ này nữa.',
      },
    },
    en: {
      title: 'Grant task cancelled',
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'The grant task for request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name},] was cancelled. The department has no usable IT Admin in charge, so you are told instead; no action on the task is needed.',
        },
        otherwise:
          'The grant task for request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][, department {departmentId:name},] was cancelled; you do not need to work on it any more.',
      },
    },
  },
  REQUEST_BENEFICIARY_GONE_IT_CHECK: {
    vi: {
      title: 'Cần kiểm tra yêu cầu đang cấp quyền',
      message: {
        by: 'reasonKind',
        cases: {
          DEPARTURE:
            '{beneficiaryEmployeeId:person} đã nghỉ việc nhưng yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][, phòng {departmentId:name},] đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu.',
          TRANSFER:
            '{beneficiaryEmployeeId:person} đã chuyển phòng nhưng yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][, phòng {departmentId:name},] đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu.',
        },
        otherwise:
          '{beneficiaryEmployeeId:person} đã nghỉ việc hoặc chuyển phòng nhưng yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][, phòng {departmentId:name},] đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu.',
      },
    },
    en: {
      title: 'A request being granted needs a check',
      message: {
        by: 'reasonKind',
        cases: {
          DEPARTURE:
            '{beneficiaryEmployeeId:person} has left but request {requestId:name}[ from {requesterEmployeeId:person}][, department {departmentId:name},] is being granted, so the system did not close it. Please check with the vendor, take back any invitation and close the request.',
          TRANSFER:
            '{beneficiaryEmployeeId:person} has moved departments but request {requestId:name}[ from {requesterEmployeeId:person}][, department {departmentId:name},] is being granted, so the system did not close it. Please check with the vendor, take back any invitation and close the request.',
        },
        otherwise:
          '{beneficiaryEmployeeId:person} has left or moved departments but request {requestId:name}[ from {requesterEmployeeId:person}][, department {departmentId:name},] is being granted, so the system did not close it. Please check with the vendor, take back any invitation and close the request.',
      },
    },
  },
  IT_ADMIN_SELF_EXECUTED: {
    vi: {
      title: 'IT Admin tự xử lý quyền của chính mình',
      message: {
        by: 'taskKind',
        cases: {
          GRANT:
            'IT Admin {employeeId:person} đã tự cấp quyền[ {planId:name}] cho chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.',
          REVOKE:
            'IT Admin {employeeId:person} đã tự thu hồi quyền[ {planId:name}] của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.',
          EXTEND:
            'IT Admin {employeeId:person} đã tự gia hạn quyền[ {planId:name}] của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.',
        },
        otherwise:
          'IT Admin {employeeId:person} đã tự xử lý tác vụ cấp hoặc thu hồi quyền của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.',
      },
    },
    en: {
      title: 'IT Admin handled their own access',
      message: {
        by: 'taskKind',
        cases: {
          GRANT:
            'IT Admin {employeeId:person} granted their own access[ to {planId:name}] because no other IT Admin was available. Please review it.',
          REVOKE:
            'IT Admin {employeeId:person} revoked their own access[ to {planId:name}] because no other IT Admin was available. Please review it.',
          EXTEND:
            'IT Admin {employeeId:person} extended their own access[ to {planId:name}] because no other IT Admin was available. Please review it.',
        },
        otherwise:
          'IT Admin {employeeId:person} handled a grant or revocation task for their own access because no other IT Admin was available. Please review it.',
      },
    },
  },
  REVOCATION_TASK_OPENED: {
    vi: {
      title: {
        by: 'audience',
        cases: { SUPER_ADMIN: 'Tác vụ thu hồi quyền chờ chỉ định IT Admin làm thay' },
        otherwise: 'Có tác vụ thu hồi quyền mới',
      },
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'Có tác vụ thu hồi quyền {planId:name} của {employeeId:person}[, phòng {departmentId:name},] vì {source:enum}, nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.',
        },
        otherwise:
          'Có tác vụ thu hồi quyền {planId:name} của {employeeId:person}[, phòng {departmentId:name},] vì {source:enum}.[ Không thu hồi trước ngày {notBefore:date}.] Vui lòng thu hồi ở nhà cung cấp và ghi nhận khi xong.',
      },
    },
    en: {
      title: {
        by: 'audience',
        cases: { SUPER_ADMIN: 'A revocation task waits for a substitute IT Admin' },
        otherwise: 'New revocation task',
      },
      message: {
        by: 'audience',
        cases: {
          SUPER_ADMIN:
            'There is a new task to revoke {planId:name} from {employeeId:person}[, department {departmentId:name},] because {source:enum}, but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.',
        },
        otherwise:
          'There is a new task to revoke {planId:name} from {employeeId:person}[, department {departmentId:name},] because {source:enum}.[ Do not revoke before {notBefore:date}.] Please revoke it at the vendor and record it when done.',
      },
    },
  },
} satisfies Partial<Record<InAppNotificationCode, NotificationTexts>>;
