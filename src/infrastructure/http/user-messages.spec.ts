import { localeFromAcceptLanguage } from './decorators/request-locale.decorator';
import { createUserMessages, extractMessageVariables, interpolateMessage, mergeMessageCatalog } from './user-messages';

describe('userMessages lookup and interpolation', () => {
  const catalog = createUserMessages(
    mergeMessageCatalog([
      {
        VALIDATION_ERROR: { vi: 'Dữ liệu đầu vào không hợp lệ.', en: 'Request validation failed.' },
        'REQUEST_TICKET.TOO_MANY_ITEMS': {
          vi: 'Phiếu yêu cầu chỉ được chứa tối đa {max} mục (đã nhận {count}).',
          en: 'A request ticket may contain at most {max} items (received {count}).',
        },
        'SPEND.REPLY_NOTE_NOT_IN_BATCH': {
          vi: 'Ghi chú phản hồi nhắc tới các yêu cầu không thuộc lô: {requestIds}.',
          en: 'The reply notes name requests that are not in the batch: {requestIds}.',
        },
      },
    ]),
    mergeMessageCatalog([
      {
        'ACCESS_REQUEST.SUBMITTED': {
          vi: 'Đã gửi yêu cầu cấp quyền thành công.',
          en: 'Access request submitted successfully.',
        },
      },
    ]),
  );

  it.each([
    ['undefined header defaults to vi', undefined, 'vi', 'Dữ liệu đầu vào không hợp lệ.'],
    ['explicit vi header', 'vi-VN,vi;q=0.9', 'vi', 'Dữ liệu đầu vào không hợp lệ.'],
    ['explicit en header', 'en-US,en;q=0.9', 'en', 'Request validation failed.'],
    ['unsupported fr falls back to vi', 'fr-FR,fr;q=0.9', 'vi', 'Dữ liệu đầu vào không hợp lệ.'],
    ['q=0 drops en and picks vi', 'en;q=0,vi;q=0.8', 'vi', 'Dữ liệu đầu vào không hợp lệ.'],
    ['over-long header > 256 chars falls back to vi', 'en,'.repeat(100), 'vi', 'Dữ liệu đầu vào không hợp lệ.'],
  ])('selects message by Accept-Language (%s)', (_label, header, expectedLocale, expectedText) => {
    const locale = localeFromAcceptLanguage(header);
    expect(locale).toBe(expectedLocale);
    expect(catalog.error('VALIDATION_ERROR', locale)).toBe(expectedText);
  });

  it('interpolates {name} variables from details (scalar and array) and leaves missing placeholders intact', () => {
    expect(catalog.error('REQUEST_TICKET.TOO_MANY_ITEMS', 'vi', { max: 6, count: 7 })).toBe(
      'Phiếu yêu cầu chỉ được chứa tối đa 6 mục (đã nhận 7).',
    );
    expect(catalog.error('REQUEST_TICKET.TOO_MANY_ITEMS', 'en', { max: 6, count: 7 })).toBe(
      'A request ticket may contain at most 6 items (received 7).',
    );
    expect(catalog.error('SPEND.REPLY_NOTE_NOT_IN_BATCH', 'en', { requestIds: ['req-1', 'req-2'] })).toBe(
      'The reply notes name requests that are not in the batch: req-1, req-2.',
    );
    expect(interpolateMessage('Request {requestId}', {})).toBe('Request {requestId}');
  });

  it('returns null when an error code or success key has no translation entry', () => {
    expect(catalog.error('DEVICE.UNKNOWN_ERROR', 'vi')).toBeNull();
    expect(catalog.error('DEVICE.UNKNOWN_ERROR', 'en')).toBeNull();
    expect(catalog.success('ACCESS_REQUEST.SUBMITTED', 'vi')).toBe('Đã gửi yêu cầu cấp quyền thành công.');
    expect(catalog.success('ACCESS_REQUEST.SUBMITTED', 'en')).toBe('Access request submitted successfully.');
    expect(catalog.success('PLAN.CREATED', 'vi')).toBeNull();
  });

  it('extracts placeholder names and rejects duplicate keys when merging parts', () => {
    expect(extractMessageVariables('A {max} of {count} ({max})')).toEqual(['max', 'count', 'max']);
    expect(() => mergeMessageCatalog([{ A: { vi: '1', en: '1' } }, { A: { vi: '2', en: '2' } }])).toThrow(
      /Duplicate message catalog key: A/,
    );
  });

  it('matches default English error messages only when the raw message aligns with entry.en or rawEnDefaults', () => {
    const richCatalog = createUserMessages(
      {
        VALIDATION_ERROR: { vi: 'Dữ liệu đầu vào không hợp lệ.', en: 'Request validation failed.' },
        'PARAMETER.NOT_FOUND': {
          vi: 'Không tìm thấy tham số vận hành tương ứng.',
          en: 'There is no operating parameter with this key.',
          rawEnDefaults: [/^There is no operating parameter [A-Za-z0-9_]+\.$/],
        },
        'PARAMETER.VALUE_INVALID': {
          vi: 'Giá trị không hợp lệ cho tham số {key}: {problem}.',
          en: 'The value is not allowed for {key}: {problem}.',
          rawEnDefaults: ['The value is not allowed for {key}: {problem}.'],
          detailTranslations: {
            problem: {
              OUT_OF_RANGE: { vi: 'ngoài phạm vi cho phép', en: 'out of range' },
              WRONG_TYPE: { vi: 'sai kiểu dữ liệu', en: 'wrong type' },
            },
          },
        },
        'ACCESS_REQUEST.ALREADY_ENDED': {
          vi: 'Yêu cầu đã kết thúc nên không thể tiếp tục thao tác.',
          en: 'The request cannot be withdrawn: ALREADY_ENDED.',
          rawEnDefaults: ['The request cannot be closed because its beneficiary left: ALREADY_ENDED.'],
        },
      },
      {},
    );

    expect(richCatalog.isDefaultErrorMessage('VALIDATION_ERROR', 'Request validation failed.')).toBe(true);
    expect(
      richCatalog.isDefaultErrorMessage('VALIDATION_ERROR', 'An amount is a plain decimal string such as "1200.00".'),
    ).toBe(false);
    expect(richCatalog.isDefaultErrorMessage('PARAMETER.NOT_FOUND', 'There is no operating parameter FOO_DAYS.')).toBe(
      true,
    );
    expect(richCatalog.isDefaultErrorMessage('PARAMETER.NOT_FOUND', 'Custom parameter missing message.')).toBe(false);
    expect(
      richCatalog.isDefaultErrorMessage(
        'PARAMETER.VALUE_INVALID',
        'The value is not allowed for APPROVAL_SLA_WORKING_DAYS: OUT_OF_RANGE.',
        { key: 'APPROVAL_SLA_WORKING_DAYS', problem: 'OUT_OF_RANGE' },
      ),
    ).toBe(true);
    expect(
      richCatalog.isDefaultErrorMessage(
        'ACCESS_REQUEST.ALREADY_ENDED',
        'The request cannot be closed because its beneficiary left: ALREADY_ENDED.',
      ),
    ).toBe(true);
    expect(richCatalog.isDefaultErrorMessage('UNKNOWN.CODE', 'Anything')).toBe(false);

    expect(
      richCatalog.error('PARAMETER.VALUE_INVALID', 'vi', {
        key: 'APPROVAL_SLA_WORKING_DAYS',
        problem: 'OUT_OF_RANGE',
      }),
    ).toBe('Giá trị không hợp lệ cho tham số APPROVAL_SLA_WORKING_DAYS: ngoài phạm vi cho phép.');
    expect(
      richCatalog.error('PARAMETER.VALUE_INVALID', 'en', {
        key: 'APPROVAL_SLA_WORKING_DAYS',
        problem: 'OUT_OF_RANGE',
      }),
    ).toBe('The value is not allowed for APPROVAL_SLA_WORKING_DAYS: out of range.');
  });
});
