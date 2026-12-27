import type { InAppNotificationCode } from '../../public/notifications.types';
import type { NotificationTexts, TextTemplate } from './notification-text.types';

const RENEWAL_ALERT_AUDIENCE_VI: TextTemplate = {
  by: 'audience',
  cases: {
    SUPER_ADMIN:
      'Thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] đã đến mốc điều chỉnh của kỳ {commitment:enum} nhưng chưa có IT Admin phụ trách đang làm việc[ (người phụ trách: {responsibleItAdminEmployeeId:name})]; vui lòng đổi hoặc gán IT Admin phụ trách thuê bao để người đó ghi kết quả trước {baseDate:date}. Kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}.',
  },
  otherwise:
    'Thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] đã đến mốc điều chỉnh của kỳ {commitment:enum}: kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}. Vui lòng làm với nhà cung cấp và ghi kết quả trước {baseDate:date}.',
};

const RENEWAL_ALERT_AUDIENCE_EN: TextTemplate = {
  by: 'audience',
  cases: {
    SUPER_ADMIN:
      'Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] reached the adjustment point of its {commitment:enum} period but has no usable IT Admin in charge[ (in charge: {responsibleItAdminEmployeeId:name})]; please change or assign the IT Admin in charge so they record the outcome before {baseDate:date}. The next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}.',
  },
  otherwise:
    'Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] reached the adjustment point of its {commitment:enum} period: the next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}. Please settle it with the vendor and record the outcome before {baseDate:date}.',
};

/**
 * The sentences of SBF-20 (a subscription and the adjustment of its seats at the end of a period). The codes that `SBF-20` v3.1 added or
 * changed (`SUBSCRIPTION_RENEWAL_ALERT`, `_RED_ALERT`, `_KEPT`, `_OUTCOME_RECORDED`, `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT`,
 * `SUBSCRIPTION_EXPIRY_MARKED`, the `problem` of `_DATA_QUALITY`) are copied from section 13 of `SPEC-5A-SBF20.md`; the others are the
 * sentences of `catalog/notifications.md`. `_LATE` is no longer sent, and keeps its words for the notices
 * already stored. One entry per code, `vi` and `en`.
 */
