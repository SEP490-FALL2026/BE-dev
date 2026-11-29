import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

/** Localized error messages for spend queues/batches/approvals, purchase invoices, money checks, renewals, and returns. */
export const REQUESTS_SPEND_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'BUDGET.COMMITMENT_EXISTS': {
    vi: 'Yêu cầu đã có khoản giữ cam kết ngân sách cho năm {year}.',
    en: 'The request already holds a commitment for the year {year}.',
  },
  'BUDGET.COMMITMENT_NOT_HOLDABLE': {
    vi: 'Không thể giữ khoản cam kết ngân sách theo kiểm tra hiện tại.',
    en: 'The request cannot hold a budget commitment as asked.',
  },
  CURRENCY_NOT_SUPPORTED: {
    vi: 'Loại tiền tệ {currency} hiện không được hỗ trợ.',
    en: 'The currency {currency} is not supported.',
  },
  'INVOICE_DISCREPANCY.ALREADY_CLOSED': {
    vi: 'Hồ sơ chênh lệch hóa đơn đã được đóng trước đó.',
    en: 'The invoice discrepancy case is already closed.',
  },
  'INVOICE_DISCREPANCY.DIFFERENCE_INVALID': {
    vi: 'Giá trị xử lý chênh lệch hóa đơn không hợp lệ.',
    en: 'The invoice discrepancy resolution is invalid.',
  },
  'INVOICE_DISCREPANCY.NOT_FOUND': {
    vi: 'Không tìm thấy hồ sơ chênh lệch hóa đơn.',
    en: 'The invoice discrepancy case was not found.',
  },
  MONEY_OUT_OF_RANGE: {
    vi: 'Số tiền vượt quá phạm vi cho phép của hệ thống.',
    en: 'The amount is outside the range a money value may hold.',
  },
  MONEY_SCALE_EXCEEDED: {
    vi: 'Loại tiền tệ này chỉ cho phép tối đa {allowedDecimals} chữ số thập phân.',
    en: 'This currency allows at most {allowedDecimals} decimal digit(s).',
  },
  'PURCHASE_INVOICE.ALREADY_RESUBMITTED': {
    vi: 'Hóa đơn mua sắm này đã được gửi lại trước đó.',
    en: 'The purchase invoice has already been resubmitted.',
  },
  'PURCHASE_INVOICE.DOCUMENT_INVALID': {
    vi: 'Chứng từ đính kèm hóa đơn mua sắm không hợp lệ hoặc không tồn tại.',
    en: 'The purchase invoice document is invalid.',
  },
  'PURCHASE_INVOICE.INVALID_LINE_SELECTION': {
    vi: 'Danh sách dòng kỳ mua hoặc gói được chọn trên hóa đơn không hợp lệ.',
    en: 'The selected purchase lines on the invoice are invalid.',
  },
  'PURCHASE_INVOICE.LINE_ALREADY_INVOICED': {
    vi: 'Một hoặc nhiều dòng chi phí đã được lập hóa đơn trước đó.',
    en: 'One or more selected lines have already been invoiced.',
  },
  'PURCHASE_INVOICE.LINK_NOT_FOUND': {
    vi: 'Không tìm thấy liên kết hóa đơn với yêu cầu hoặc lô mua tương ứng.',
    en: 'The purchase invoice link was not found.',
  },
  'PURCHASE_INVOICE.LOT_ALREADY_INVOICED': {
    vi: 'Lô license này đã có hóa đơn mua sắm trước đó.',
    en: 'This license lot has already been invoiced.',
  },
  'PURCHASE_INVOICE.NOT_FOUND': {
    vi: 'Không tìm thấy hóa đơn mua sắm.',
    en: 'The purchase invoice was not found.',
  },
  'PURCHASE_INVOICE.NOT_RESPONSIBLE': {
    vi: 'Bạn không phải người phụ trách thực hiện thao tác này trên hóa đơn mua sắm.',
    en: 'You are not responsible for this purchase invoice action.',
  },
  'PURCHASE_INVOICE.NOT_RETURNED': {
    vi: 'Chỉ hóa đơn bị trả lại mới có thể gửi lại.',
    en: 'Only a returned purchase invoice can be resubmitted.',
  },
  'PURCHASE_INVOICE.NOT_SUBMITTED': {
    vi: 'Hóa đơn không ở trạng thái đã gửi để thực hiện thao tác này.',
    en: 'The purchase invoice is not in the submitted state.',
  },
  'PURCHASE_INVOICE.NO_PLACE': {
    vi: 'Không xác định được phòng ban hoặc nơi hạch toán cho hóa đơn.',
    en: 'The purchase invoice has no cost attribution place.',
  },
  'PURCHASE_INVOICE.NO_VENDOR': {
    vi: 'Không xác định được nhà cung cấp cho hóa đơn mua sắm.',
    en: 'The purchase invoice has no vendor.',
  },
  'PURCHASE_INVOICE.NUMBER_TAKEN': {
    vi: 'Số hóa đơn mua sắm này đã tồn tại trong hệ thống.',
    en: 'This purchase invoice number has already been used.',
  },
  'PURCHASE_INVOICE.REQUEST_NOT_PURCHASABLE': {
    vi: 'Yêu cầu hiện không ở trạng thái cho phép lập hóa đơn mua sắm.',
    en: 'The request cannot be invoiced in its current state.',
  },
  'PURCHASE_INVOICE.SAME_PERSON': {
    vi: 'Người xác nhận hóa đơn không được trùng với người gửi hóa đơn.',
    en: 'The person confirming the invoice cannot be the submitter.',
  },
  'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED': {
    vi: 'Đợt mua seat này đã được gắn hóa đơn trước đó.',
    en: 'This seat purchase has already been invoiced.',
  },
  'PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED': {
    vi: 'Cần chọn đúng đợt mua seat tương ứng với hóa đơn.',
    en: 'A matching seat purchase must be selected for the invoice.',
  },
  'RENEWAL_REQUEST.ALREADY_REQUESTED': {
    vi: 'Quyền sử dụng này đã có yêu cầu gia hạn đang mở.',
    en: 'A renewal request is already open for this assignment.',
  },
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_FOUND': {
    vi: 'Không tìm thấy quyền sử dụng cần gia hạn.',
    en: 'The seat assignment to renew was not found.',
  },
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE': {
    vi: 'Quyền sử dụng này hiện không đủ điều kiện gia hạn.',
    en: 'The seat assignment cannot be renewed.',
  },
  'RENEWAL_REQUEST.NOT_HOLDER': {
    vi: 'Chỉ người đang giữ quyền sử dụng mới được gửi yêu cầu gia hạn.',
    en: 'Only the holder of the assignment may request renewal.',
  },
  'RENEWAL_REQUEST.WINDOW_NOT_OPEN': {
    vi: 'Chưa đến cửa sổ thời gian cho phép gửi yêu cầu gia hạn.',
    en: 'The renewal can only be sent once its renewal window opens.',
  },
  'RETURN_REQUEST.ALREADY_REQUESTED': {
    vi: 'Quyền sử dụng này đã có yêu cầu trả lại đang chờ xử lý.',
    en: 'A seat return request is already open for this assignment.',
  },
  'RETURN_REQUEST.ASSIGNMENT_NOT_FOUND': {
    vi: 'Không tìm thấy quyền sử dụng cần trả.',
    en: 'The seat assignment to return was not found.',
  },
  'RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE': {
    vi: 'Quyền sử dụng này hiện không đủ điều kiện trả lại.',
    en: 'The seat assignment is not eligible for return.',
  },
  'RETURN_REQUEST.NOT_FOUND': {
    vi: 'Không tìm thấy yêu cầu trả quyền phần mềm.',
    en: 'The seat return request was not found.',
  },
  'RETURN_REQUEST.NOT_HOLDER': {
    vi: 'Chỉ người đang giữ quyền sử dụng mới được yêu cầu trả lại.',
    en: 'Only the seat holder may submit a return request.',
  },
  'RETURN_REQUEST.NO_DEPARTMENT': {
    vi: 'Người gửi yêu cầu trả quyền hiện chưa thuộc phòng ban nào.',
    en: 'The requester belongs to no department.',
  },
  'RETURN_REQUEST.ORIGIN_MISMATCH': {
    vi: 'Không thể gửi yêu cầu trả quyền cho bản ghi thuộc nguồn không phù hợp.',
    en: 'The seat origin does not allow this return request.',
  },
  'RETURN_REQUEST.OUTSIDE_DEPARTMENT': {
    vi: 'Phòng ban của quyền sử dụng không thuộc phạm vi xử lý của bạn.',
    en: 'The seat assignment belongs to another department.',
  },
  'RETURN_REQUEST.RENEWAL_PENDING': {
    vi: 'Không thể yêu cầu trả quyền khi đang có yêu cầu gia hạn chờ xử lý.',
    en: 'Cannot request return while a renewal request is pending.',
  },
  'SPEND.BATCH_NOT_FOUND': {
    vi: 'Không tìm thấy lô duyệt chi.',
    en: 'The batch does not exist.',
  },
  'SPEND.NOT_CHECKABLE': {
    vi: 'Bước duyệt chi không ở trạng thái cho phép kiểm tra ngân sách.',
    en: 'The spend step cannot be checked in its current state.',
  },
  'SPEND.NOT_HEAD': {
    vi: 'Chỉ trưởng phòng ban mới được chuyển yêu cầu của phòng sang duyệt chi.',
    en: 'Only the head of a department sends its requests on to spend approval.',
  },
  'SPEND.NOT_IN_QUEUE': {
    vi: 'Yêu cầu {requestId} không ở hàng chờ chuyển duyệt chi.',
    en: 'The request {requestId} is not waiting to be sent on.',
  },
  'SPEND.NOT_THE_ASSIGNEE': {
    vi: 'Chỉ người đang được giao bước duyệt chi mới được quyết định.',
    en: 'Only the assignee of the spend step may decide it.',
  },
  'SPEND.NO_SPEND_STEP': {
    vi: 'Yêu cầu chưa có bước duyệt chi hợp lệ.',
    en: 'The request has no spend approval step.',
  },
  'SPEND.OWN_REQUEST': {
    vi: 'Không thể tự duyệt chi cho yêu cầu do chính mình gửi.',
    en: 'You cannot approve spend on your own request.',
  },
  'SPEND.RECHECKED_RETURNED_TO_HEAD': {
    vi: 'Ngân sách hoặc quỹ dự phòng vừa kiểm tra lại không đáp ứng nên yêu cầu đã trả về trưởng phòng; chưa ghi nhận quyết định.',
    en: 'The request was checked again, could not pass with unconfirmed reserve, and returned to the department head. Nothing was decided.',
  },
  'SPEND.RECHECKED_RETURNED_TO_REQUESTER': {
    vi: 'Ngân sách vừa kiểm tra lại không đủ nên yêu cầu đã trả về người gửi để điều chỉnh; chưa ghi nhận quyết định.',
    en: 'The request was checked again, exceeded budget, and returned to its requester for revision. Nothing was decided.',
  },
  'SPEND.REPLY_NOTE_NOT_IN_BATCH': {
    vi: 'Ghi chú phản hồi chứa yêu cầu không nằm trong lô duyệt chi: {requestIds}.',
    en: 'The reply notes name requests that are not in the batch: {requestIds}.',
  },
  'SPEND.RESERVE_CONFIRMER_IS_BENEFICIARY': {
    vi: 'Người nhận quyền trong yêu cầu không được tự xác nhận dùng quỹ dự phòng.',
    en: 'A beneficiary of the request cannot confirm reserve usage.',
  },
  'SPEND.RESERVE_NOT_PENDING': {
    vi: 'Yêu cầu không ở trạng thái chờ xác nhận dùng quỹ dự phòng.',
    en: 'Reserve confirmation is not pending for this request.',
  },
  'SPEND.REVIEW_NOT_FOUND': {
    vi: 'Không tìm thấy kết quả kiểm tra ngân sách.',
    en: 'The budget check does not exist.',
  },
  'SPEND.STEP_NOT_PENDING': {
    vi: 'Bước duyệt chi không ở trạng thái chờ quyết định.',
    en: 'The spend step is not pending decision.',
  },
  'SPEND.SUPPLEMENT_NOT_IN_QUEUE': {
    vi: 'Yêu cầu không ở trạng thái chờ lập hồ sơ bổ sung.',
    en: 'The request is not waiting in the supplement queue.',
  },
  'SPEND.SUPPLEMENT_NOT_PRICED': {
    vi: 'Yêu cầu chưa có đơn giá để lập hồ sơ bổ sung.',
    en: 'The request has no price for creating a supplement.',
  },
  'SPEND.SUPPLEMENT_NO_CHANGE': {
    vi: 'Hồ sơ bổ sung không có thay đổi nào so với đề xuất hiện tại.',
    en: 'The supplementary file introduces no change.',
  },
  'SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE': {
    vi: 'Số tháng sử dụng trong hồ sơ bổ sung vượt ngoài phạm vi cho phép.',
    en: 'The term months in the supplement are out of range.',
  },
  'SPEND.SUPPLEMENT_TERM_NOT_ASKED': {
    vi: 'Gói phần mềm này không nhận thay đổi số tháng trong hồ sơ bổ sung.',
    en: 'This plan takes no term length change in the supplement.',
  },
  'SPEND.SUPPLEMENT_TERM_NOT_REDUCED': {
    vi: 'Số tháng trong hồ sơ bổ sung phải nhỏ hơn thời hạn đã đề xuất trước đó.',
    en: 'The supplementary term must be shorter than before.',
  },
  'SPEND_BATCH.CONFIRMATION_NOT_IN_BATCH': {
    vi: 'Yêu cầu {requestId} cần xác nhận không nằm trong lô duyệt chi.',
    en: 'The request {requestId} to confirm is not in the batch.',
  },
  'STEP_CONGESTION.HOLDER_NOT_FOUND': {
    vi: 'Không tìm thấy nhân sự phụ trách bước được báo cáo ùn tắc.',
    en: 'The person the incident is about is not an employee of the organization.',
  },
  'SUPPLEMENT.CANNOT_DROP_LAST_LINE': {
    vi: 'Không thể loại bỏ toàn bộ nhân sự khỏi hồ sơ bổ sung của yêu cầu nhóm.',
    en: 'Cannot drop the last remaining person from the group supplement.',
  },
  'SUPPLEMENT.DROP_NOT_FOR_GROUP': {
    vi: 'Chỉ yêu cầu nhóm mới hỗ trợ loại bớt nhân sự trong hồ sơ bổ sung.',
    en: 'Dropping lines applies only to group requests.',
  },
  'SUPPLEMENT.LINE_NOT_DROPPABLE': {
    vi: 'Một hoặc nhiều nhân sự được chọn không thể loại khỏi hồ sơ bổ sung.',
    en: 'One or more selected lines cannot be dropped from the supplement.',
  },
};
