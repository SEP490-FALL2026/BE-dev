import { definitionOf } from './parameter-definitions.policy';

it.each([
  [
    'AI_ENABLED',
    'Công tắc tổng của các tính năng AI',
    'Công tắc tổng: khi tắt, hệ thống không gọi dịch vụ AI cho bất kỳ tính năng nào và mọi luồng làm việc chạy thủ công như cũ.',
  ],
  [
    'AI_APPROVER_ASSIST_ENABLED',
    'Hỗ trợ duyệt bằng AI',
    'Cho phép model bổ sung thẻ đánh giá khi công tắc AI đang bật.',
  ],
  ['AI_INVOICE_READING_ENABLED', 'Đọc hóa đơn bằng AI', 'Cho phép đọc hóa đơn PDF khi công tắc AI đang bật.'],
  [
    'AI_FINANCE_RECONCILIATION_ENABLED',
    'Hiển thị số đọc từ tệp cho Finance',
    'Hiển thị kết quả đọc tệp trong phiếu đối chiếu khi công tắc AI đang bật.',
  ],
  [
    'AI_PROVIDER_MODE',
    'Nguồn trả lời của AI',
    'Giả lập: hệ thống tự dựng câu mẫu từ dữ liệu nguồn, không gọi model, kết quả mang nhãn "giả lập — không phải AI". Model AI: gọi dịch vụ AI của nhóm. Chỉ có hiệu lực khi công tắc AI đang bật.',
  ],
  [
    'CEILING_AI_TRUSTED',
    'Tin cậy kết quả AI đọc văn bản Trần ngân sách',
    'Khi tắt (mặc định), kết quả đọc PDF văn bản giao Trần ngân sách bằng AI luôn hiển thị cảnh báo cần kiểm thủ công. Super Admin chỉ bật sau khi đánh giá báo cáo eval.',
  ],
])('VD-20d keeps the label and description of %s unchanged', (key, label, description) => {
  expect(definitionOf(key)).toMatchObject({ label, description });
});
