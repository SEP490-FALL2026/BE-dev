import type { InAppNotificationCode } from '../../public/notifications.types';
import type { NotificationTexts } from './notification-text.types';

/**
 * The sentences of MF-1 about the deadlines of a step, the queue of the head and the controlled wait. Copied from
 * `catalog/notifications.md` of the FE docs: one entry per code, `vi` and `en`.
 */
export const MF1_SLA_TEXTS = {
  REQUEST_WAITING_CONTROLLED: {
    vi: {
      title: 'Yêu cầu đang chờ người xử lý',
      message:
        'Bước[ {stepKind:enum}] của yêu cầu {requestId:name} hiện chưa có người xử lý nên đang chờ. Quản trị viên đã được báo; bạn không cần làm thêm gì.',
    },
    en: {
      title: 'Request is waiting for an assignee',
      message:
        'The[ {stepKind:enum}] step of your request {requestId:name} has nobody to handle it right now and is waiting. An administrator has been told; nothing more is needed from you.',
    },
  },
  REQUEST_WAITING_ENDED: {
    vi: {
      title: 'Yêu cầu đã có người xử lý',
      message: 'Bước[ {stepKind:enum}] của yêu cầu {requestId:name} đã có người phụ trách và được xử lý tiếp.',
    },
    en: {
      title: 'Request has an assignee again',
      message:
        'The[ {stepKind:enum}] step of your request {requestId:name} now has someone in charge and is moving on.',
    },
  },
  REQUEST_TERM_MONTHS_CLEARED: {
    vi: {
      title: 'Đã xóa số tháng sử dụng của yêu cầu',
      message:
        'Khi hoàn tất thẩm định yêu cầu {requestId:name}, hệ thống đã xóa thời hạn {clearedMonths} tháng vì gói được kết luận là mua một lần.',
    },
    en: {
      title: 'Request duration cleared',
      message:
        'During assessment completion of request {requestId:name}, the {clearedMonths}-month duration was cleared because the plan is bought once.',
    },
  },
  STEP_SLA_REMINDER: {
    vi: {
      title: 'Bước xử lý đã quá hạn',
      message: {
        by: 'recipientRole',
        cases: {
          REQUESTER:
            'Bước {stepKind:enum} của yêu cầu {requestId:name} của bạn đã quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}). Người xử lý đã được nhắc; bạn không cần làm thêm gì.',
        },
        otherwise:
          'Bước {stepKind:enum} của yêu cầu {requestId:name} đã quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}). Vui lòng xử lý sớm.',
      },
    },
    en: {
      title: 'A step is overdue',
      message: {
        by: 'recipientRole',
        cases: {
          REQUESTER:
            'The {stepKind:enum} step of your request {requestId:name} is overdue[ by {overdueWorkingDays} working days] (reminder {reminderNumber}). The person handling it has been reminded; nothing more is needed from you.',
        },
        otherwise:
          'The {stepKind:enum} step of request {requestId:name} is overdue[ by {overdueWorkingDays} working days] (reminder {reminderNumber}). Please handle it soon.',
      },
    },
  },
  STEP_SLA_ESCALATION: {
    vi: {
      title: 'Cấp dưới chưa xử lý một bước',
      message:
        'Bước {stepKind:enum} của yêu cầu {requestId:name}[ do {holderEmployeeId:name} phụ trách] đã quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}). Bạn nhận thông báo này vì là cấp trên.',
    },
    en: {
      title: 'A step handled by your report is late',
      message:
        'The {stepKind:enum} step of request {requestId:name}[, handled by {holderEmployeeId:name},] is overdue[ by {overdueWorkingDays} working days] (reminder {reminderNumber}). You are told because you are their superior.',
    },
  },
  STEP_SLA_NO_SUPERIOR: {
    vi: {
      title: 'Bước quá hạn cần Super Admin xử lý',
      message:
        'Bước {stepKind:enum} của yêu cầu {requestId:name}[ do {holderEmployeeId:name} phụ trách] đã quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}): {cause:enum}.',
    },
    en: {
      title: 'Overdue step needs the Super Admin',
      message:
        'The {stepKind:enum} step of request {requestId:name}[, held by {holderEmployeeId:name},] is overdue[ by {overdueWorkingDays} working days] (reminder {reminderNumber}): {cause:enum}.',
    },
  },
  SPEND_QUEUE_REMINDER: {
    vi: {
      title: 'Yêu cầu chờ trình duyệt chi quá lâu',
      message: {
        by: 'cause',
        cases: {
          NO_HOLDER:
            'Yêu cầu {requestId:name} chờ trình duyệt chi quá hạn[ {overdueWorkingDays} ngày làm việc] nhưng phòng chưa có trưởng phòng đang làm việc. Vui lòng bổ nhiệm trưởng phòng.',
        },
        // `cause` null or absent is the head of the department (the queue's own recipient), and so is a row without it.
        otherwise:
          'Yêu cầu {requestId:name} đã chờ trong hàng đợi của bạn quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}). Vui lòng trình duyệt chi.',
      },
    },
    en: {
      title: 'A request has waited too long to be sent for spend approval',
      message: {
        by: 'cause',
        cases: {
          NO_HOLDER:
            'Request {requestId:name} has waited to be sent for spend approval past its limit[ by {overdueWorkingDays} working days], but the department has no head at work. Please appoint one.',
        },
        otherwise:
          'Request {requestId:name} has waited in your queue past its limit[ by {overdueWorkingDays} working days] (reminder {reminderNumber}). Please send it for spend approval.',
      },
    },
  },
  GRANT_SLA_REMINDER: {
    vi: {
      title: 'Yêu cầu cấp quyền đã quá hạn',
      message: {
        by: 'cause',
        cases: {
          NO_HOLDER:
            'Yêu cầu {requestId:name}[ của phòng {departmentId:name}] đã quá hạn cấp quyền[ {overdueWorkingDays} ngày làm việc] (hạn {dueOn:date}, nhắc lần {reminderNumber}) nhưng phòng chưa có IT Admin phụ trách đang làm việc. Vui lòng phân công IT Admin.',
        },
        otherwise:
          'Yêu cầu {requestId:name}[ của phòng {departmentId:name}] đã quá hạn cấp quyền[ {overdueWorkingDays} ngày làm việc] (hạn {dueOn:date}, nhắc lần {reminderNumber}). Vui lòng hoàn tất cấp quyền.',
      },
    },
    en: {
      title: 'A grant request is overdue',
      message: {
        by: 'cause',
        cases: {
          NO_HOLDER:
            'Request {requestId:name}[ for {departmentId:name}] is overdue for provisioning[ by {overdueWorkingDays} working days] (due {dueOn:date}, reminder {reminderNumber}), but the department has no active IT Admin in charge. Please assign an IT Admin.',
        },
        otherwise:
          'Request {requestId:name}[ for {departmentId:name}] is overdue for provisioning[ by {overdueWorkingDays} working days] (due {dueOn:date}, reminder {reminderNumber}). Please complete provisioning.',
      },
    },
  },
  FINANCE_QUESTION_REMINDER: {
    vi: {
      title: 'Câu hỏi gửi Finance chưa được trả lời',
      message:
        'Câu hỏi về yêu cầu {requestId:name} gửi Finance đã quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}).',
    },
    en: {
      title: 'A question to Finance is unanswered',
      message:
        'The question to Finance about request {requestId:name} is overdue[ by {overdueWorkingDays} working days] (reminder {reminderNumber}).',
    },
  },
  STEP_BACKLOG_ALERT: {
    vi: {
      title: 'Có người đang tồn nhiều bước',
      message:
        '{holderEmployeeId:name} đang có {openCount} bước chờ xử lý (ngưỡng {threshold}); bước cũ nhất đã chờ {oldestAgeWorkingDays} ngày làm việc.',
    },
    en: {
      title: 'Someone has a backlog of steps',
      message:
        '{holderEmployeeId:name} has {openCount} steps waiting (threshold {threshold}); the oldest has waited {oldestAgeWorkingDays} working days.',
    },
  },
  CONTROLLED_WAIT_ALERT: {
    // One sentence: the subject is the group of the context the notice is about (they exclude each other), then the optional reason
    // and hint. A null reason or hint, or a context whose key is null, never makes the whole message empty (catalogue: `null`).
    vi: {
      title: 'Có việc đang chờ vì thiếu người phụ trách',
      message:
        '[Bước {stepKind:enum} của yêu cầu {requestId:name}][Phiên bản ngân sách {year} của {costCenterId:name}][Hồ sơ gia hạn thuê bao {subscriptionId:name}] đang chờ[ vì {waitingReason:enum}].[ Cần: {configurationHint:enum}.]',
    },
    en: {
      title: 'Work is waiting for someone to be in charge',
      message:
        '[The {stepKind:enum} step of request {requestId:name}][The {year} budget version of {costCenterId:name}][The renewal case for subscription {subscriptionId:name}] is waiting[ because {waitingReason:enum}].[ Needed: {configurationHint:enum}.]',
    },
  },
} satisfies Partial<Record<InAppNotificationCode, NotificationTexts>>;
