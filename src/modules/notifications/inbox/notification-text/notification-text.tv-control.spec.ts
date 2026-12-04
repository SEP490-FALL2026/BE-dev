import { renderNotificationText } from './inbox-notification-text.policy';
import { notificationTarget } from '../notification-target.policy';

describe('account control notifications', () => {
  it.each(['vi', 'en'] as const)('renders the IT Admin escalation in %s and links to the list', (locale) => {
    const params = { discrepancyId: 'd', employeeId: 'it', applicationId: 'app', source: 'NO_ASSIGNMENT' };
    const text = renderNotificationText('VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN', params, locale, new Map());
    expect(text.title).not.toBe('VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN');
    expect(text.message).toContain('IT Admin');
    expect(notificationTarget('VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN', null, params, ['SUPER_ADMIN'])).toEqual({
      operationId: 'vendorAccountDiscrepancyList',
      pathParams: {},
    });
  });

  it.each(['vi', 'en'] as const)('renders the machine flag notice in %s', (locale) => {
    const text = renderNotificationText(
      'MACHINE_ACCOUNT_FLAG_SET',
      { assignmentId: 'a', employeeId: 'it', planId: 'p', byEmployeeId: 'by' },
      locale,
      new Map(),
    );
    expect(text.title).not.toBe('MACHINE_ACCOUNT_FLAG_SET');
    expect(text.message).toContain(locale === 'vi' ? 'tài khoản máy' : 'machine account');
  });
});