export const SUBSCRIPTION_TEXTS = {
  // A row written before `SBF-20` v3.1 has no `commitment`: it is the old milestone, whose `milestoneDays` may be absent.
  SUBSCRIPTION_RENEWAL_ALERT: {
    vi: {
      title: 'Thuê bao đến mốc điều chỉnh số seat',
      message: {
        by: 'commitment',
        cases: {
          MONTHLY: RENEWAL_ALERT_AUDIENCE_VI,
          ANNUAL: RENEWAL_ALERT_AUDIENCE_VI,
        },
        otherwise: 'Thuê bao {subscriptionId:name} sắp đến hạn {baseDate:date}.[ Còn {milestoneDays} ngày.]',
      },
    },
    en: {
      title: 'Subscription at its adjustment point',
      message: {
        by: 'commitment',
        cases: {
          MONTHLY: RENEWAL_ALERT_AUDIENCE_EN,
          ANNUAL: RENEWAL_ALERT_AUDIENCE_EN,
        },
        otherwise: 'Subscription {subscriptionId:name} is due on {baseDate:date}.[ {milestoneDays} days left.]',
      },
    },
  },
  SUBSCRIPTION_RENEWAL_RED_ALERT: {
    vi: {
      title: 'Cảnh báo khẩn: thuê bao chưa ghi kết quả điều chỉnh',
      message: {
        by: 'audience',
        cases: {
          FINANCE:
            'Cảnh báo khẩn (để theo dõi): thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] chưa có kết quả điều chỉnh, hạn {baseDate:date}.[ IT Admin phụ trách {responsibleItAdminEmployeeId:name} cần ghi kết quả.] Kỳ sau bắt đầu {renewalOn:date} cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})]. Bạn không cần thao tác.',
          SUPER_ADMIN:
            'Còn ít ngày tới hạn {baseDate:date} mà thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] chưa có kết quả điều chỉnh và chưa có IT Admin phụ trách đang làm việc[ (người phụ trách: {responsibleItAdminEmployeeId:name})]. Vui lòng đổi hoặc gán IT Admin phụ trách thuê bao để người đó ghi kết quả. Kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}.',
        },
        otherwise:
          'Còn ít ngày tới hạn {baseDate:date} mà thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] chưa có kết quả điều chỉnh. Kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}.',
      },
    },
    en: {
      title: 'Red alert: subscription adjustment not recorded',
      message: {
        by: 'audience',
        cases: {
          FINANCE:
            'Red alert (for your information): subscription {subscriptionId:name}[ (workspace {workspaceId:name})] has no adjustment outcome, deadline {baseDate:date}.[ The IT Admin in charge, {responsibleItAdminEmployeeId:name}, must record it.] The next period from {renewalOn:date} needs {seatsNeeded} seats[ (currently {purchasedQuantity})]. No action is needed from you.',
          SUPER_ADMIN:
            'Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] has no adjustment outcome, its deadline {baseDate:date} is close and it has no usable IT Admin in charge[ (in charge: {responsibleItAdminEmployeeId:name})]. Please change or assign the IT Admin in charge so they record it. The next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}.',
        },
        otherwise:
          'Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] has no adjustment outcome and its deadline {baseDate:date} is close. The next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}.',
      },
    },
  },
  SUBSCRIPTION_RENEWAL_KEPT: {
    vi: {
      title: 'Thuê bao gói tháng giữ nguyên số seat',
      message:
        'Thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] không được ghi điều chỉnh trước ngày thanh toán {renewalOn:date}, nên giữ nguyên {purchasedQuantity} seat trong khi chỉ cần {seatsNeeded}.',
    },
    en: {
      title: 'Monthly subscription kept its seats',
      message:
        'No adjustment was recorded for subscription {subscriptionId:name}[ (workspace {workspaceId:name})] before its payment day {renewalOn:date}, so it keeps {purchasedQuantity} seats while {seatsNeeded} are needed.',
    },
  },
  SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED: {
    vi: {
      title: 'Đã ghi kết quả điều chỉnh thuê bao',
      message: {
        by: 'substitute',
        cases: {
          true: 'Kết quả điều chỉnh thuê bao {subscriptionId:name}: {choice:enum}[ {quantity} seat][ (kỳ trước: {previousQuantity})], nhà cung cấp {outcome:enum}.[ Kỳ mới bắt đầu {renewalOn:date}.] Kết quả được một IT Admin khác ghi thay IT Admin phụ trách.',
        },
        otherwise:
          'Kết quả điều chỉnh thuê bao {subscriptionId:name}: {choice:enum}[ {quantity} seat][ (kỳ trước: {previousQuantity})], nhà cung cấp {outcome:enum}.[ Kỳ mới bắt đầu {renewalOn:date}.]',
      },
    },
    en: {
      title: 'Subscription adjustment recorded',
      message: {
        by: 'substitute',
        cases: {
          true: 'Adjustment of subscription {subscriptionId:name}: {choice:enum}[ {quantity} seats][ (previously {previousQuantity})], vendor {outcome:enum}.[ The new period starts {renewalOn:date}.] Recorded by another IT Admin on behalf of the IT Admin in charge.',
        },
        otherwise:
          'Adjustment of subscription {subscriptionId:name}: {choice:enum}[ {quantity} seats][ (previously {previousQuantity})], vendor {outcome:enum}.[ The new period starts {renewalOn:date}.]',
      },
    },
  },
  // `problem` is `NO_ALERT_ANCHOR` (no date at all) or `NO_NOTICE_DEADLINE` (a plan by the year with no deadline to cancel: the renewal date stands in).
  SUBSCRIPTION_RENEWAL_DATA_QUALITY: {
    vi: {
      title: 'Thuê bao thiếu thông tin hợp đồng',
      message: {
        by: 'problem',
        cases: {
          NO_NOTICE_DEADLINE:
            'Thuê bao {subscriptionId:name} {problem:enum} nên hệ thống nhắc theo ngày gia hạn. Vui lòng bổ sung hạn chót báo hủy trong thông tin hợp đồng.',
        },
        otherwise:
          'Thuê bao {subscriptionId:name} chưa có hạn báo hủy hoặc ngày hết hạn nên hệ thống chưa thể nhắc gia hạn. Vui lòng bổ sung thông tin hợp đồng.',
      },
    },
    en: {
      title: 'Subscription is missing contract data',
      message: {
        by: 'problem',
        cases: {
          NO_NOTICE_DEADLINE:
            'Subscription {subscriptionId:name} has {problem:enum}, so reminders follow its renewal date. Please add the cancellation deadline to the contract details.',
        },
        otherwise:
          'Subscription {subscriptionId:name} has no cancellation deadline or end date, so renewal reminders cannot be sent. Please complete the contract details.',
      },
    },
  },
  SUBSCRIPTION_RENEWAL_LATE: {
    vi: {
      title: 'Gia hạn thuê bao chưa được thực hiện đúng hạn',
      message:
        'Đã đến {baseDate:date} nhưng quyết định gia hạn thuê bao {subscriptionId:name} vẫn chưa ghi nhận kết quả với nhà cung cấp. Vui lòng thực hiện và cập nhật kết quả.',
    },
    en: {
      title: 'Subscription renewal not carried out on time',
      message:
        '{baseDate:date} has arrived but the renewal decision for subscription {subscriptionId:name} still has no outcome recorded with the vendor. Please carry it out and record the result.',
    },
  },
  // Sent past the `end` of a period that renews by itself with nothing recorded, and when an outcome was recorded as a smaller or no renewal
  // and the vendor renewed all the same. `renewalId` is null for the first.
  SUBSCRIPTION_AUTO_RENEWAL_INCIDENT: {
    vi: {
      title: 'Sự cố gia hạn ngoài ý muốn',
      message:
        'Thuê bao {subscriptionId:name}[ ({purchasedQuantity} seat)] có thể đã được nhà cung cấp tự gia hạn vào {baseDate:date} ngoài ý muốn[; IT Admin đã ghi {chosenQuantity} seat]. Vui lòng kiểm tra với nhà cung cấp.[ IT Admin phụ trách: {responsibleItAdminEmployeeId:name}.][ Có {leftRevokingCount} quyền đang thu hồi không được chuyển sang kỳ mới.]',
    },
    en: {
      title: 'Unintended renewal',
      message:
        'Subscription {subscriptionId:name}[ ({purchasedQuantity} seats)] may have been renewed by the vendor on {baseDate:date} unintentionally[; the IT Admin recorded {chosenQuantity} seats]. Please check with the vendor.[ IT Admin in charge: {responsibleItAdminEmployeeId:name}.][ Rights left in the previous period during revocation: {leftRevokingCount}.]',
    },
  },
  // Sent past the `end` of a period that does not renew by itself (a year, or a month with an end date) with nothing recorded.
  SUBSCRIPTION_EXPIRY_MARKED: {
    vi: {
      title: 'Thuê bao hết hạn chưa gia hạn',
      message:
        'Đã qua ngày gia hạn {baseDate:date} mà thuê bao {subscriptionId:name} chưa ghi kết quả và vẫn còn quyền đang gán. Quyền có thể bị nhà cung cấp tạm ngưng.[ Thuê bao kết thúc {endDate:date}.][ IT Admin phụ trách: {responsibleItAdminEmployeeId:name}.]',
    },
    en: {
      title: 'Subscription expired without renewal',
      message:
        'The renewal day {baseDate:date} of subscription {subscriptionId:name} has passed with no outcome recorded while seats are still assigned. The vendor may suspend them.[ The subscription ends on {endDate:date}.][ IT Admin in charge: {responsibleItAdminEmployeeId:name}.]',
    },
  },
  SUBSCRIPTION_SEATS_INCREASED: {
    vi: {
      title: 'Thuê bao được mua thêm seat',
      message:
        '{changedByEmployeeId:name} đã tăng số seat của thuê bao {subscriptionId:name} từ {fromQuantity} lên {toQuantity}.',
    },
    en: {
      title: 'Seats added to a subscription',
      message:
        '{changedByEmployeeId:name} increased the seats of subscription {subscriptionId:name} from {fromQuantity} to {toQuantity}.',
    },
  },
  SUBSCRIPTION_SEATS_REDUCED: {
    vi: {
      title: 'Thuê bao bị giảm số seat',
      message:
        '{changedByEmployeeId:name} đã giảm số seat của thuê bao {subscriptionId:name} từ {fromQuantity} xuống {toQuantity}.',
    },
    en: {
      title: 'Seats reduced on a subscription',
      message:
        '{changedByEmployeeId:name} reduced the seats of subscription {subscriptionId:name} from {fromQuantity} to {toQuantity}.',
    },
  },
  SUBSCRIPTION_SEATS_BOUGHT: {
    vi: {
      title: 'Đã ghi nhận mua thêm seat',
      message: '{recordedByEmployeeId:name} đã ghi nhận mua thêm {quantity} seat cho thuê bao {subscriptionId:name}.',
    },
    en: {
      title: 'Additional seats purchased',
      message:
        '{recordedByEmployeeId:name} recorded a purchase of {quantity} seat(s) for subscription {subscriptionId:name}.',
    },
  },
  SEAT_PURCHASE_INVOICE_OVERDUE: {
    vi: {
      title: 'Hóa đơn mua thêm seat quá hạn',
      message:
        'Lần mua seat trên thuê bao {subscriptionId:name} đã quá hạn nộp hóa đơn ({dueOn:date}). Vui lòng nộp hóa đơn.',
    },
    en: {
      title: 'Seat purchase invoice overdue',
      message:
        'A seat purchase on subscription {subscriptionId:name} has passed its invoice due date ({dueOn:date}). Please submit the invoice.',
    },
  },
  SEAT_LEDGER_VENDOR_RECORDED: {
    vi: {
      title: 'Đối chiếu số seat với nhà cung cấp',
      message:
        '{recordedByEmployeeId:name} đã ghi nhận điều chỉnh {delta} seat theo nhà cung cấp cho thuê bao {subscriptionId:name} (hiệu lực {effectiveOn:date}).',
    },
    en: {
      title: 'Vendor seat ledger adjustment recorded',
      message:
        '{recordedByEmployeeId:name} recorded a vendor seat adjustment of {delta} seat(s) on subscription {subscriptionId:name} (effective {effectiveOn:date}).',
    },
  },
  STOCK_IDLE_TASK_OPENED: {
    vi: {
      title: 'Cần xử lý kho: chi phí seat trống vượt 10%',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT: 'Chi phí license trống tháng {month} là {ratioPercent} %. Ghi kết quả trước {dueOn:date}.',
        },
        otherwise: 'Chi phí seat trống tháng {month} là {ratioPercent} %. Ghi kết quả trước {dueOn:date}.',
      },
    },
    en: {
      title: 'New stock task: idle cost over 10 %',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT: 'The idle license cost of {month} is {ratioPercent} %. Record the outcome by {dueOn:date}.',
        },
        otherwise: 'The idle seat cost of {month} is {ratioPercent} %. Record the outcome by {dueOn:date}.',
      },
    },
  },
  STOCK_IDLE_TASK_OVERDUE: {
    vi: {
      title: 'Việc kho quá hạn',
      message: {
        by: 'subjectKind',
        cases: { LICENSE_LOT: 'Việc về license trống tháng {month} đã quá hạn ({dueOn:date}).' },
        otherwise: 'Việc về seat trống tháng {month} đã quá hạn ({dueOn:date}).',
      },
    },
    en: {
      title: 'Stock task overdue',
      message: {
        by: 'subjectKind',
        cases: { LICENSE_LOT: 'The task on the idle licenses of {month} is past its due day ({dueOn:date}).' },
        otherwise: 'The task on the idle seats of {month} is past its due day ({dueOn:date}).',
      },
    },
  },
  SUBSCRIPTION_PRICE_REVIEW: {
    vi: {
      title: 'Cần cập nhật giá tháng thuê bao',
      message: 'Hóa đơn của {subscriptionId:name} lệch do tỷ giá hoặc phí thẻ; hãy cập nhật giá tháng.',
    },
    en: {
      title: 'Subscription monthly price review needed',
      message:
        'An invoice for {subscriptionId:name} differed due to exchange rate or card fees; please update the monthly price.',
    },
  },
  WORKSPACE_ADMIN_NOT_WORKING: {
    vi: {
      title: 'Quản trị viên workspace thôi làm việc',
      message:
        '{employeeId:name} trên workspace {workspaceId:name} không còn là IT Admin đang làm việc; hiện còn {workingAdminCount} quản trị viên đang làm việc.',
    },
    en: {
      title: 'Workspace admin no longer working',
      message:
        '{employeeId:name} on workspace {workspaceId:name} is no longer a working IT Admin; {workingAdminCount} working admin(s) remain.',
    },
  },
  WORKSPACE_EMERGENCY_SEAT_ENDED: {
    vi: {
      title: 'Seat tài khoản quản trị khẩn cấp đã kết thúc',
      message: {
        by: 'endReason',
        cases: {
          NO_NEXT_LINE:
            'Seat của tài khoản quản trị khẩn cấp cho {applicationId:name}, gói {planId:name}, kết thúc từ {endOn:date} vì kỳ kế không có dòng phù hợp.',
          LINE_CLOSED:
            'Seat của tài khoản quản trị khẩn cấp cho {applicationId:name}, gói {planId:name}, kết thúc từ {endOn:date} vì dòng đã đóng.',
          WORKSPACE_CHANGED:
            'Seat của tài khoản quản trị khẩn cấp cho {applicationId:name}, gói {planId:name}, kết thúc từ {endOn:date} vì thuê bao đã đổi workspace.',
        },
        otherwise:
          'Seat của tài khoản quản trị khẩn cấp cho {applicationId:name}, gói {planId:name}, kết thúc từ {endOn:date}.',
      },
    },
    en: {
      title: 'Emergency admin seat ended',
      message: {
        by: 'endReason',
        cases: {
          NO_NEXT_LINE:
            'The emergency admin seat for {applicationId:name}, plan {planId:name}, ends on {endOn:date} because the next period has no matching line.',
          LINE_CLOSED:
            'The emergency admin seat for {applicationId:name}, plan {planId:name}, ends on {endOn:date} because the line closed.',
          WORKSPACE_CHANGED:
            'The emergency admin seat for {applicationId:name}, plan {planId:name}, ends on {endOn:date} because the subscription moved to another workspace.',
        },
        otherwise: 'The emergency admin seat for {applicationId:name}, plan {planId:name}, ends on {endOn:date}.',
      },
    },
  },
  INVOICE_TASK_OPENED: {
    vi: {
      title: 'Cần nộp hóa đơn kỳ mới',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT:
            'Lô bản quyền mua ngày {paymentDate:date} chưa có hóa đơn. Nộp hóa đơn trước {dueOn:date}.[ Gói {planId:name}.]',
          REQUEST:
            'Kỳ thanh toán ngày {paymentDate:date} của yêu cầu chưa có hóa đơn. Nộp hóa đơn trước {dueOn:date}.[ Gói {planId:name}.]',
        },
        otherwise:
          'Kỳ thanh toán ngày {paymentDate:date} của thuê bao chưa có hóa đơn. Nộp hóa đơn trước {dueOn:date}.[ Gói {planId:name}.]',
      },
    },
    en: {
      title: 'Invoice submission task opened',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT:
            'The license lot purchased on {paymentDate:date} has no invoice yet. Submit the invoice by {dueOn:date}.[ Plan: {planId:name}.]',
          REQUEST:
            'The billing period on {paymentDate:date} for this request has no invoice yet. Submit the invoice by {dueOn:date}.[ Plan: {planId:name}.]',
        },
        otherwise:
          'The billing period on {paymentDate:date} for this subscription has no invoice yet. Submit the invoice by {dueOn:date}.[ Plan: {planId:name}.]',
      },
    },
  },
  INVOICE_TASK_OVERDUE: {
    vi: {
      title: 'Quá hạn nộp hóa đơn kỳ',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT:
            'Tác vụ nộp hóa đơn cho lô bản quyền mua ngày {paymentDate:date} đã quá hạn ({dueOn:date}).[ Gói {planId:name}.]',
          REQUEST:
            'Tác vụ nộp hóa đơn cho kỳ thanh toán ngày {paymentDate:date} của yêu cầu đã quá hạn ({dueOn:date}).[ Gói {planId:name}.]',
        },
        otherwise:
          'Tác vụ nộp hóa đơn cho kỳ thanh toán ngày {paymentDate:date} của thuê bao đã quá hạn ({dueOn:date}).[ Gói {planId:name}.]',
      },
    },
    en: {
      title: 'Invoice submission task overdue',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT:
            'The invoice submission task for the license lot purchased on {paymentDate:date} is past its due day ({dueOn:date}).[ Plan: {planId:name}.]',
          REQUEST:
            'The invoice submission task for the billing period on {paymentDate:date} of this request is past its due day ({dueOn:date}).[ Plan: {planId:name}.]',
        },
        otherwise:
          'The invoice submission task for the billing period on {paymentDate:date} of this subscription is past its due day ({dueOn:date}).[ Plan: {planId:name}.]',
      },
    },
  },
  INVOICE_TASK_UNASSIGNED: {
    vi: {
      title: 'Tác vụ nộp hóa đơn chưa có người phụ trách',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT:
            'Tác vụ nộp hóa đơn cho lô bản quyền chưa có IT Admin phụ trách đang làm việc. Hạn nộp: {dueOn:date}.[ Gói {planId:name}.]',
          REQUEST:
            'Tác vụ nộp hóa đơn cho yêu cầu chưa có IT Admin phụ trách đang làm việc. Hạn nộp: {dueOn:date}.[ Gói {planId:name}.]',
        },
        otherwise:
          'Tác vụ nộp hóa đơn cho thuê bao chưa có IT Admin phụ trách đang làm việc. Hạn nộp: {dueOn:date}.[ Gói {planId:name}.]',
      },
    },
    en: {
      title: 'Unassigned invoice submission task',
      message: {
        by: 'subjectKind',
        cases: {
          LICENSE_LOT:
            'An invoice submission task for a license lot has no usable IT Admin recipient. Due by {dueOn:date}.[ Plan: {planId:name}.]',
          REQUEST:
            'An invoice submission task for a request has no usable IT Admin recipient. Due by {dueOn:date}.[ Plan: {planId:name}.]',
        },
        otherwise:
          'An invoice submission task for a subscription has no usable IT Admin recipient. Due by {dueOn:date}.[ Plan: {planId:name}.]',
      },
    },
  },
} satisfies Partial<Record<InAppNotificationCode, NotificationTexts>>;
