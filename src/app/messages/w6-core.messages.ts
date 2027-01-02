import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

/** Localized error messages introduced or exposed by Wave-6 and shared policy/parameter contracts. */
export const W6_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'PARAMETER.NOT_FOUND': {
    vi: 'Không tìm thấy tham số vận hành tương ứng.',
    en: 'There is no operating parameter with this key.',
    rawEnDefaults: [/^There is no operating parameter [A-Za-z0-9_]+\.$/],
  },
  'PARAMETER.VALUE_INVALID': {
    vi: 'Giá trị tham số không hợp lệ: {problem}.',
    en: 'The value is not allowed for {key}: {problem}.',
    rawEnDefaults: ['The value is not allowed for {key}: {problem}.'],
    detailTranslations: {
      problem: {
        WRONG_TYPE: { vi: 'sai kiểu dữ liệu', en: 'wrong type' },
        OUT_OF_RANGE: { vi: 'ngoài phạm vi cho phép', en: 'out of range' },
        INCONSISTENT: { vi: 'không nhất quán với tham số liên quan', en: 'inconsistent with related parameters' },
      },
    },
  },
  'POLICY.CHECKLIST_HAS_NO': {
    vi: 'Bảng kiểm của bước có câu trả lời Không nên chưa thể chốt quyết định.',
    en: 'An answer of the checklist is No, so the decision cannot go on.',
  },
  'POLICY.CHECKLIST_INCOMPLETE': {
    vi: 'Bảng kiểm của bước chưa được trả lời đầy đủ.',
    en: 'The checklist of the step is not answered in full.',
  },
  'POLICY.CROSS_CHECK_UNCONFIRMED': {
    vi: 'Câu trả lời bảng kiểm khác kết quả hệ thống đối chiếu (người thụ hưởng đã giữ phần mềm cùng nhóm): cần xác nhận từng điểm lệch trước khi duyệt.',
    en: 'Cross-check mismatches must be confirmed before approval.',
  },
  'POLICY.NOT_FOUND': {
    vi: 'Không tìm thấy chính sách với mã này.',
    en: 'No policy has this code.',
  },
  'POLICY.NOT_IN_FORCE': {
    vi: 'Chính sách của bước hiện chưa có phiên bản đang hiệu lực.',
    en: 'The policy of the step has no version in force.',
  },
  'POLICY.NOT_PUBLISHED': {
    vi: 'Chính sách chưa có phiên bản nào được xuất bản.',
    en: 'The policy has no published version.',
  },
  'POLICY.VERSION_CHANGED': {
    vi: 'Chính sách của bước đã có phiên bản hiệu lực mới kể từ khi hiển thị bảng kiểm.',
    en: 'The policy of the step has a new version in force since the checklist was shown.',
  },
  'POLICY.VERSION_NOT_FOUND': {
    vi: 'Chính sách không có phiên bản đã xuất bản với số phiên bản này.',
    en: 'The policy has no published version with this number.',
  },
  'PERSONAL_DATA.RATE_LIMITED': {
    vi: 'Bạn đã tải tệp dữ liệu cá nhân quá 5 lần trong 24 giờ. Vui lòng thử lại sau {retryAfterSeconds} giây.',
    en: 'Personal data export limit reached (5 times per 24 hours). Retry after {retryAfterSeconds} seconds.',
  },
  'DEVICE.NOT_FOUND': {
    vi: 'Không tìm thấy thiết bị.',
    en: 'The device does not exist.',
  },
  'USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN': {
    vi: 'Không thể xóa số liệu sử dụng trong khoảng thời gian chính bạn đang giữ máy này.',
    en: 'You cannot delete collector usage data covering a period when you held this device.',
  },
  'USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN': {
    vi: 'Bạn không thể tự gắn hoặc gỡ định danh nhà cung cấp cho chính hồ sơ của mình.',
    en: 'You cannot bind or end a vendor identity mapping for your own profile.',
  },
  'LICENSE_LOT.REQUEST_NOT_ALLOWED': {
    vi: 'Chỉ lô khóa mua cho yêu cầu cấp mới được kèm mã yêu cầu.',
    en: 'Only a lot bought for a request may name a request.',
  },
  'SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING': {
    vi: 'Dòng ghế cũ không khớp với ghế có đơn giá thấp hơn mà người thụ hưởng đang giữ trong cùng thuê bao.',
    en: 'The replaced line does not match a lower-priced seat currently held by the beneficiary on this subscription.',
  },
  'EMPLOYEE.NOT_FOUND': {
    vi: 'Không tìm thấy hồ sơ nhân sự.',
    en: 'The employee does not exist.',
  },
  'EMPLOYEE.SELF_CHANGE_FORBIDDEN': {
    vi: 'Không thể tự sửa hồ sơ của mình. Hồ sơ dùng lệnh: pnpm ops:record-super-admin-event profile-correct; việc khác làm theo quy trình ngoài ứng dụng.',
    en: 'Cannot change your own record. For profile fields, run: pnpm ops:record-super-admin-event profile-correct; other changes use the off-app procedure.',
  },
  'EMPLOYEE.UPDATE_EMPTY': {
    vi: 'Chưa có thông tin thay đổi để cập nhật.',
    en: 'There are no changes to apply.',
  },
  'EMPLOYEE.ROW_INVALID': {
    vi: 'Thông tin nhân sự không hợp lệ.',
    en: 'The employee row is not valid.',
  },
};

/** Localized success texts for Wave-6 added and changed endpoints. */
export const W6_SUCCESS_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'EMPLOYEE.HIRE_DATE_CORRECTED': {
    vi: 'Đã cập nhật ngày vào làm của nhân sự.',
    en: 'Corrected the employee hire date.',
  },
  'USAGE_CORRECTION.APPLIED': {
    vi: 'Đã xóa dữ liệu sử dụng AI trên máy trong khoảng ngày đã chọn.',
    en: 'Deleted collector AI usage data for the selected date range.',
  },
  'AUDIT.ACTIONS_LISTED': {
    vi: 'Đã lấy danh mục hành động nhật ký hệ thống.',
    en: 'Listed audit action catalog entries.',
  },
  'AUDIT.EVENTS_LISTED': {
    vi: 'Đã lấy danh sách sự kiện nhật ký hệ thống.',
    en: 'Listed audit trail events.',
  },
  'PARAMETER.SET': {
    vi: 'Đã cập nhật tham số vận hành.',
    en: 'Operating parameter updated.',
  },
  'PARAMETER.HISTORY_LISTED': {
    vi: 'Đã lấy lịch sử thay đổi tham số vận hành.',
    en: 'Listed operating parameter history.',
  },
  'SAVINGS_SUMMARY.READ': {
    vi: 'Đã lấy báo cáo tổng hợp tiết kiệm.',
    en: 'Retrieved the annual savings summary.',
  },
  'ACCESS_REQUEST.TIMING_SUMMARY_FETCHED': {
    vi: 'Đã lấy thống kê thời gian xử lý yêu cầu.',
    en: 'Fetched access request timing summary.',
  },
};
