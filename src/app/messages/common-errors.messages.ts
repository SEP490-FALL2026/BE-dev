import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

/** Localized messages for cross-cutting HTTP, auth, validation, and availability error codes. */
export const COMMON_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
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
