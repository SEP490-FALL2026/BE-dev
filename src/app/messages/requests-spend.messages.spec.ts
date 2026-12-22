import { REQUESTS_SPEND_ERROR_MESSAGES } from './requests-spend.messages';

describe('REQUESTS_SPEND_ERROR_MESSAGES', () => {
  it('VD-20: uses updated R2 Vietnamese wording for RENEWAL_REQUEST.WINDOW_NOT_OPEN', () => {
    expect(REQUESTS_SPEND_ERROR_MESSAGES['RENEWAL_REQUEST.WINDOW_NOT_OPEN']?.vi).toBe(
      'Chưa đến thời gian được gửi yêu cầu gia hạn.',
    );
  });

  it('keeps exact SPEC-S 2.0 §6 wording for in-place plan switch error keys', () => {
    expect(REQUESTS_SPEND_ERROR_MESSAGES['PROVISIONING.SWITCH_SAME_SUBSCRIPTION']).toEqual({
      vi: 'Chưa đổi gói tại chỗ được trong cùng thuê bao cho trường hợp này; xem lý do trong chi tiết lỗi.',
      en: 'An in-place plan switch within the same subscription is unavailable for this case. See the reason in the error details.',
    });
    expect(REQUESTS_SPEND_ERROR_MESSAGES['PROVISIONING.SWITCH_SOURCE_BUSY']).toEqual({
      vi: 'Quyền sử dụng cũ đang có tác vụ thu hồi hoặc một lần đổi gói khác đang chờ; xem lý do trong chi tiết lỗi.',
      en: 'The old seat has an open revocation or another pending plan switch. See the reason in the error details.',
    });
    expect(REQUESTS_SPEND_ERROR_MESSAGES['PROVISIONING.SWITCH_SOURCE_CHANGED']).toEqual({
      vi: 'Quyền sử dụng cũ hoặc gói mới đã thay đổi sau khi mở tác vụ nên không đổi gói tại chỗ được; hãy đóng tác vụ này. Xem lý do trong chi tiết lỗi.',
      en: 'The old seat or the new plan changed after the task was opened, so the in-place switch cannot be completed; close this task. See the reason in the error details.',
    });
  });
});
