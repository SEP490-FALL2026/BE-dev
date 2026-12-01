import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

export const AUTH_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'AUTH.CURRENT_PASSWORD_INVALID': { vi: 'Mật khẩu hiện tại không đúng.', en: 'The current password is not correct.' },
  'AUTH.INVALID_CREDENTIALS': { vi: 'Email hoặc mật khẩu không đúng.', en: 'The email or password is not valid.' },
  'AUTH.INVITATION_INVALID': { vi: 'Liên kết mời không hợp lệ.', en: 'The invitation link is not valid.' },
  'AUTH.LOGIN_TEMPORARILY_BLOCKED': {
    vi: 'Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.',
    en: 'Too many failed sign-in attempts. Try again later.',
  },
  'AUTH.PASSWORD_POLICY_VIOLATION': {
    vi: 'Mật khẩu không đáp ứng yêu cầu.',
    en: 'The password does not meet the policy: {violation}',
    rawEnDefaults: [/^The password does not meet the policy: [A-Z_]+$/u],
  },
  'AUTH.PASSWORD_RESET_INVALID': {
    vi: 'Liên kết đặt lại mật khẩu không hợp lệ.',
    en: 'The password reset link is not valid.',
  },
  'AUTH.SESSION_INVALID': {
    vi: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
    en: 'The session is not valid. Sign in again.',
  },
  'AUTH.UNAVAILABLE': {
    vi: 'Dịch vụ xác thực tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
    en: 'Authentication is temporarily unavailable. Retry shortly.',
  },
};

export const AUTH_SUCCESS_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'AUTH.LOGGED_IN': { vi: 'Đã đăng nhập.', en: 'Signed in.' },
  'AUTH.SESSION_REFRESHED': { vi: 'Đã làm mới phiên đăng nhập.', en: 'Refreshed the session.' },
  'AUTH.PASSWORD_RESET_REQUESTED': {
    vi: 'Đã tiếp nhận yêu cầu đặt lại mật khẩu.',
    en: 'Accepted the password reset request.',
  },
  'AUTH.PASSWORD_RESET': { vi: 'Đã đặt lại mật khẩu.', en: 'Reset the password.' },
  'AUTH.ACCOUNT_ACTIVATED': { vi: 'Đã kích hoạt tài khoản.', en: 'Activated the account.' },
  'AUTH.PASSWORD_CHANGED': { vi: 'Đã đổi mật khẩu.', en: 'Changed the password.' },
  'ME.RETRIEVED': { vi: 'Đã lấy thông tin tài khoản đang đăng nhập.', en: 'Retrieved the signed-in account.' },
};
