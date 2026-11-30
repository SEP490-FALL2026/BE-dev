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
    rawEnDefaults: [/^The request cannot hold a commitment as asked: [A-Z0-9_]+\.$/],
  },
  CURRENCY_NOT_SUPPORTED: {
    vi: 'Loại tiền tệ {currency} hiện không được hỗ trợ.',
    en: 'The currency {currency} is not supported.',
  },
  'INVOICE_DISCREPANCY.ALREADY_CLOSED': {
    vi: 'Hồ sơ chênh lệch hóa đơn đã được đóng trước đó.',
    en: 'The case of an invoice that differs was refused: ALREADY_CLOSED.',
  },
  'INVOICE_DISCREPANCY.DIFFERENCE_INVALID': {
    vi: 'Giá trị xử lý chênh lệch hóa đơn không hợp lệ.',
    en: 'The case of an invoice that differs was refused: DIFFERENCE_INVALID.',
  },
  'INVOICE_DISCREPANCY.NOT_FOUND': {
    vi: 'Không tìm thấy hồ sơ chênh lệch hóa đơn.',
    en: 'The case of an invoice that differs was refused: NOT_FOUND.',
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
    en: 'The purchase invoice was refused: ALREADY_RESUBMITTED.',
  },
  'PURCHASE_INVOICE.DOCUMENT_INVALID': {
    vi: 'Chứng từ đính kèm hóa đơn mua sắm không hợp lệ hoặc không tồn tại.',
    en: 'The purchase invoice document is invalid.',
    rawEnDefaults: [/^The purchase invoice was refused: DOCUMENT_INVALID \([A-Z0-9_]+\)\.$/],
  },
  'PURCHASE_INVOICE.INVALID_LINE_SELECTION': {
    vi: 'Danh sách dòng kỳ mua hoặc gói được chọn trên hóa đơn không hợp lệ.',
    en: 'The purchase invoice was refused: INVALID_LINE_SELECTION.',
  },
  'PURCHASE_INVOICE.LINE_ALREADY_INVOICED': {
    vi: 'Một hoặc nhiều dòng chi phí đã được lập hóa đơn trước đó.',
    en: 'The purchase invoice was refused: LINE_ALREADY_INVOICED.',
  },
  'PURCHASE_INVOICE.LINK_NOT_FOUND': {
    vi: 'Không tìm thấy liên kết hóa đơn với yêu cầu hoặc lô mua tương ứng.',
    en: 'The purchase invoice was refused: LINK_NOT_FOUND.',
  },
  'PURCHASE_INVOICE.LOT_ALREADY_INVOICED': {
    vi: 'Lô license này đã có hóa đơn mua sắm trước đó.',
    en: 'The purchase invoice was refused: LOT_ALREADY_INVOICED.',
  },
  'PURCHASE_INVOICE.NOT_FOUND': {
    vi: 'Không tìm thấy hóa đơn mua sắm.',
    en: 'The purchase invoice was refused: NOT_FOUND.',
  },
  'PURCHASE_INVOICE.NOT_RESPONSIBLE': {
    vi: 'Bạn không phải người phụ trách thực hiện thao tác này trên hóa đơn mua sắm.',
    en: 'The purchase invoice was refused: NOT_RESPONSIBLE.',
  },
  'PURCHASE_INVOICE.NOT_RETURNED': {
    vi: 'Chỉ hóa đơn bị trả lại mới có thể gửi lại.',
    en: 'The purchase invoice was refused: NOT_RETURNED.',
  },
  'PURCHASE_INVOICE.NOT_SUBMITTED': {
    vi: 'Hóa đơn không ở trạng thái đã gửi để thực hiện thao tác này.',
    en: 'The purchase invoice was refused: NOT_SUBMITTED.',
  },
  'PURCHASE_INVOICE.NO_PLACE': {
    vi: 'Không xác định được phòng ban hoặc nơi hạch toán cho hóa đơn.',
    en: 'The purchase invoice was refused: NO_PLACE.',
  },
  'PURCHASE_INVOICE.NO_VENDOR': {
    vi: 'Không xác định được nhà cung cấp cho hóa đơn mua sắm.',
    en: 'The purchase invoice was refused: NO_VENDOR.',
  },
  'PURCHASE_INVOICE.NUMBER_TAKEN': {
    vi: 'Số hóa đơn mua sắm này đã tồn tại trong hệ thống.',
    en: 'The purchase invoice was refused: NUMBER_TAKEN.',
  },
  'PURCHASE_INVOICE.REQUEST_NOT_PURCHASABLE': {
    vi: 'Yêu cầu hiện không ở trạng thái cho phép lập hóa đơn mua sắm.',
    en: 'The request cannot be invoiced in its current state.',
    rawEnDefaults: [/^The purchase invoice was refused: REQUEST_NOT_PURCHASABLE \([A-Z0-9_]+\)\.$/],
  },
  'PURCHASE_INVOICE.SAME_PERSON': {
    vi: 'Người xác nhận hóa đơn không được trùng với người gửi hóa đơn.',
    en: 'The purchase invoice was refused: SAME_PERSON.',
  },
  'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED': {
    vi: 'Đợt mua seat này đã được gắn hóa đơn trước đó.',
    en: 'The purchase invoice was refused: SEAT_PURCHASE_INVOICED.',
  },
  'PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED': {
    vi: 'Cần chọn đúng đợt mua seat tương ứng với hóa đơn.',
    en: 'The purchase invoice was refused: SEAT_PURCHASE_REQUIRED.',
  },
  'RENEWAL_REQUEST.ALREADY_REQUESTED': {
    vi: 'Quyền sử dụng này đã có yêu cầu gia hạn đang mở.',
    en: 'The renewal is refused: ALREADY_REQUESTED.',
  },
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_FOUND': {
    vi: 'Không tìm thấy quyền sử dụng cần gia hạn.',
    en: 'The renewal is refused: ASSIGNMENT_NOT_FOUND.',
  },
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE': {
    vi: 'Quyền sử dụng này hiện không đủ điều kiện gia hạn.',
    en: 'The renewal is refused: ASSIGNMENT_NOT_RENEWABLE.',
  },
  'RENEWAL_REQUEST.NOT_HOLDER': {
    vi: 'Chỉ người đang giữ quyền sử dụng mới được gửi yêu cầu gia hạn.',
    en: 'The renewal is refused: NOT_HOLDER.',
  },
  'RENEWAL_REQUEST.WINDOW_NOT_OPEN': {
    vi: 'Chưa đến cửa sổ thời gian cho phép gửi yêu cầu gia hạn.',
    en: 'The renewal can be sent only from the day its window opens.',
  },
  'RETURN_REQUEST.ALREADY_REQUESTED': {
    vi: 'Quyền sử dụng này đã có yêu cầu trả lại đang chờ xử lý.',
    en: 'The return of the seat is refused: ALREADY_REQUESTED.',
  },
  'RETURN_REQUEST.ASSIGNMENT_NOT_FOUND': {
    vi: 'Không tìm thấy quyền sử dụng cần trả.',
    en: 'The return of the seat is refused: ASSIGNMENT_NOT_FOUND.',
  },
  'RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE': {
    vi: 'Quyền sử dụng này hiện không đủ điều kiện trả lại.',
    en: 'The return of the seat is refused: ASSIGNMENT_NOT_RETURNABLE.',
  },
  'RETURN_REQUEST.NOT_FOUND': {
    vi: 'Không tìm thấy yêu cầu trả quyền phần mềm.',
    en: 'The return of the seat is refused: NOT_FOUND.',
  },
  'RETURN_REQUEST.NOT_HOLDER': {
    vi: 'Chỉ người đang giữ quyền sử dụng mới được yêu cầu trả lại.',
    en: 'The return of the seat is refused: NOT_HOLDER.',
  },
  'RETURN_REQUEST.NO_DEPARTMENT': {
    vi: 'Người gửi yêu cầu trả quyền hiện chưa thuộc phòng ban nào.',
    en: 'The return of the seat is refused: NO_DEPARTMENT.',
  },
  'RETURN_REQUEST.ORIGIN_MISMATCH': {
    vi: 'Không thể gửi yêu cầu trả quyền cho bản ghi thuộc nguồn không phù hợp.',
    en: 'The return of the seat is refused: ORIGIN_MISMATCH.',
  },
  'RETURN_REQUEST.OUTSIDE_DEPARTMENT': {
    vi: 'Phòng ban của quyền sử dụng không thuộc phạm vi xử lý của bạn.',
    en: 'The return of the seat is refused: OUTSIDE_DEPARTMENT.',
  },
  'RETURN_REQUEST.RENEWAL_PENDING': {
    vi: 'Không thể yêu cầu trả quyền khi đang có yêu cầu gia hạn chờ xử lý.',
    en: 'The return of the seat is refused: RENEWAL_PENDING.',
  },
  'SPEND.BATCH_NOT_FOUND': {
    vi: 'Không tìm thấy lô duyệt chi.',
    en: 'The batch does not exist.',
  },
  'SPEND.NOT_CHECKABLE': {
    vi: 'Bước duyệt chi không ở trạng thái cho phép kiểm tra ngân sách.',
    en: 'The spend step cannot be decided: NOT_CHECKABLE.',
  },
  'SPEND.NOT_HEAD': {
    vi: 'Chỉ trưởng phòng ban mới được chuyển yêu cầu của phòng sang duyệt chi.',
    en: 'Only the head of a department sends its requests on to be decided as spend.',
  },
  'SPEND.NOT_IN_QUEUE': {
    vi: 'Yêu cầu {requestId} không ở hàng chờ chuyển duyệt chi.',
    en: 'The request {requestId} is not waiting to be sent on.',
  },
  'SPEND.NOT_THE_ASSIGNEE': {
    vi: 'Chỉ người đang được giao bước duyệt chi mới được quyết định.',
    en: 'The spend step cannot be decided: NOT_THE_ASSIGNEE.',
  },
  'SPEND.NO_SPEND_STEP': {
    vi: 'Yêu cầu chưa có bước duyệt chi hợp lệ.',
    en: 'The spend step cannot be decided: NO_SPEND_STEP.',
  },
  'SPEND.OWN_REQUEST': {
    vi: 'Không thể tự duyệt chi cho yêu cầu do chính mình gửi.',
    en: 'The spend step cannot be decided: OWN_REQUEST.',
  },
  'SPEND.RECHECKED_RETURNED_TO_HEAD': {
    vi: 'Ngân sách hoặc quỹ dự phòng vừa kiểm tra lại không đáp ứng nên yêu cầu đã trả về trưởng phòng; chưa ghi nhận quyết định.',
    en: 'The request was checked again, is blocked or uses the reserve the head has not confirmed, and went back to its head. Nothing was decided.',
  },
  'SPEND.RECHECKED_RETURNED_TO_REQUESTER': {
    vi: 'Ngân sách vừa kiểm tra lại không đủ nên yêu cầu đã trả về người gửi để điều chỉnh; chưa ghi nhận quyết định.',
    en: 'The request was checked again and went back to its requester for revision. Nothing was decided.',
  },
  'SPEND.REPLY_NOTE_NOT_IN_BATCH': {
    vi: 'Ghi chú phản hồi chứa yêu cầu không nằm trong lô duyệt chi: {requestIds}.',
    en: 'The reply notes name requests that are not in the batch: {requestIds}.',
  },
  'SPEND.RESERVE_CONFIRMER_IS_BENEFICIARY': {
    vi: 'Người nhận quyền trong yêu cầu không được tự xác nhận dùng quỹ dự phòng.',
    en: 'The reserve cannot be confirmed: RESERVE_CONFIRMER_IS_BENEFICIARY.',
  },
  'SPEND.RESERVE_NOT_PENDING': {
    vi: 'Yêu cầu không ở trạng thái chờ xác nhận dùng quỹ dự phòng.',
    en: 'The reserve cannot be confirmed: RESERVE_NOT_PENDING.',
  },
  'SPEND.REVIEW_NOT_FOUND': {
    vi: 'Không tìm thấy kết quả kiểm tra ngân sách.',
    en: 'The check does not exist.',
  },
  'SPEND.STEP_NOT_PENDING': {
    vi: 'Bước duyệt chi không ở trạng thái chờ quyết định.',
    en: 'The spend step cannot be decided: STEP_NOT_PENDING.',
  },
  'SPEND.SUPPLEMENT_NOT_IN_QUEUE': {
    vi: 'Yêu cầu không ở trạng thái chờ lập hồ sơ bổ sung.',
    en: 'The supplementary file cannot be made: NOT_IN_QUEUE.',
  },
  'SPEND.SUPPLEMENT_NOT_PRICED': {
    vi: 'Yêu cầu chưa có đơn giá để lập hồ sơ bổ sung.',
    en: 'The supplementary file cannot be made: NOT_PRICED.',
  },
  'SPEND.SUPPLEMENT_NO_CHANGE': {
    vi: 'Hồ sơ bổ sung không có thay đổi nào so với đề xuất hiện tại.',
    en: 'The supplementary file cannot be made: NO_CHANGE.',
  },
  'SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE': {
    vi: 'Số tháng sử dụng trong hồ sơ bổ sung vượt ngoài phạm vi cho phép.',
    en: 'The supplementary file cannot be made: TERM_MONTHS_OUT_OF_RANGE.',
  },
  'SPEND.SUPPLEMENT_TERM_NOT_ASKED': {
    vi: 'Gói phần mềm này không nhận thay đổi số tháng trong hồ sơ bổ sung.',
    en: 'The supplementary file cannot be made: TERM_NOT_ASKED.',
  },
  'SPEND.SUPPLEMENT_TERM_NOT_REDUCED': {
    vi: 'Số tháng trong hồ sơ bổ sung phải nhỏ hơn thời hạn đã đề xuất trước đó.',
    en: 'The supplementary file cannot be made: TERM_NOT_REDUCED.',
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
    en: 'The people cannot be left out of the file: CANNOT_DROP_LAST_LINE.',
  },
  'SUPPLEMENT.DROP_NOT_FOR_GROUP': {
    vi: 'Chỉ yêu cầu nhóm mới hỗ trợ loại bớt nhân sự trong hồ sơ bổ sung.',
    en: 'The people cannot be left out of the file: DROP_NOT_FOR_GROUP.',
  },
  'SUPPLEMENT.LINE_NOT_DROPPABLE': {
    vi: 'Một hoặc nhiều nhân sự được chọn không thể loại khỏi hồ sơ bổ sung.',
    en: 'The people cannot be left out of the file: LINE_NOT_DROPPABLE.',
  },
};
