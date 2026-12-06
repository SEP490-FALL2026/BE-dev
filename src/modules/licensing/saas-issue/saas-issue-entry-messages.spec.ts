import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { SaasIssueViewService } from './saas-issue-view.service';
import { toEntry } from './saas-issue.mapper';
import type { EntryRecord, SaasIssueRecord } from './saas-issue.repo';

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

describe('SaasIssueViewService — Task 5e (#91, QĐ-118d): restrict IT Admin read access to acting departments', () => {
  const engIssue = {
    id: 'iss-1',
    code: 'BM11-2026-000001',
    organizationId: 'org-1',
    reporterEmployeeId: 'eng-1',
    assignmentId: 'asg-1',
    grantTaskId: null,
    category: 'NO_ACCESS',
    impact: 'UNUSABLE',
    description: 'Cannot open',
    occurredAt: new Date('2026-12-01T00:00:00Z'),
    state: 'NEW',
    assignedItAdminEmployeeId: 'ita-1',
    assignedByFallback: false,
    responseDueOn: '2026-12-03',
    responseOverdueNoticedAt: null,
    resolution: null,
    vendorTicketRef: null,
    duplicateOfId: null,
    duplicateReason: null,
    linkedWork: null,
    resolvedAt: null,
    reopenUntil: null,
    closedAt: null,
    reopenCount: 0,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
  } as SaasIssueRecord;

  function makeView() {
    return new SaasIssueViewService(
      {
        find: jest.fn().mockResolvedValue(engIssue),
        findMany: jest.fn().mockResolvedValue([]),
        entriesPage: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      } as never,
      { planIdsOf: jest.fn().mockResolvedValue(new Map([['asg-1', 'plan-1']])) } as never,
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-06'),
        workDepartmentsOf: jest.fn().mockResolvedValue(new Map([['eng-1', 'dept-eng']])),
        itAdminsActingFor: jest
          .fn()
          .mockResolvedValue(new Map([['dept-eng', { inCharge: 'ita-1', substitute: null, actors: ['ita-1'] }]])),
        getEmployees: jest.fn().mockResolvedValue([]),
        getOwningUnits: jest.fn().mockResolvedValue(new Map()),
        getDepartmentBriefs: jest.fn().mockResolvedValue([]),
      } as never,
      { getPlanSummariesWithLogo: jest.fn().mockResolvedValue([]) } as never,
      { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['ita-1', 'ita-2'])) } as never,
    );
  }

  it('VD-29: IT Admin not in charge of reporter department gets NOT_FOUND on detail and entries', async () => {
    const view = makeView();
    const ita2 = { employeeId: 'ita-2', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;

    await expect(view.get(ita2, 'iss-1')).rejects.toMatchObject({ problem: 'NOT_FOUND' });
    await expect(view.entries(ita2, 'iss-1', { page: 1, pageSize: 20 })).rejects.toMatchObject({
      problem: 'NOT_FOUND',
    });
  });

  it('VD-30: acting IT Admin and reporter both read detail and entries successfully', async () => {
    const view = makeView();
    const ita1 = { employeeId: 'ita-1', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;
    const eng1 = { employeeId: 'eng-1', roles: ['EMPLOYEE'] } as unknown as AuthenticatedPrincipal;

    await expect(view.get(ita1, 'iss-1')).resolves.toMatchObject({ id: 'iss-1' });
    await expect(view.get(eng1, 'iss-1')).resolves.toMatchObject({ id: 'iss-1' });
    await expect(view.entries(ita1, 'iss-1', { page: 1, pageSize: 20 })).resolves.toMatchObject({ items: [] });
    await expect(view.entries(eng1, 'iss-1', { page: 1, pageSize: 20 })).resolves.toMatchObject({ items: [] });
  });
});
