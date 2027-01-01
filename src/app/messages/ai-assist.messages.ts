import type { UserMessageEntry } from '../../infrastructure/http/user-messages.port';

export const AI_ASSIST_ERROR_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'AI.DISABLED': {
    vi: 'Tính năng AI đang tắt.',
    en: 'The AI feature is switched off.',
    rawEnDefaults: ['Invoice reading is switched off.'],
  },
  'AI.NOT_FOUND': { vi: 'Không tìm thấy nội dung lần gọi AI.', en: 'There is no such content.' },
  'AI.PROVIDER_UNAVAILABLE': { vi: 'Dịch vụ AI hiện không khả dụng.', en: 'No AI service is available.' },
  'AI.RATE_LIMITED': {
    vi: 'Tài khoản đã đạt giới hạn đọc tài liệu bằng AI theo giờ (hóa đơn, văn bản giao Trần).',
    en: 'The account has reached its hourly AI document reading limit.',
    rawEnDefaults: [
      'The account has reached its hourly invoice reading limit.',
      'Ceiling document reading rate limit exceeded.',
    ],
  },
  'AI.SOURCE_STALE': {
    vi: 'Dữ liệu dùng để phân tích đã thay đổi.',
    en: 'The source data for this analysis has changed.',
  },
  'DECISION_ANALYSIS.NOT_FOUND': {
    vi: 'Không tìm thấy hồ sơ cần phân tích.',
    en: 'The decision analysis subject does not exist.',
  },
  'DECISION_ANALYSIS.NOT_STEP_HOLDER': {
    vi: 'Bạn không giữ bước duyệt đang mở của hồ sơ này.',
    en: 'The caller does not hold an open decision step for this subject.',
  },
  'DECISION_ANALYSIS.EMPLOYEE_REQUIRED': {
    vi: 'Cần chọn người thụ hưởng để xem phân tích của yêu cầu nhóm.',
    en: 'An employee is required for a group request.',
  },
  'INVOICE_READING.DOCUMENT_NOT_FOUND': {
    vi: 'Không tìm thấy tệp hóa đơn đã tải lên.',
    en: 'There is no such uploaded invoice file.',
  },
  'INVOICE_READING.FILE_TOO_LARGE': { vi: 'Tệp hóa đơn vượt quá 5 MiB.', en: 'The invoice file exceeds 5 MiB.' },
  'INVOICE_READING.NOT_FOUND': { vi: 'Không tìm thấy lần đọc hóa đơn.', en: 'There is no such invoice reading.' },
};

export const AI_ASSIST_SUCCESS_MESSAGES: Readonly<Record<string, UserMessageEntry>> = {
  'AI.CONTENT_READ': { vi: 'Đã lấy nội dung lần gọi AI.', en: 'Retrieved the AI invocation content.' },
  'DECISION_ANALYSIS.FOUND': { vi: 'Đã lấy thẻ phân tích quyết định.', en: 'Retrieved the decision analysis.' },
  'DECISION_ANALYSIS.LISTED': { vi: 'Đã lấy danh sách thẻ phân tích.', en: 'Listed decision analyses.' },
  'DECISION_ANALYSIS.FEEDBACK_RECORDED': {
    vi: 'Đã lưu phản hồi về thẻ phân tích.',
    en: 'Recorded decision analysis feedback.',
  },
  'INVOICE_READING.STARTED': { vi: 'Đã tiếp nhận yêu cầu đọc hóa đơn.', en: 'Accepted the invoice reading request.' },
  'INVOICE_READING.FOUND': { vi: 'Đã lấy kết quả đọc hóa đơn.', en: 'Retrieved the invoice reading.' },
};
