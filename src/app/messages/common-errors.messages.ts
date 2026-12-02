import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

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
  'SAAS_ISSUE.RESOLVED_DEFAULT_BODY': {
    vi: 'IT đã xử lý xong yêu cầu; xem tệp bằng chứng trong phiếu.',
    en: 'IT has resolved the request; see the evidence files in the report.',
  },
  'SAAS_ISSUE.DUPLICATE_DEFAULT_BODY': {
    vi: 'Phiếu này trùng với phiếu {ofIssueCode}; xem tệp bằng chứng trong phiếu.',
    en: 'This report duplicates report {ofIssueCode}; see the evidence files in the report.',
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
