import { REQUESTS_SPEND_ERROR_MESSAGES } from './requests-spend.messages';

describe('REQUESTS_SPEND_ERROR_MESSAGES', () => {
  it('VD-20: uses updated R2 Vietnamese wording for RENEWAL_REQUEST.WINDOW_NOT_OPEN', () => {
    expect(REQUESTS_SPEND_ERROR_MESSAGES['RENEWAL_REQUEST.WINDOW_NOT_OPEN']?.vi).toBe(
      'Chưa đến thời gian được gửi yêu cầu gia hạn.',
    );
  });
});
