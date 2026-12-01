import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

export const POLICIES_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'POLICY.ACKNOWLEDGEMENT_NOT_REQUIRED': {
    vi: 'Chính sách đang hiệu lực không áp dụng cho vai trò của tài khoản này.',
    en: 'The policy in force does not apply to any role of this account.',
  },
  'POLICY.DRAFT_NOT_FOUND': { vi: 'Chính sách chưa có bản nháp.', en: 'The policy has no draft.' },
  'POLICY.STEP_NOT_FOUND': {
    vi: 'Chính sách đang hiệu lực không có bước mang mã này.',
    en: 'The policy in force has no step with this code.',
  },
  'POLICY.STEP_SET_FIXED': {
    vi: 'Phiên bản mới chỉ được đổi nội dung của các bước duyệt hiện có.',
    en: 'The decision steps of a policy are fixed: a version may change their words, not add or take away a step.',
  },
  'POLICY.SYSTEM_ITEM_UNKNOWN': {
    vi: 'Chỉ những câu hệ thống đã trả lời trong phiên bản đang hiệu lực mới được giữ kiểu kiểm tra này.',
    en: 'A question the system answers must be one the version in force already had as such; any other question asks the person.',
  },
  'POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED': {
    vi: 'Câu hỏi đối chiếu phải giữ nguyên nội dung và do người duyệt trả lời.',
    en: 'Cross-check questions must keep their canonical text and PERSON check.',
  },
};

export const POLICIES_SUCCESS_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'POLICY.FETCHED': { vi: 'Đã lấy nội dung chính sách.', en: 'Retrieved the policy.' },
  'POLICY.LIST_FETCHED': { vi: 'Đã lấy danh sách chính sách.', en: 'Listed policies.' },
  'POLICY.STEP_FETCHED': { vi: 'Đã lấy bảng kiểm của bước duyệt.', en: 'Retrieved the decision-step checklist.' },
  'POLICY.VERSIONS_FETCHED': { vi: 'Đã lấy danh sách phiên bản chính sách.', en: 'Listed the policy versions.' },
  'POLICY_DRAFT.FETCHED': { vi: 'Đã lấy bản nháp chính sách.', en: 'Retrieved the policy draft.' },
  'POLICY_DRAFT.SAVED': { vi: 'Đã lưu bản nháp chính sách.', en: 'Saved the policy draft.' },
  'POLICY_DRAFT.DISCARDED': { vi: 'Đã bỏ bản nháp chính sách.', en: 'Discarded the policy draft.' },
  'POLICY_VERSION.PUBLISHED': { vi: 'Đã xuất bản phiên bản chính sách.', en: 'Published the policy version.' },
  'POLICY_ACKNOWLEDGEMENT.RECORDED': {
    vi: 'Đã ghi nhận việc đọc chính sách.',
    en: 'Recorded the policy acknowledgement.',
  },
  'POLICY_ACKNOWLEDGEMENT.REPORT_FETCHED': {
    vi: 'Đã lấy báo cáo xác nhận đọc chính sách.',
    en: 'Retrieved the policy acknowledgement report.',
  },
};
