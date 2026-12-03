import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

/** Localized error messages for access requests, group requests, drafts, assessments, and tickets. */
export const REQUESTS_NEED_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'ACCESS_REQUEST.ALREADY_ENDED': {
    vi: 'Yêu cầu đã kết thúc nên không thể tiếp tục thao tác.',
    en: 'The request has already ended and cannot be changed.',
    rawEnDefaults: [
      'The request cannot be withdrawn: ALREADY_ENDED.',
      'The request cannot be closed because its beneficiary left: ALREADY_ENDED.',
    ],
  },
  'ACCESS_REQUEST.ALREADY_HOLDS_ACCESS': {
    vi: 'Nhân sự này hiện đã có quyền sử dụng gói phần mềm được chọn.',
    en: 'The person already holds access to the plan.',
  },
  'ACCESS_REQUEST.HOLDS_OTHER_PLAN': {
    vi: 'Nhân sự này đang giữ một gói trả phí khác của cùng ứng dụng. Vui lòng chọn quyền cũ cần thay thế khi gửi yêu cầu.',
    en: 'The person already holds another paid plan of this application. Specify the seat to switch from.',
  },
  'ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN': {
    vi: 'Nhân sự này đã có một yêu cầu đang mở cho gói trả phí khác của cùng ứng dụng.',
    en: 'The person already has an open request for another paid plan of this application.',
  },
  'ACCESS_REQUEST.SWITCH_SOURCE_BUSY': {
    vi: 'Quyền gói cũ đang có yêu cầu gia hạn hoặc yêu cầu đổi gói khác đang mở.',
    en: 'The switch source seat already has an open renewal or plan-switch request.',
  },
  'ACCESS_REQUEST.SWITCH_SOURCE_INVALID': {
    vi: 'Quyền gói cũ được chọn để thay thế không hợp lệ.',
    en: 'The selected switch source assignment is not valid.',
  },
  'ACCESS_REQUEST.APPLICATION_RETIRED': {
    vi: 'Ứng dụng của gói này đã ngừng sử dụng nên không thể gửi yêu cầu cấp quyền.',
    en: 'The application of the plan is retired: no access is asked for it.',
  },
  'ACCESS_REQUEST.ASSESSMENT_NOT_IN_CHARGE': {
    vi: 'Chỉ IT Admin phụ trách hoặc người thay thế hợp lệ của phòng ban người gửi mới được đánh giá.',
    en: 'Only the acting IT Admin of the requester’s department may assess this request.',
  },
  'ACCESS_REQUEST.BENEFICIARY_NOT_LEFT': {
    vi: 'Không thể đóng yêu cầu vì người nhận quyền chưa nghỉ việc.',
    en: 'The request cannot be closed because its beneficiary has not left.',
    rawEnDefaults: ['The request cannot be closed because its beneficiary left: BENEFICIARY_NOT_LEFT.'],
  },
  'ACCESS_REQUEST.BENEFICIARY_NOT_TRANSFERRED': {
    vi: 'Không thể đóng yêu cầu vì người nhận quyền chưa điều chuyển phòng ban.',
    en: 'The request cannot be closed because its beneficiary has not transferred.',
    rawEnDefaults: ['The request cannot be closed because its beneficiary left: BENEFICIARY_NOT_TRANSFERRED.'],
  },
  'ACCESS_REQUEST.CATALOG_LINK_APPLICATION_MISMATCH': {
    vi: 'Đề xuất đang trỏ tới ứng dụng khác với ứng dụng của gói đã chọn.',
    en: 'The proposal names another application than the one the plan belongs to.',
  },
  'ACCESS_REQUEST.CATALOG_LINK_NOT_ALLOWED': {
    vi: 'Yêu cầu hiện không ở trạng thái cho phép liên kết với gói danh mục.',
    en: 'The request cannot be linked to a catalog plan in its current state.',
    rawEnDefaults: ['The request cannot be linked to the plan: NOT_LINKABLE.'],
  },
  'ACCESS_REQUEST.EMPLOYEE_REQUIRED': {
    vi: 'Yêu cầu nhóm chỉ xem kiểm tra ngân sách cho từng nhân sự: cần chỉ định mã nhân viên.',
    en: 'A request for a group is checked for one person at a time: name the employee.',
    rawEnDefaults: ['A request for a group is read for one person at a time: name the person.'],
  },
  'ACCESS_REQUEST.EVIDENCE_REQUIRED': {
    vi: 'Cần đính kèm bằng chứng xác nhận trước khi đóng yêu cầu.',
    en: 'Confirmation evidence is required before closing the request.',
    rawEnDefaults: ['The request cannot be closed because its beneficiary left: EVIDENCE_REQUIRED.'],
  },
  'ACCESS_REQUEST.GRANT_COMPLETED': {
    vi: 'Không thể rút yêu cầu vì quyền phần mềm đã được cấp xong.',
    en: 'The request cannot be withdrawn because provisioning has already completed.',
    rawEnDefaults: ['The request cannot be withdrawn: GRANT_COMPLETED.'],
  },
  'ACCESS_REQUEST.GRANT_RUNNING': {
    vi: 'Không thể rút yêu cầu vì tác vụ cấp quyền đang được thực hiện.',
    en: 'The request cannot be withdrawn while a provisioning task is running.',
    rawEnDefaults: ['The request cannot be withdrawn: GRANT_RUNNING.'],
  },
  'ACCESS_REQUEST.GROUP_REQUEST_UNSUPPORTED': {
    vi: 'Không thể đóng toàn bộ yêu cầu nhóm bằng thao tác này: hãy xử lý theo từng dòng nhân sự.',
    en: 'Group requests cannot be closed wholesale: act on individual lines instead.',
    rawEnDefaults: ['The request cannot be closed because its beneficiary left: GROUP_REQUEST_UNSUPPORTED.'],
  },
  'ACCESS_REQUEST.GROUP_USES_LINES': {
    vi: 'Yêu cầu nhóm cần duyệt hoặc rút theo từng dòng nhân sự.',
    en: 'A request for a group is decided and withdrawn for each person using its line routes.',
    rawEnDefaults: ['A request for a group is decided and withdrawn for each person: use the routes of its lines.'],
  },
  'ACCESS_REQUEST.K1_ANNUAL_CONTRACT_TOO_SHORT': {
    vi: 'Hợp đồng của nhân sự kết thúc trước khi hoàn tất thời hạn 12 tháng của gói cam kết năm.',
    en: 'The person’s contract ends before the 12-month K1 annual commitment completes.',
  },
  'ACCESS_REQUEST.K1_ANNUAL_TERM_FIXED': {
    vi: 'Gói cam kết năm bắt buộc thời hạn sử dụng cố định 12 tháng.',
    en: 'This K1 annual-commitment plan requires a fixed term of 12 months.',
  },
  'ACCESS_REQUEST.NOT_AWAITING_ASSESSMENT': {
    vi: 'Yêu cầu không ở trạng thái chờ đánh giá kỹ thuật.',
    en: 'The request is not awaiting assessment.',
    rawEnDefaults: ['The assessment cannot be changed: NOT_AWAITING_ASSESSMENT.'],
  },
  'ACCESS_REQUEST.NOT_AWAITING_REVISION': {
    vi: 'Yêu cầu không ở trạng thái chờ người gửi chỉnh sửa và gửi lại.',
    en: 'The request is not waiting for its requester to revise and send it again.',
  },
  'ACCESS_REQUEST.NOT_DRAFT': {
    vi: 'Yêu cầu không còn ở trạng thái bản nháp.',
    en: 'The request is not a draft any more.',
  },
  'ACCESS_REQUEST.NOT_FOUND': {
    vi: 'Không tìm thấy yêu cầu cấp quyền.',
    en: 'The request does not exist.',
  },
  'ACCESS_REQUEST.NOT_PRICEABLE': {
    vi: 'Không thể tính giá cho yêu cầu tại thời điểm này.',
    en: 'The request cannot be priced for that day.',
  },
  'ACCESS_REQUEST.NOT_REQUESTER': {
    vi: 'Chỉ người gửi yêu cầu mới được thực hiện thao tác này.',
    en: 'Only the requester may perform this action on the request.',
    rawEnDefaults: [
      'The request cannot be withdrawn: NOT_REQUESTER.',
      'Only the requester may send this request again.',
    ],
  },
  'ACCESS_REQUEST.NOT_THE_ASSIGNEE': {
    vi: 'Chỉ người đang được giao xử lý bước nhu cầu mới được thực hiện.',
    en: 'Only the person assigned to the need step may act on it.',
    rawEnDefaults: [
      'The need step cannot be decided: NOT_THE_ASSIGNEE.',
      'Only the person who holds the need step of the request may do this.',
    ],
  },
  'ACCESS_REQUEST.NO_DEPARTMENT': {
    vi: 'Người gửi yêu cầu hiện chưa thuộc phòng ban nào.',
    en: 'The person sending the request belongs to no department.',
  },
  'ACCESS_REQUEST.OPEN_LIMIT_REACHED': {
    vi: 'Nhân sự đã đạt giới hạn số yêu cầu cấp quyền mới được phép mở trong tuần này.',
    en: 'The person was already named in as many requests for new access this week as allowed.',
    rawEnDefaults: ['The person was already named in as many requests for new access this week as they may.'],
  },
  'ACCESS_REQUEST.OPEN_REQUEST_EXISTS': {
    vi: 'Nhân sự hiện đã có một yêu cầu đang mở cho gói phần mềm này.',
    en: 'The person already has an open request for this plan.',
    rawEnDefaults: ['The person already has a request for this plan open.'],
  },
  'ACCESS_REQUEST.OWN_REQUEST': {
    vi: 'Không thể tự đánh giá hoặc tự duyệt yêu cầu do chính mình tạo.',
    en: 'You cannot assess or approve your own request.',
    rawEnDefaults: ['The need step cannot be decided: OWN_REQUEST.', 'The assessment cannot be changed: OWN_REQUEST.'],
  },
  'ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE': {
    vi: 'Gói gắn theo thiết bị không gửi qua yêu cầu cấp quyền; hãy ghi nhận kích hoạt trên thiết bị.',
    en: 'A device-bound plan cannot be requested through an access request; record its activation on a device instead.',
  },
  'ACCESS_REQUEST.PLAN_NOT_FOUND': {
    vi: 'Không tìm thấy gói phần mềm.',
    en: 'The plan does not exist.',
  },
  'ACCESS_REQUEST.REASON_REQUIRED': {
    vi: 'Cần nhập lý do khi thực hiện thao tác này.',
    en: 'A reason is required for this request action.',
    rawEnDefaults: ['The request cannot be withdrawn: REASON_REQUIRED.'],
  },
  'ACCESS_REQUEST.REPLY_NOTE_REQUIRED': {
    vi: 'Cần ghi chú phản hồi khi gửi lại yêu cầu sau khi bị trả về.',
    en: 'A reply note is required when resubmitting after a human return.',
  },
  'ACCESS_REQUEST.SOFTWARE_IN_CATALOG': {
    vi: 'Phần mềm đã có sẵn trong danh mục: vui lòng gửi yêu cầu từ danh mục.',
    en: 'The catalog already has this software: ask for it from the catalog.',
  },
  'ACCESS_REQUEST.STEP_NOT_PENDING': {
    vi: 'Bước duyệt nhu cầu không ở trạng thái chờ xử lý.',
    en: 'The need step is not pending decision.',
    rawEnDefaults: ['The need step cannot be decided: STEP_NOT_PENDING.'],
  },
  'ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST': {
    vi: 'Super Admin không gửi yêu cầu cấp quyền cho người dùng.',
    en: 'The Super Admin does not send requests for access.',
  },
  'ACCESS_REQUEST.TERM_CONTRACT_ENDED': {
    vi: 'Hợp đồng của nhân sự đã kết thúc trước ngày bắt đầu sử dụng: không thể cấp quyền vượt quá thời hạn hợp đồng.',
    en: 'The person’s contract ended before the period of use begins: no access is given beyond it.',
    rawEnDefaults: ['The contract of the person ended before the time of use begins: no access is given beyond it.'],
  },
  'ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED': {
    vi: 'Nhân sự hợp đồng, cộng tác viên hoặc thực tập sinh phải nhập số tháng sử dụng cụ thể.',
    en: 'A contractor, freelancer, or intern gets access for a fixed term: provide months.',
    rawEnDefaults: [
      'A contractor, a freelancer or an intern gets access for a term: give the months, not a right with no end.',
    ],
  },
  'ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE': {
    vi: 'Số tháng sử dụng phải là số nguyên từ 1 đến 9 với gói mua theo tháng, hoặc từ 1 đến 12 với các gói khác.',
    en: 'The time of use is a whole number of months: 1 to 9 for a monthly plan, or 1 to 12 for others.',
    rawEnDefaults: [
      'The time of use is a whole number of months: from 1 to 9 for a plan bought by the month, from 1 to 12 for the others.',
    ],
  },
  'ACCESS_REQUEST.TERM_NOT_ASKED': {
    vi: 'Gói mua một lần không nhận thời hạn sử dụng theo tháng.',
    en: 'This plan is bought once: it takes no time of use.',
  },
  'ACCESS_REQUEST.TERM_REQUIRED': {
    vi: 'Vui lòng nhập thời hạn sử dụng theo số tháng.',
    en: 'Please specify the time of use in months.',
    rawEnDefaults: ['Give the time of use in months.'],
  },
  'ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION': {
    vi: 'Không thể rút yêu cầu sau khi bước quyết định tương ứng đã hoàn tất.',
    en: 'The request cannot be withdrawn after the decision step has completed.',
    rawEnDefaults: ['The request cannot be withdrawn: WITHDRAWAL_AFTER_DECISION.'],
  },
  'ACCESS_REQUEST.WITHDRAWAL_PENDING': {
    vi: 'Yêu cầu đang trong quá trình rút nên không thể thực hiện thao tác này.',
    en: 'The request has a pending withdrawal and cannot proceed.',
    rawEnDefaults: [
      'The request cannot be withdrawn: WITHDRAWAL_PENDING.',
      'The request cannot be closed because its beneficiary left: WITHDRAWAL_PENDING.',
    ],
  },
  'ACCESS_REQUEST_HISTORY.DEPARTMENT_NOT_FOUND': {
    vi: 'Không tìm thấy phòng ban.',
    en: 'The department does not exist.',
  },
  'ACCESS_REQUEST_HISTORY.OUT_OF_SCOPE': {
    vi: 'Chỉ trưởng phòng hiện tại của phòng ban mới được xem danh sách yêu cầu của phòng ban đó.',
    en: 'Only the current head of the department reads the requests of that department.',
    rawEnDefaults: ['Only the head of the department today reads the requests of that department.'],
  },
  'APPLICATION.NAME_TAKEN': {
    vi: 'Nhà cung cấp này đã có ứng dụng mang tên vừa nhập.',
    en: 'The vendor already has an application with this name.',
    rawEnDefaults: ['The internal software cannot be registered: NAME_TAKEN.'],
  },
  'ASSESSMENT.AMOUNT_TOO_LARGE': {
    vi: 'Giá trị báo giá vượt quá giới hạn cho phép để hoàn tất đánh giá.',
    en: 'The quote amount is too large to price the request.',
    rawEnDefaults: ['The quote cannot price the request: AMOUNT_TOO_LARGE.'],
  },
  'ASSESSMENT.CONTROL_LEVEL_UNCONTROLLABLE': {
    vi: 'Phần mềm không thể kiểm soát quyền truy cập phải bị từ chối ở bước đánh giá, không thể hoàn tất.',
    en: 'A tool that cannot be controlled must be rejected rather than completed.',
    rawEnDefaults: ['A tool that cannot be controlled is refused at the gate, not completed.'],
  },
  'ASSESSMENT.INCOMPLETE': {
    vi: 'Hồ sơ đánh giá kỹ thuật chưa đầy đủ thông tin bắt buộc.',
    en: 'The assessment is not complete.',
  },
  'ASSESSMENT.INTERNAL_COMPLETES_BY_REGISTRATION': {
    vi: 'Phần mềm nội bộ được hoàn tất bằng cách đăng ký trực tiếp vào danh mục.',
    en: 'Internal software is completed by registering it in the catalog.',
  },
  'ASSESSMENT.NOT_INTERNAL': {
    vi: 'Chỉ phần mềm nội bộ mới được đăng ký bằng đường dẫn này.',
    en: 'Only internal software can be registered here.',
    rawEnDefaults: ['The internal software cannot be registered: NOT_INTERNAL.'],
  },
  'ASSESSMENT.QUOTE_NOT_IN_FORCE': {
    vi: 'Báo giá không còn hiệu lực tại ngày định giá yêu cầu.',
    en: 'The quote is not in force for pricing the request.',
    rawEnDefaults: ['The quote cannot price the request: QUOTE_NOT_IN_FORCE.'],
  },
  'ASSESSMENT.QUOTE_PERIOD_INVALID': {
    vi: 'Khoảng thời gian hiệu lực của báo giá không hợp lệ.',
    en: 'The quote validity period is invalid.',
    rawEnDefaults: ['The quote cannot price the request: QUOTE_PERIOD_INVALID.'],
  },
  'ASSESSMENT.QUOTE_PRICE_NOT_VND': {
    vi: 'Không thể quy đổi giá báo giá sang đồng Việt Nam (VND).',
    en: 'The quote price cannot be evaluated in VND.',
    rawEnDefaults: ['The quote cannot price the request: QUOTE_PRICE_NOT_VND.'],
  },
  'ASSESSMENT.REFERENCE_NOT_FOUND': {
    vi: 'Không tìm thấy {field} được tham chiếu trong hồ sơ đánh giá.',
    en: 'The referenced {field} in the assessment does not exist.',
    rawEnDefaults: ['The {field} of the assessment does not exist.'],
    detailTranslations: {
      field: {
        vendorId: { vi: 'nhà cung cấp', en: 'vendor' },
        equivalentPlanId: { vi: 'gói phần mềm tương đương', en: 'equivalent plan' },
        alternativePlanId: { vi: 'gói phần mềm thay thế', en: 'alternative plan' },
        existingApplicationId: { vi: 'ứng dụng hiện có', en: 'existing application' },
      },
    },
  },
  'ASSESSMENT.SHORT_PROPOSAL_FREE_PLAN': {
    vi: 'Gói phần mềm nội bộ là miễn phí: hãy đưa vào danh mục và từ chối đề xuất để người dùng yêu cầu từ danh mục.',
    en: 'An internal software plan is free: register it in the catalog and reject the proposal.',
    rawEnDefaults: [
      'A plan of internal software is free: add it to the catalog and reject the proposal for the person to ask for it from there.',
    ],
  },
  'ASSESSMENT.TERM_NOT_FIT_KIND': {
    vi: 'Thời hạn sử dụng của đề xuất không phù hợp với loại gói phần mềm.',
    en: 'The time of use does not fit the provisioning kind of the plan.',
    rawEnDefaults: [/^The time of use the proposal gave does not fit a plan of kind [A-Z0-9_]+: [A-Z0-9_]+\.$/],
  },
  'DEPARTMENT.NOT_FOUND': {
    vi: 'Không tìm thấy phòng ban.',
    en: 'Department not found.',
    rawEnDefaults: ['The department does not exist.'],
  },
  'DEPARTMENT.OUT_OF_SCOPE': {
    vi: 'Phòng ban này không thuộc phạm vi quản lý của bạn.',
    en: 'This department is outside your scope.',
    rawEnDefaults: [
      'This department is not yours.',
      'A department head sees the tools of their own department only.',
      'The request cannot be linked to the plan: DEPARTMENT_OUT_OF_SCOPE.',
    ],
  },
  'DEPARTMENT_SOFTWARE.NOT_IN_CATALOG': {
    vi: 'Phần mềm chưa có trong danh mục chung: hãy gửi đề xuất phần mềm mới.',
    en: 'The software is not in the catalog: request it as new software.',
    rawEnDefaults: ['The software is not in the catalog: ask for it as new software.'],
  },
  'EMPLOYEE.NOT_STARTED': {
    vi: 'Nhân sự chưa bắt đầu làm việc chính thức trong phòng ban.',
    en: 'The employee has not started working in a department yet.',
  },
  'FINANCE.SETUP_INCOMPLETE': {
    vi: 'Phòng ban chưa có Cost Center đang hoạt động: Tài chính cần tạo Cost Center trước.',
    en: 'The department has no active Cost Center yet: Finance must create one first.',
    rawEnDefaults: ['The department has no Cost Center in use yet: Finance has to create one for it first.'],
  },
  'GROUP_REQUEST.DUPLICATE_LINE': {
    vi: 'Mỗi nhân sự chỉ được xuất hiện một lần trong cùng yêu cầu nhóm.',
    en: 'A person may appear only once in a group request.',
    rawEnDefaults: ['A person is named once in a request for a group.'],
  },
  'GROUP_REQUEST.LINES_MISMATCH': {
    vi: 'Quyết định phải nêu đủ và đúng từng dòng nhân sự của bước đang xử lý.',
    en: 'The decision must name every line of the step once.',
    rawEnDefaults: ['The decision must name every line of the step, once.'],
  },
  'GROUP_REQUEST.LINES_REFUSED': {
    vi: 'Một số nhân sự được chọn không đủ điều kiện tham gia yêu cầu nhóm.',
    en: 'Some of the people named cannot be included in the group request.',
    rawEnDefaults: ['Some of the people named cannot be in the request.'],
  },
  'GROUP_REQUEST.LINE_HOLDS_ACCESS': {
    vi: 'Một nhân sự trong danh sách dòng đã có quyền sử dụng gói này.',
    en: 'A person on the lines already holds a seat of the plan.',
    rawEnDefaults: ['A person of the lines already holds a seat of the plan.'],
  },
  'GROUP_REQUEST.PLAN_NOT_ELIGIBLE': {
    vi: 'Gói phần mềm này không hỗ trợ gửi yêu cầu theo nhóm.',
    en: 'The plan is not eligible for a group request.',
    rawEnDefaults: [/^The plan does not take a request for a group: [A-Z0-9_]+\.$/],
  },
  'GROUP_REQUEST.TOO_FEW_LINES': {
    vi: 'Yêu cầu nhóm phải có ít nhất 2 nhân sự khác nhau.',
    en: 'A group request must name at least 2 different people.',
    rawEnDefaults: ['A request for a group names at least 2 different people.'],
  },
  'GROUP_REQUEST.TOO_MANY_LINES': {
    vi: 'Yêu cầu nhóm chỉ được gồm tối đa 10 nhân sự.',
    en: 'A group request may name at most 10 people.',
    rawEnDefaults: ['A request for a group names at most 10 people.'],
  },
  'REQUEST_PARTY.INELIGIBLE': {
    vi: 'Người duyệt chi và nhân sự chưa được xếp vào phòng ban không thể tự gửi hoặc nhận quyền qua yêu cầu.',
    en: 'The spending approver and an employee who is not placed in a department cannot ask for or be given access through a request.',
  },
  'REQUEST_TICKET.ITEMS_REFUSED': {
    vi: 'Một hoặc nhiều mục trong phiếu yêu cầu không hợp lệ hoặc bị từ chối.',
    en: 'One or more items in the request ticket were refused.',
  },
  'REQUEST_TICKET.NOT_FOUND': {
    vi: 'Không tìm thấy phiếu yêu cầu.',
    en: 'The request ticket does not exist.',
  },
  'REQUEST_TICKET.NOT_REQUESTER': {
    vi: 'Chỉ người tạo phiếu yêu cầu mới có quyền rút phiếu.',
    en: 'Only the requester of the ticket may withdraw it.',
  },
  'REQUEST_TICKET.TOO_MANY_ITEMS': {
    vi: 'Phiếu yêu cầu chỉ được chứa tối đa {max} mục (đã nhận {count}).',
    en: 'A request ticket may contain at most {max} items (received {count}).',
  },
};
