import { createUserMessages } from '../../infrastructure/http/user-messages';
import { AccessRequestTermRefusedError } from '../../modules/requests/access-request/access-request.errors';
import { REQUESTS_NEED_ERROR_MESSAGES } from './requests-need.messages';

describe('K1 term-refusal localization', () => {
  const messages = createUserMessages(REQUESTS_NEED_ERROR_MESSAGES, {});
  const code = 'ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE';

  it('recognizes the current domain refusal as a default message and translates its 12-month limit', () => {
    const error = new AccessRequestTermRefusedError('TERM_MONTHS_OUT_OF_RANGE', null, 'K1');

    expect(messages.isDefaultErrorMessage(code, error.message)).toBe(true);
    expect(messages.error(code, 'en')).toContain('1 to 12 for a monthly plan');
    expect(messages.error(code, 'vi')).toContain('1 đến 12 với gói mua theo tháng');
  });
});
