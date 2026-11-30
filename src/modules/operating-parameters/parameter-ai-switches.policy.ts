function aiSwitch(key: string, label: string, description: string) {
  return {
    key,
    label,
    description,
    group: 'AI',
    shape: { kind: 'enum', options: ['ON', 'OFF'], optionLabels: { ON: 'Bật', OFF: 'Tắt' } },
    default: 'OFF',
    unit: 'switch',
    unitLabel: 'công tắc',
    source: 'QĐ-115al, QĐ-102e',
  } as const;
}

export const AI_SWITCHES = [
  aiSwitch(
    'AI_APPROVER_ASSIST_ENABLED',
    'Hỗ trợ duyệt bằng AI',
    'Cho phép model bổ sung thẻ đánh giá khi công tắc AI đang bật.',
  ),
  aiSwitch('AI_INVOICE_READING_ENABLED', 'Đọc hóa đơn bằng AI', 'Cho phép đọc hóa đơn PDF khi công tắc AI đang bật.'),
  aiSwitch(
    'AI_FINANCE_RECONCILIATION_ENABLED',
    'Hiển thị số đọc từ tệp cho Finance',
    'Hiển thị kết quả đọc tệp trong phiếu đối chiếu khi công tắc AI đang bật.',
  ),
];
