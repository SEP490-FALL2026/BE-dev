import { toEntry } from './saas-issue.mapper';
import type { EntryRecord } from './saas-issue.repo';

const transition: EntryRecord = {
  id: 'entry-1',
  issueId: 'report-1',
  kind: 'TRANSITION',
  authorEmployeeId: null,
  authorRole: 'IT_ADMIN',
  body: null,
  fromState: 'IN_PROGRESS',
  toState: 'RESOLVED',
  onBehalfOfEmployeeId: null,
  createdAt: new Date('2026-11-24T00:00:00Z'),
};

const employee = () => ({ employeeId: 'employee', employeeCode: 'E1', fullName: 'Example' });

describe('default messages for SaaS issue evidence', () => {
  it.each([
    [
      'vi',
      'IT đã xử lý xong yêu cầu; xem tệp bằng chứng trong phiếu.',
      'Phiếu này trùng với phiếu S-101; xem tệp bằng chứng trong phiếu.',
    ],
    [
      'en',
      'IT has resolved the request; see the evidence files in the report.',
      'This report duplicates report S-101; see the evidence files in the report.',
    ],
  ] as const)('renders both defaults in %s without writing a message', (locale, resolved, duplicate) => {
    expect(toEntry(transition, employee, locale, null).body).toBe(resolved);
    expect(toEntry({ ...transition, toState: 'DUPLICATE' }, employee, locale, 'S-101').body).toBe(duplicate);
    expect(transition.body).toBeNull();
  });

  it('keeps supplied text and leaves an automated closing entry without text', () => {
    expect(toEntry({ ...transition, body: 'The vendor fixed it.' }, employee, 'vi', null).body).toBe(
      'The vendor fixed it.',
    );
    expect(toEntry({ ...transition, toState: 'CLOSED', authorRole: 'SYSTEM' }, employee, 'vi', null).body).toBeNull();
  });
});
