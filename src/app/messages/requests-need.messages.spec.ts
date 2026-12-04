import { createUserMessages } from '../../infrastructure/http/user-messages';
import { AccessRequestTermRefusedError } from '../../../test/support/request-term-error-harness';
import { REQUESTS_NEED_ERROR_MESSAGES } from './requests-need.messages';

describe('K1 term-refusal localization', () => {
  const messages = createUserMessages(REQUESTS_NEED_ERROR_MESSAGES, {});
  const code = 'ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE';

  it('recognizes the current domain refusal as a default message and translates its 12-month limit', () => {
    const error = new AccessRequestTermRefusedError('TERM_MONTHS_OUT_OF_RANGE', null, 'K1');

    expect(messages.isDefaultErrorMessage(code, error.message)).toBe(true);
    expect(messages.error(code, 'en')).toBe('The time of use must be a whole number of months from 1 to 12.');
    expect(messages.error(code, 'vi')).toBe('Số tháng sử dụng phải là số nguyên từ 1 đến 12.');
  });
});
