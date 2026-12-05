import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

/** Localized success texts for the access-request, ticket, assessment, and spend approval flows. */
export const REQUESTS_SUCCESS_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'ACCESS_REQUEST.ASSESSMENT_COMPLETED': {
    vi: 'Đã hoàn tất đánh giá đề xuất phần mềm mới.',
    en: 'Completed the new software request assessment.',
  },
  'ACCESS_REQUEST.ASSESSMENT_FETCHED': {
    vi: 'Đã lấy thông tin đánh giá kỹ thuật.',
    en: 'Fetched the request assessment.',
  },
  'ACCESS_REQUEST.ASSESSMENT_REJECTED': {
    vi: 'Đã từ chối đề xuất phần mềm mới ở bước đánh giá.',
    en: 'Rejected the new software request at assessment.',
  },
  'ACCESS_REQUEST.ASSESSMENT_SAVED': {
    vi: 'Đã lưu nháp thông tin đánh giá.',
    en: 'Saved the assessment draft.',
  },
  'ACCESS_REQUEST.CANCELLED': {
    vi: 'Đã đóng yêu cầu do nhân sự liên quan đã rời hoặc chuyển bộ phận.',
    en: 'Closed the access request due to departure or transfer.',
  },
  'ACCESS_REQUEST.CATALOG_LINKED': {
    vi: 'Đã liên kết yêu cầu với gói trong danh mục.',
    en: 'Linked the request to the catalog plan.',
  },
  'ACCESS_REQUEST.DRAFTS_LISTED': {
    vi: 'Đã lấy danh sách bản nháp yêu cầu.',
    en: 'Listed access request drafts.',
  },
  'ACCESS_REQUEST.DRAFT_DELETED': {
    vi: 'Đã xóa bản nháp yêu cầu.',
    en: 'Deleted the access request draft.',
  },
  'ACCESS_REQUEST.DRAFT_SAVED': {
    vi: 'Đã lưu bản nháp yêu cầu.',
    en: 'Saved the access request draft.',
  },
  'ACCESS_REQUEST.FETCHED': {
    vi: 'Đã lấy chi tiết yêu cầu cấp quyền.',
    en: 'Fetched the access request.',
  },
  'ACCESS_REQUEST.INTERNAL_SOFTWARE_REGISTERED': {
    vi: 'Đã đăng ký phần mềm nội bộ và hoàn tất bước đánh giá.',
    en: 'Registered internal software and completed assessment.',
  },
  'ACCESS_REQUEST.LINE_CANCELLED': {
    vi: 'Đã đóng dòng yêu cầu do người nhận quyền đã rời hoặc chuyển bộ phận.',
    en: 'Closed the group request line due to departure or transfer.',
  },
  'ACCESS_REQUEST.NEED_DECIDED': {
    vi: 'Đã ghi nhận quyết định duyệt nhu cầu.',
    en: 'Recorded the need step decision.',
  },
  'ACCESS_REQUEST.PREVIEWED': {
    vi: 'Đã xem trước thông tin gửi yêu cầu.',
    en: 'Previewed the access request.',
  },
  'ACCESS_REQUEST.PROPOSED': {
    vi: 'Đã gửi đề xuất phần mềm mới.',
    en: 'Submitted the new software proposal.',
  },
  'ACCESS_REQUEST.RENEWAL_SUBMITTED': {
    vi: 'Đã gửi yêu cầu gia hạn quyền phần mềm.',
    en: 'Submitted the renewal request.',
  },
  'ACCESS_REQUEST.RESUBMITTED': {
    vi: 'Đã gửi lại yêu cầu sau khi bổ sung.',
    en: 'Resubmitted the access request.',
  },
  'ACCESS_REQUEST.SIMILAR_SEATS_LISTED': {
    vi: 'Đã lấy danh sách quyền tương tự trong phòng ban.',
    en: 'Listed similar seats in the department.',
  },
  'ACCESS_REQUEST.SUBMITTED': {
    vi: 'Đã gửi yêu cầu cấp quyền thành công.',
    en: 'Submitted the access request.',
  },
  'ACCESS_REQUEST.SUPPLEMENTS_LISTED': {
    vi: 'Đã lấy danh sách hồ sơ bổ sung.',
    en: 'Listed request supplements.',
  },
  'ACCESS_REQUEST.SUPPLEMENT_ADDED': {
    vi: 'Đã tạo hồ sơ bổ sung để gửi lại duyệt chi.',
    en: 'Created the request supplement.',
  },
  'ACCESS_REQUEST.TIMINGS_FETCHED': {
    vi: 'Đã lấy số liệu thời gian xử lý của yêu cầu.',
    en: 'Fetched the access request timings.',
  },
  'ACCESS_REQUEST.WITHDRAWN': {
    vi: 'Đã rút yêu cầu cấp quyền.',
    en: 'Withdrew the access request.',
  },
  'ACCESS_REQUEST_HISTORY.DEPARTMENT_LISTED': {
    vi: 'Đã lấy danh sách yêu cầu của phòng ban.',
    en: 'Listed department access requests.',
  },
  'ACCESS_REQUEST_HISTORY.EVENTS_LISTED': {
    vi: 'Đã lấy lịch sử sự kiện của yêu cầu.',
    en: 'Listed access request events.',
  },
  'BUDGET_CHECK.FETCHED': {
    vi: 'Đã lấy kết quả kiểm tra ngân sách của yêu cầu.',
    en: 'Fetched the budget check result.',
  },
  'BUDGET_CHECK.YEARS_LISTED': {
    vi: 'Đã lấy chi tiết kiểm tra ngân sách theo từng năm.',
    en: 'Listed yearly budget checks.',
  },
  'GROUP_REQUEST.CANDIDATES_LISTED': {
    vi: 'Đã lấy danh sách nhân sự có thể đưa vào yêu cầu nhóm.',
    en: 'Listed group request candidate employees.',
  },
  'GROUP_REQUEST.CHECKED': {
    vi: 'Đã kiểm tra điều kiện gửi yêu cầu nhóm.',
    en: 'Checked group request eligibility.',
  },
  'GROUP_REQUEST.LINES_LISTED': {
    vi: 'Đã lấy danh sách thành viên trong yêu cầu nhóm.',
    en: 'Listed group request lines.',
  },
  'GROUP_REQUEST.LINE_WITHDRAWN': {
    vi: 'Đã rút quyền cho nhân sự khỏi yêu cầu nhóm.',
    en: 'Withdrew the group request line.',
  },
  'GROUP_REQUEST.NEED_DECIDED': {
    vi: 'Đã ghi nhận quyết định duyệt nhu cầu cho từng dòng.',
    en: 'Recorded need decisions for group request lines.',
  },
  'GROUP_REQUEST.SUBMITTED': {
    vi: 'Đã gửi yêu cầu cấp quyền nhóm thành công.',
    en: 'Submitted the group access request.',
  },
  'INVOICE_DISCREPANCY.CLOSED': {
    vi: 'Đã đóng hồ sơ chênh lệch hóa đơn.',
    en: 'Closed the invoice discrepancy case.',
  },
  'INVOICE_DISCREPANCY.READ': {
    vi: 'Đã lấy thông tin hồ sơ chênh lệch hóa đơn.',
    en: 'Fetched the invoice discrepancy case.',
  },
  'PURCHASE_INVOICE.CONFIRMED': {
    vi: 'Đã xác nhận hóa đơn mua sắm.',
    en: 'Confirmed the purchase invoice.',
  },
  'PURCHASE_INVOICE.PREVIEWED': {
    vi: 'Đã xem trước phân bổ hóa đơn mua sắm.',
    en: 'Previewed the purchase invoice.',
  },
  'PURCHASE_INVOICE.READ': {
    vi: 'Đã lấy thông tin hóa đơn mua sắm.',
    en: 'Fetched the purchase invoice.',
  },
  'PURCHASE_INVOICE.RECONCILIATION_FOUND': {
    vi: 'Đã lấy bảng đối chiếu hóa đơn mua sắm.',
    en: 'Fetched the purchase invoice reconciliation.',
  },
  'PURCHASE_INVOICE.RESUBMITTED': {
    vi: 'Đã gửi lại hóa đơn mua sắm.',
    en: 'Resubmitted the purchase invoice.',
  },
  'PURCHASE_INVOICE.RETURNED': {
    vi: 'Đã trả lại hóa đơn mua sắm để chỉnh sửa.',
    en: 'Returned the purchase invoice.',
  },
  'PURCHASE_INVOICE.SUBMITTED': {
    vi: 'Đã gửi hóa đơn mua sắm.',
    en: 'Submitted the purchase invoice.',
  },
  'REQUEST_TICKET.FOUND': {
    vi: 'Đã lấy thông tin phiếu yêu cầu.',
    en: 'Fetched the request ticket.',
  },
  'REQUEST_TICKET.NEED_DECIDED': {
    vi: 'Đã ghi nhận quyết định duyệt nhu cầu cho phiếu yêu cầu.',
    en: 'Decided need steps on the request ticket.',
  },
  'REQUEST_TICKET.SPEND_DECIDED': {
    vi: 'Đã ghi nhận quyết định duyệt chi cho phiếu yêu cầu.',
    en: 'Decided spend steps on the request ticket.',
  },
  'REQUEST_TICKET.SUBMITTED': {
    vi: 'Đã gửi phiếu yêu cầu thành công.',
    en: 'Submitted the request ticket.',
  },
  'REQUEST_TICKET.WITHDRAWN': {
    vi: 'Đã rút phiếu yêu cầu.',
    en: 'Withdrew the request ticket.',
  },
  'RETURN_REQUEST.READ': {
    vi: 'Đã lấy thông tin yêu cầu trả quyền.',
    en: 'Fetched the seat return request.',
  },
  'RETURN_REQUEST.SUBMITTED': {
    vi: 'Đã gửi yêu cầu trả quyền phần mềm.',
    en: 'Submitted the seat return request.',
  },
  'SPEND.RESERVE_CONFIRMED': {
    vi: 'Đã xác nhận sử dụng quỹ dự phòng cho bước duyệt chi.',
    en: 'Confirmed reserve usage for spend approval.',
  },
  'SPEND_APPROVAL.DECIDED': {
    vi: 'Đã ghi nhận quyết định duyệt chi.',
    en: 'Recorded the spend approval decision.',
  },
  'SPEND_APPROVAL.FETCHED': {
    vi: 'Đã lấy chi tiết bước duyệt chi.',
    en: 'Fetched the spend approval detail.',
  },
  'SPEND_APPROVAL.LINES_DECIDED': {
    vi: 'Đã ghi nhận quyết định duyệt chi cho từng dòng.',
    en: 'Recorded spend decisions for group request lines.',
  },
  'SPEND_BATCH.DECIDED': {
    vi: 'Đã ghi nhận quyết định cho lô duyệt chi.',
    en: 'Decided the spend approval batch.',
  },
  'SPEND_BATCH.FETCHED': {
    vi: 'Đã lấy thông tin lô duyệt chi.',
    en: 'Fetched the spend approval batch.',
  },
  'SPEND_BATCH.ITEMS_LISTED': {
    vi: 'Đã lấy danh sách mục trong lô duyệt chi.',
    en: 'Listed spend approval batch items.',
  },
  'SPEND_BATCH.SUBMITTED': {
    vi: 'Đã gửi lô yêu cầu sang bước duyệt chi.',
    en: 'Submitted the spend approval batch.',
  },
  'SPEND_QUEUE.LISTED': {
    vi: 'Đã lấy danh sách chờ chuyển duyệt chi.',
    en: 'Listed items in the spend submission queue.',
  },
  'STEP_CONGESTION.INCIDENT_RECORDED': {
    vi: 'Đã ghi nhận sự cố ùn tắc bước xử lý.',
    en: 'Recorded the step congestion incident.',
  },
  'PURCHASE_INVOICE.SIGNING_CODE_SENT': {
    vi: 'Đã gửi mã xác thực 6 chữ số tới email đăng nhập để ký hóa đơn.',
    en: 'Sent a 6-digit signing verification code to your login email.',
  },
  'EXCHANGE_RATE.LISTED': {
    vi: 'Đã lấy danh sách tỷ giá ngoại tệ đã ghi nhận.',
    en: 'Listed recorded daily exchange rates.',
  },
  'INVOICE_TASK.LISTED': {
    vi: 'Đã lấy danh sách tác vụ nộp hóa đơn kỳ.',
    en: 'Listed periodic invoice submission tasks.',
  },
  'INVOICE_TASK.FETCHED': {
    vi: 'Đã lấy chi tiết tác vụ nộp hóa đơn kỳ.',
    en: 'Fetched periodic invoice submission task details.',
  },
};
