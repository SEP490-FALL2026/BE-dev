import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';
import { SAAS_ISSUE_ENTRY_MESSAGES } from '../../modules/licensing/public/saas-issue-entry.policy';

/** Localized messages for cross-cutting HTTP, auth, validation, and availability error codes. */
export const COMMON_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'EVIDENCE_FILE.NOT_FOUND': {
    vi: 'Không tìm thấy tệp bằng chứng hoặc hồ sơ chứa tệp.',
    en: 'The evidence file or its owner could not be found.',
  },
  EVIDENCE_FILE_REQUIRED: {
    vi: 'Cần đính kèm ít nhất một tệp bằng chứng (tối đa {maxFiles} tệp).',
    en: 'At least one evidence file is required (at most {maxFiles}).',
  },
  EVIDENCE_FILE_INVALID: {
    vi: 'Tệp bằng chứng không hợp lệ ({problem}).',
    en: 'The evidence file is not valid ({problem}).',
  },
  ...SAAS_ISSUE_ENTRY_MESSAGES,
  'OFFBOARDING_CASE.REVOCATION_STARTED': {
    vi: 'Đã bắt đầu thu hồi quyền. Hãy hủy hồ sơ bàn giao trước khi ghi ngày làm việc cuối mới.',
    en: 'Revocation has started. Cancel this handover before recording a new last working day.',
  },
  INTERNAL_SERVER_ERROR: {
    vi: 'Đã xảy ra lỗi trong quá trình xử lý yêu cầu.',
    en: 'An unexpected error occurred.',
  },
  AUTHENTICATION_REQUIRED: {
    vi: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ, vui lòng đăng nhập lại.',
    en: 'A Bearer access token is required.',
  },
  INVALID_ACCESS_TOKEN: {
    vi: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ, vui lòng đăng nhập lại.',
    en: 'The access token is invalid.',
  },
  TOKEN_VERIFICATION_UNAVAILABLE: {
    vi: 'Dịch vụ xác thực tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
    en: 'Authentication is temporarily unavailable. Retry shortly.',
  },
  SERVICE_UNAVAILABLE: {
    vi: 'Dịch vụ tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
    en: 'The service is temporarily unavailable. Retry shortly.',
  },
  'CONFIRMATION.CODE_IN_PROGRESS': {
    vi: 'Mã xác nhận này đang được xử lý. Vui lòng đợi trong giây lát rồi thử lại.',
    en: 'This confirmation code is already being processed. Wait a moment and retry.',
  },
  'AUTHORIZATION.FORBIDDEN': {
    vi: 'Bạn không có quyền thực hiện thao tác này.',
    en: 'You do not have permission to perform this action.',
  },
  VALIDATION_ERROR: {
    vi: 'Dữ liệu đầu vào không hợp lệ.',
    en: 'Request validation failed.',
  },
  HTTP_TOO_MANY_REQUESTS: {
    vi: 'Gửi quá nhiều yêu cầu. Vui lòng thử lại sau.',
    en: 'The request could not be processed.',
  },
  HTTP_BAD_REQUEST: {
    vi: 'Yêu cầu không hợp lệ.',
    en: 'The request could not be processed.',
  },
  HTTP_PAYLOAD_TOO_LARGE: {
    vi: 'Dữ liệu gửi lên vượt quá dung lượng cho phép.',
    en: 'The request could not be processed.',
  },
  HTTP_UNSUPPORTED_MEDIA_TYPE: {
    vi: 'Định dạng nội dung không được hỗ trợ.',
    en: 'The request could not be processed.',
  },
};
