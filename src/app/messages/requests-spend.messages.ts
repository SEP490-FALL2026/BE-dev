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
    en: 'The invoice discrepancy case is already closed.',
    rawEnDefaults: ['The case of an invoice that differs was refused: ALREADY_CLOSED.'],
  },
  'INVOICE_DISCREPANCY.DIFFERENCE_INVALID': {
    vi: 'Giá trị xử lý chênh lệch hóa đơn không hợp lệ.',
    en: 'The invoice discrepancy resolution is invalid.',
    rawEnDefaults: ['The case of an invoice that differs was refused: DIFFERENCE_INVALID.'],
  },
  'INVOICE_DISCREPANCY.NOT_FOUND': {
    vi: 'Không tìm thấy hồ sơ chênh lệch hóa đơn.',
    en: 'The invoice discrepancy case was not found.',
    rawEnDefaults: ['The case of an invoice that differs was refused: NOT_FOUND.'],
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
    rawEnDefaults: ['The purchase invoice was refused: ALREADY_RESUBMITTED.'],
  },
  'PURCHASE_INVOICE.DOCUMENT_INVALID': {
    vi: 'Chứng từ đính kèm hóa đơn mua sắm không hợp lệ hoặc không tồn tại.',
    en: 'The purchase invoice document is invalid.',
    rawEnDefaults: [/^The purchase invoice was refused: DOCUMENT_INVALID \([A-Z0-9_]+\)\.$/],
  },
  'PURCHASE_INVOICE.INVALID_LINE_SELECTION': {
    vi: 'Danh sách dòng kỳ mua hoặc gói được chọn trên hóa đơn không hợp lệ.',
    en: 'The selected purchase lines on the invoice are invalid.',
    rawEnDefaults: ['The purchase invoice was refused: INVALID_LINE_SELECTION.'],
  },
  'PURCHASE_INVOICE.ISSUED_IN_FUTURE': {
    vi: 'Ngày phát hành hóa đơn ({issuedOn}) không được sau ngày hiện tại ({today}).',
    en: 'The invoice issue date ({issuedOn}) cannot be after today ({today}).',
    rawEnDefaults: ['The purchase invoice was refused: ISSUED_IN_FUTURE.'],
  },
  'PURCHASE_INVOICE.LINE_ALREADY_INVOICED': {
    vi: 'Một hoặc nhiều dòng chi phí đã được lập hóa đơn trước đó.',
    en: 'One or more selected lines have already been invoiced.',
    rawEnDefaults: ['The purchase invoice was refused: LINE_ALREADY_INVOICED.'],
  },
  'PURCHASE_INVOICE.LINK_NOT_FOUND': {
    vi: 'Không tìm thấy liên kết hóa đơn với yêu cầu hoặc lô mua tương ứng.',
    en: 'The purchase invoice link was not found.',
    rawEnDefaults: ['The purchase invoice was refused: LINK_NOT_FOUND.'],
  },
  'PURCHASE_INVOICE.LOT_ALREADY_INVOICED': {
    vi: 'Lô license này đã có hóa đơn mua sắm trước đó.',
    en: 'This license lot has already been invoiced.',
    rawEnDefaults: ['The purchase invoice was refused: LOT_ALREADY_INVOICED.'],
  },
  'PURCHASE_INVOICE.NOT_FOUND': {
    vi: 'Không tìm thấy hóa đơn mua sắm.',
    en: 'The purchase invoice was not found.',
    rawEnDefaults: ['The purchase invoice was refused: NOT_FOUND.'],
  },
  'PURCHASE_INVOICE.NOT_RESPONSIBLE': {
    vi: 'Bạn không phải người phụ trách thực hiện thao tác này trên hóa đơn mua sắm.',
    en: 'You are not responsible for this purchase invoice action.',
    rawEnDefaults: ['The purchase invoice was refused: NOT_RESPONSIBLE.'],
  },
  'PURCHASE_INVOICE.NOT_RETURNED': {
    vi: 'Chỉ hóa đơn bị trả lại mới có thể gửi lại.',
    en: 'Only a returned purchase invoice can be resubmitted.',
    rawEnDefaults: ['The purchase invoice was refused: NOT_RETURNED.'],
  },
  'PURCHASE_INVOICE.NOT_SUBMITTED': {
    vi: 'Hóa đơn không ở trạng thái đã gửi để thực hiện thao tác này.',
    en: 'The purchase invoice is not in the submitted state.',
    rawEnDefaults: ['The purchase invoice was refused: NOT_SUBMITTED.'],
  },
  'PURCHASE_INVOICE.UNIT_PRICE_REQUIRED': {
    vi: 'Hóa đơn này bắt buộc nhập đơn giá.',
    en: 'This purchase invoice requires a unit price.',
    rawEnDefaults: ['The purchase invoice was refused: UNIT_PRICE_REQUIRED.'],
  },
  'PURCHASE_INVOICE.NO_PLACE': {
    vi: 'Không xác định được phòng ban hoặc nơi hạch toán cho hóa đơn.',
    en: 'The purchase invoice has no cost attribution place.',
    rawEnDefaults: ['The purchase invoice was refused: NO_PLACE.'],
  },
  'PURCHASE_INVOICE.NO_VENDOR': {
    vi: 'Không xác định được nhà cung cấp cho hóa đơn mua sắm.',
    en: 'The purchase invoice has no vendor.',
    rawEnDefaults: ['The purchase invoice was refused: NO_VENDOR.'],
  },
  'PURCHASE_INVOICE.NUMBER_TAKEN': {
    vi: 'Số hóa đơn mua sắm này đã tồn tại trong hệ thống.',
    en: 'This purchase invoice number has already been used.',
    rawEnDefaults: ['The purchase invoice was refused: NUMBER_TAKEN.'],
  },
  'PURCHASE_INVOICE.REQUEST_NOT_PURCHASABLE': {
    vi: 'Yêu cầu hiện không ở trạng thái cho phép lập hóa đơn mua sắm.',
    en: 'The request cannot be invoiced in its current state.',
    rawEnDefaults: [/^The purchase invoice was refused: REQUEST_NOT_PURCHASABLE \([A-Z0-9_]+\)\.$/],
  },
  'PURCHASE_INVOICE.SAME_PERSON': {
    vi: 'Người xác nhận hóa đơn không được trùng với người gửi hóa đơn.',
    en: 'The person confirming the invoice cannot be the submitter.',
    rawEnDefaults: ['The purchase invoice was refused: SAME_PERSON.'],
  },
  'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED': {
    vi: 'Đợt mua seat này đã được gắn hóa đơn trước đó.',
    en: 'This seat purchase has already been invoiced.',
    rawEnDefaults: ['The purchase invoice was refused: SEAT_PURCHASE_INVOICED.'],
  },
  'PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED': {
    vi: 'Cần chọn đúng đợt mua seat tương ứng với hóa đơn.',
    en: 'A matching seat purchase must be selected for the invoice.',
    rawEnDefaults: ['The purchase invoice was refused: SEAT_PURCHASE_REQUIRED.'],
  },
  'PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE': {
    vi: 'Tháng kỳ dịch vụ ({servicePeriodMonth}) phải nằm trong khoảng từ {earliest} đến {latest}.',
    en: 'The service period month ({servicePeriodMonth}) must be between {earliest} and {latest}.',
    rawEnDefaults: ['The purchase invoice was refused: SERVICE_MONTH_OUT_OF_RANGE.'],
  },
  'PURCHASE_INVOICE.EXCHANGE_CURRENCY_MISMATCH': {
    vi: 'Loại tiền tệ tỷ giá không khớp với loại tiền tệ gốc của hóa đơn hoặc là VND.',
    en: 'Exchange currency must match the invoice original currency and cannot be VND.',
    rawEnDefaults: ['The purchase invoice was refused: EXCHANGE_CURRENCY_MISMATCH.'],
  },
  'PURCHASE_INVOICE.EXCHANGE_RATE_AFTER_ISSUE': {
    vi: 'Ngày tỷ giá không được sau ngày phát hành hóa đơn.',
    en: 'Exchange rate date cannot be after the invoice issue date.',
    rawEnDefaults: ['The purchase invoice was refused: EXCHANGE_RATE_AFTER_ISSUE.'],
  },
  'PURCHASE_INVOICE.EXCHANGE_RATE_NOT_IN_TABLE': {
    vi: 'Tỷ giá và ngày tỷ giá không khớp với bảng tỷ giá đã ghi nhận.',
    en: 'Exchange rate and rate date do not match the recorded rate table.',
    rawEnDefaults: ['The purchase invoice was refused: EXCHANGE_RATE_NOT_IN_TABLE.'],
  },
  'PURCHASE_INVOICE.STATEMENT_NOT_ACCEPTED': {
    vi: 'Cần xác nhận đồng ý câu cam kết trước khi ký hóa đơn.',
    en: 'The signing commitment statement must be accepted before confirming.',
    rawEnDefaults: ['The purchase invoice was refused: STATEMENT_NOT_ACCEPTED.'],
  },
  'PURCHASE_INVOICE.TAX_TOTAL_CHANGED': {
    vi: 'Tổng thuế khấu trừ và thuế không khấu trừ phải bằng tổng thuế ban đầu trên hóa đơn.',
    en: 'The sum of deductible and non-deductible tax must equal the original tax total on the invoice.',
    rawEnDefaults: ['The purchase invoice was refused: TAX_TOTAL_CHANGED.'],
  },
  'PURCHASE_INVOICE.STATEMENT_OUTDATED': {
    vi: 'Phiên bản câu cam kết đã thay đổi; vui lòng tải lại và gửi mã xác thực mới.',
    en: 'The signing commitment statement version is outdated; please request a new code.',
    rawEnDefaults: ['The purchase invoice was refused: STATEMENT_OUTDATED.'],
  },
  'PURCHASE_INVOICE.SIGNING_CODE_REQUIRED': {
    vi: 'Cần nhập mã xác thực 6 chữ số đã gửi qua email để ký hóa đơn.',
    en: 'A 6-digit email verification code is required to sign the invoice.',
    rawEnDefaults: ['The purchase invoice was refused: SIGNING_CODE_REQUIRED.'],
  },
  'PURCHASE_INVOICE.SIGNING_CODE_INVALID': {
    vi: 'Mã xác thực ký hóa đơn không đúng.',
    en: 'The invoice signing verification code is invalid.',
    rawEnDefaults: ['The purchase invoice was refused: SIGNING_CODE_INVALID.'],
  },
  'PURCHASE_INVOICE.SIGNING_CODE_EXPIRED': {
    vi: 'Mã xác thực ký hóa đơn đã hết hạn hoặc đã được thay thế; vui lòng gửi mã mới.',
    en: 'The invoice signing verification code has expired or been superseded.',
    rawEnDefaults: ['The purchase invoice was refused: SIGNING_CODE_EXPIRED.'],
  },
  'PURCHASE_INVOICE.SIGNING_CODE_LOCKED': {
    vi: 'Mã xác thực đã bị khóa do nhập sai quá số lần cho phép; vui lòng gửi mã mới.',
    en: 'The invoice signing verification code is locked after too many failed attempts.',
    rawEnDefaults: ['The purchase invoice was refused: SIGNING_CODE_LOCKED.'],
  },
  'PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS': {
    vi: 'Mã xác thực ký hóa đơn đang được xử lý. Vui lòng đợi trong giây lát rồi thử lại.',
    en: 'This invoice signing verification code is already being processed. Wait a moment and retry.',
    rawEnDefaults: ['The purchase invoice was refused: SIGNING_CODE_IN_PROGRESS.'],
  },
  'PURCHASE_INVOICE.SIGNING_CODE_RATE_LIMITED': {
    vi: 'Bạn đã yêu cầu gửi mã xác thực quá nhanh hoặc vượt giới hạn; vui lòng thử lại sau.',
    en: 'Too many signing verification code requests; please wait before trying again.',
    rawEnDefaults: ['The purchase invoice was refused: SIGNING_CODE_RATE_LIMITED.'],
  },
  'RENEWAL_REQUEST.ALREADY_REQUESTED': {
    vi: 'Quyền sử dụng này đã có yêu cầu gia hạn đang mở.',
    en: 'A renewal request is already open for this assignment.',
    rawEnDefaults: ['The renewal is refused: ALREADY_REQUESTED.'],
  },
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_FOUND': {
    vi: 'Không tìm thấy quyền sử dụng cần gia hạn.',
    en: 'The seat assignment to renew was not found.',
    rawEnDefaults: ['The renewal is refused: ASSIGNMENT_NOT_FOUND.'],
  },
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE': {
    vi: 'Quyền sử dụng này hiện không đủ điều kiện gia hạn.',
    en: 'The seat assignment cannot be renewed.',
    rawEnDefaults: ['The renewal is refused: ASSIGNMENT_NOT_RENEWABLE.'],
  },
  'RENEWAL_REQUEST.NOT_HOLDER': {
    vi: 'Chỉ người đang giữ quyền sử dụng mới được gửi yêu cầu gia hạn.',
    en: 'Only the holder of the assignment may request renewal.',
    rawEnDefaults: ['The renewal is refused: NOT_HOLDER.'],
  },
  'RENEWAL_REQUEST.SWITCH_PENDING': {
    vi: 'Quyền sử dụng này đang có yêu cầu đổi gói đang mở nên không thể gửi yêu cầu gia hạn.',
    en: 'This seat already has an open plan-switch request and cannot be renewed.',
    rawEnDefaults: ['The renewal is refused: SWITCH_PENDING.'],
  },
  'PROVISIONING.COMPLETION_ROUTE_MISMATCH': {
    vi: 'Chọn thao tác hoàn tất phù hợp với loại tác vụ cấp hoặc thu hồi quyền.',
    en: 'This route does not complete this type of provisioning task.',
  },
  'PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE': {
    vi: 'Email công ty {email} thuộc về một nhân viên khác nên không thể dùng để cấp quyền này.',
    en: 'The company email {email} belongs to another employee and cannot be used for this grant.',
  },
  'PROVISIONING.WORKSPACE_CHOICE_REQUIRED': {
    vi: 'Gói này có ở nhiều workspace. Hãy chọn thuê bao của workspace cần cấp.',
    en: 'This plan serves multiple workspaces. Choose a subscription for the workspace to grant in.',
  },
  'PROVISIONING.SWITCH_SAME_SUBSCRIPTION': {
    vi: 'Chưa đổi gói tại chỗ được trong cùng thuê bao cho trường hợp này; xem lý do trong chi tiết lỗi.',
    en: 'An in-place plan switch within the same subscription is unavailable for this case. See the reason in the error details.',
  },
  'PROVISIONING.SWITCH_SOURCE_BUSY': {
    vi: 'Quyền sử dụng cũ đang có tác vụ thu hồi hoặc một lần đổi gói khác đang chờ; xem lý do trong chi tiết lỗi.',
    en: 'The old seat has an open revocation or another pending plan switch. See the reason in the error details.',
  },
  'PROVISIONING.SWITCH_SOURCE_CHANGED': {
    vi: 'Quyền sử dụng cũ hoặc gói mới đã thay đổi sau khi mở tác vụ nên không đổi gói tại chỗ được; hãy đóng tác vụ này. Xem lý do trong chi tiết lỗi.',
    en: 'The old seat or the new plan changed after the task was opened, so the in-place switch cannot be completed; close this task. See the reason in the error details.',
  },
  'RENEWAL_REQUEST.WINDOW_NOT_OPEN': {
    vi: 'Chưa đến thời gian được gửi yêu cầu gia hạn.',
    en: 'The renewal can only be sent once its renewal window opens.',
    rawEnDefaults: ['The renewal can be sent only from the day its window opens.'],
  },
  'RETURN_REQUEST.ALREADY_REQUESTED': {
    vi: 'Quyền sử dụng này đã có yêu cầu trả lại đang chờ xử lý.',
    en: 'A seat return request is already open for this assignment.',
    rawEnDefaults: ['The return of the seat is refused: ALREADY_REQUESTED.'],
  },
  'RETURN_REQUEST.ASSIGNMENT_NOT_FOUND': {
    vi: 'Không tìm thấy quyền sử dụng cần trả.',
    en: 'The seat assignment to return was not found.',
    rawEnDefaults: ['The return of the seat is refused: ASSIGNMENT_NOT_FOUND.'],
  },
  'RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE': {
    vi: 'Quyền sử dụng này hiện không đủ điều kiện trả lại.',
    en: 'The seat assignment is not eligible for return.',
    rawEnDefaults: ['The return of the seat is refused: ASSIGNMENT_NOT_RETURNABLE.'],
  },
  'RETURN_REQUEST.NOT_FOUND': {
    vi: 'Không tìm thấy yêu cầu trả quyền phần mềm.',
    en: 'The seat return request was not found.',
    rawEnDefaults: ['The return of the seat is refused: NOT_FOUND.'],
  },
  'RETURN_REQUEST.NOT_HOLDER': {
    vi: 'Chỉ người đang giữ quyền sử dụng mới được yêu cầu trả lại.',
    en: 'Only the seat holder may submit a return request.',
    rawEnDefaults: ['The return of the seat is refused: NOT_HOLDER.'],
  },
  'RETURN_REQUEST.NO_DEPARTMENT': {
    vi: 'Người gửi yêu cầu trả quyền hiện chưa thuộc phòng ban nào.',
    en: 'The requester belongs to no department.',
    rawEnDefaults: ['The return of the seat is refused: NO_DEPARTMENT.'],
  },
  'RETURN_REQUEST.ORIGIN_MISMATCH': {
    vi: 'Không thể gửi yêu cầu trả quyền cho bản ghi thuộc nguồn không phù hợp.',
    en: 'The seat origin does not allow this return request.',
    rawEnDefaults: ['The return of the seat is refused: ORIGIN_MISMATCH.'],
  },
  'RETURN_REQUEST.OUTSIDE_DEPARTMENT': {
    vi: 'Phòng ban của quyền sử dụng không thuộc phạm vi xử lý của bạn.',
    en: 'The seat assignment belongs to another department.',
    rawEnDefaults: ['The return of the seat is refused: OUTSIDE_DEPARTMENT.'],
  },
  'RETURN_REQUEST.RENEWAL_PENDING': {
    vi: 'Không thể yêu cầu trả quyền khi đang có yêu cầu gia hạn chờ xử lý.',
    en: 'Cannot request return while a renewal request is pending.',
    rawEnDefaults: ['The return of the seat is refused: RENEWAL_PENDING.'],
  },
  'SPEND.BATCH_NOT_FOUND': {
    vi: 'Không tìm thấy lô duyệt chi.',
    en: 'The batch does not exist.',
  },
  'SPEND.NOT_CHECKABLE': {
    vi: 'Bước duyệt chi không ở trạng thái cho phép kiểm tra ngân sách.',
    en: 'The spend step cannot be checked in its current state.',
    rawEnDefaults: ['The spend step cannot be decided: NOT_CHECKABLE.'],
  },
  'SPEND.NOT_HEAD': {
    vi: 'Chỉ trưởng phòng ban mới được chuyển yêu cầu của phòng sang duyệt chi.',
    en: 'Only the head of a department sends its requests on to spend approval.',
    rawEnDefaults: ['Only the head of a department sends its requests on to be decided as spend.'],
  },
  'SPEND.NOT_IN_QUEUE': {
    vi: 'Yêu cầu {requestId} không ở hàng chờ chuyển duyệt chi.',
    en: 'The request {requestId} is not waiting to be sent on.',
  },
  'SPEND.NOT_THE_ASSIGNEE': {
    vi: 'Chỉ người đang được giao bước duyệt chi mới được quyết định.',
    en: 'Only the assignee of the spend step may decide it.',
    rawEnDefaults: ['The spend step cannot be decided: NOT_THE_ASSIGNEE.'],
  },
  'SPEND.NO_SPEND_STEP': {
    vi: 'Yêu cầu chưa có bước duyệt chi hợp lệ.',
    en: 'The request has no spend approval step.',
    rawEnDefaults: ['The spend step cannot be decided: NO_SPEND_STEP.'],
  },
  'SPEND.OWN_REQUEST': {
    vi: 'Không thể tự duyệt chi cho yêu cầu do chính mình gửi.',
    en: 'You cannot approve spend on your own request.',
    rawEnDefaults: ['The spend step cannot be decided: OWN_REQUEST.'],
  },
  'SPEND.RECHECKED_RETURNED_TO_HEAD': {
    vi: 'Ngân sách hoặc quỹ dự phòng vừa kiểm tra lại không đáp ứng nên yêu cầu đã trả về trưởng phòng; chưa ghi nhận quyết định.',
    en: 'The request was checked again, could not pass with unconfirmed reserve, and returned to the department head. Nothing was decided.',
    rawEnDefaults: [
      'The request was checked again, is blocked or uses the reserve the head has not confirmed, and went back to its head. Nothing was decided.',
    ],
  },
  'SPEND.RECHECKED_RETURNED_TO_REQUESTER': {
    vi: 'Ngân sách vừa kiểm tra lại không đủ nên yêu cầu đã trả về người gửi để điều chỉnh; chưa ghi nhận quyết định.',
    en: 'The request was checked again, exceeded budget, and returned to its requester for revision. Nothing was decided.',
    rawEnDefaults: ['The request was checked again and went back to its requester for revision. Nothing was decided.'],
  },
  'SPEND.REPLY_NOTE_NOT_IN_BATCH': {
    vi: 'Ghi chú phản hồi chứa yêu cầu không nằm trong lô duyệt chi: {requestIds}.',
    en: 'The reply notes name requests that are not in the batch: {requestIds}.',
  },
  'SPEND.RESERVE_CONFIRMER_IS_BENEFICIARY': {
    vi: 'Người nhận quyền trong yêu cầu không được tự xác nhận dùng quỹ dự phòng.',
    en: 'A beneficiary of the request cannot confirm reserve usage.',
    rawEnDefaults: ['The reserve cannot be confirmed: RESERVE_CONFIRMER_IS_BENEFICIARY.'],
  },
  'SPEND.RESERVE_NOT_PENDING': {
    vi: 'Yêu cầu không ở trạng thái chờ xác nhận dùng quỹ dự phòng.',
    en: 'Reserve confirmation is not pending for this request.',
    rawEnDefaults: ['The reserve cannot be confirmed: RESERVE_NOT_PENDING.'],
  },
  'SPEND.REVIEW_NOT_FOUND': {
    vi: 'Không tìm thấy kết quả kiểm tra ngân sách.',
    en: 'The budget check does not exist.',
    rawEnDefaults: ['The check does not exist.'],
  },
  'SPEND.STEP_NOT_PENDING': {
    vi: 'Bước duyệt chi không ở trạng thái chờ quyết định.',
    en: 'The spend step is not pending decision.',
    rawEnDefaults: ['The spend step cannot be decided: STEP_NOT_PENDING.'],
  },
  'SPEND.SUPPLEMENT_NOT_IN_QUEUE': {
    vi: 'Yêu cầu không ở trạng thái chờ lập hồ sơ bổ sung.',
    en: 'The request is not waiting in the supplement queue.',
    rawEnDefaults: ['The supplementary file cannot be made: NOT_IN_QUEUE.'],
  },
  'SPEND.SUPPLEMENT_NOT_PRICED': {
    vi: 'Yêu cầu chưa có đơn giá để lập hồ sơ bổ sung.',
    en: 'The request has no price for creating a supplement.',
    rawEnDefaults: ['The supplementary file cannot be made: NOT_PRICED.'],
  },
  'SPEND.SUPPLEMENT_NO_CHANGE': {
    vi: 'Hồ sơ bổ sung không có thay đổi nào so với đề xuất hiện tại.',
    en: 'The supplementary file introduces no change.',
    rawEnDefaults: ['The supplementary file cannot be made: NO_CHANGE.'],
  },
  'SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE': {
    vi: 'Số tháng sử dụng trong hồ sơ bổ sung vượt ngoài phạm vi cho phép.',
    en: 'The term months in the supplement are out of range.',
    rawEnDefaults: ['The supplementary file cannot be made: TERM_MONTHS_OUT_OF_RANGE.'],
  },
  'SPEND.SUPPLEMENT_TERM_NOT_ASKED': {
    vi: 'Gói phần mềm này không nhận thay đổi số tháng trong hồ sơ bổ sung.',
    en: 'This plan takes no term length change in the supplement.',
    rawEnDefaults: ['The supplementary file cannot be made: TERM_NOT_ASKED.'],
  },
  'SPEND.SUPPLEMENT_TERM_NOT_REDUCED': {
    vi: 'Số tháng trong hồ sơ bổ sung phải nhỏ hơn thời hạn đã đề xuất trước đó.',
    en: 'The supplementary term must be shorter than before.',
    rawEnDefaults: ['The supplementary file cannot be made: TERM_NOT_REDUCED.'],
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
    rawEnDefaults: ['The people cannot be left out of the file: CANNOT_DROP_LAST_LINE.'],
  },
  'SUPPLEMENT.DROP_NOT_FOR_GROUP': {
    vi: 'Chỉ yêu cầu nhóm mới hỗ trợ loại bớt nhân sự trong hồ sơ bổ sung.',
    en: 'Dropping lines applies only to group requests.',
    rawEnDefaults: ['The people cannot be left out of the file: DROP_NOT_FOR_GROUP.'],
  },
  'SUPPLEMENT.LINE_NOT_DROPPABLE': {
    vi: 'Một hoặc nhiều nhân sự được chọn không thể loại khỏi hồ sơ bổ sung.',
    en: 'One or more selected lines cannot be dropped from the supplement.',
    rawEnDefaults: ['The people cannot be left out of the file: LINE_NOT_DROPPABLE.'],
  },
};
