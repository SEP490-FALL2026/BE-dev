import { nameLookupKey, renderNotificationText } from './inbox-notification-text.policy';
import type { NotificationLocale } from './notification-text.types';

const UUID = '00000000-0000-0000-0000-000000000000';

describe('the grant SLA reminder (TC-1007)', () => {
  const base = {
    requestId: UUID,
    dueOn: '2027-03-03',
    overdueWorkingDays: 1,
    reminderNumber: 1,
    departmentId: UUID,
    beneficiaryCount: 1,
  };
  const names = new Map([
    [nameLookupKey('REQUEST', UUID), 'Figma Pro'],
    [nameLookupKey('DEPARTMENT', UUID), 'Engineering'],
  ]);
  const message = (params: Record<string, unknown>, locale: NotificationLocale): string =>
    renderNotificationText('GRANT_SLA_REMINDER', params, locale, names).message;

  it('reminds the IT Admin to complete provisioning when cause is null or absent', () => {
    for (const params of [{ ...base, cause: null }, base]) {
      expect(message(params, 'vi')).toContain('Vui lòng hoàn tất cấp quyền.');
      expect(message(params, 'en')).toContain('Please complete provisioning.');
    }
  });

  it('asks the Super Admin to assign an IT Admin when cause is NO_HOLDER', () => {
    expect(message({ ...base, cause: 'NO_HOLDER' }, 'vi')).toContain('phân công IT Admin');
    expect(message({ ...base, cause: 'NO_HOLDER' }, 'en')).toContain('assign an IT Admin');
  });
});
