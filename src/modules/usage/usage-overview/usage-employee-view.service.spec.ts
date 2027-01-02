import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { UsageEmployeeRepo } from './usage-employee.repo';
import { UsageEmployeeViewService, lastWindowOf } from './usage-employee-view.service';
import type { UsageOverviewPeopleService } from './usage-overview-people.service';
import type { UsageOverviewScopeService } from './usage-overview-scope.service';
import type { UsageOverviewRepo } from './usage-overview.repo';

describe('lastWindowOf', () => {
  const older = { from: '2026-06-01', to: '2026-06-30' };
  const latest = { from: '2026-06-20', to: '2026-07-01' };
  const narrower = { from: '2026-06-22', to: '2026-07-01' };

  it('takes the latest ending window', () => {
    expect(lastWindowOf([latest, older], '2026-06-30')).toEqual(latest);
  });

  it('takes the later starting window when the end dates match', () => {
    expect(lastWindowOf([latest, narrower], null)).toEqual(narrower);
  });

  it('returns null when a dated activity is at least as recent or there are no windows', () => {
    expect(lastWindowOf([latest], latest.to)).toBeNull();
    expect(lastWindowOf([], null)).toBeNull();
  });
});

describe('UsageEmployeeViewService detail NO_DATA branch (M28)', () => {
  it('M28: returns NO_DATA with lastActiveWindow null and empty activeWindows when the range has no counted period', async () => {
    const actor: AuthenticatedPrincipal = {
      subject: 'actor',
      appUserId: 'actor',
      sessionId: 'session',
      employeeId: 'it-1',
      directRoles: ['IT_ADMIN'],
      roles: ['IT_ADMIN'],
    };
    const service = new UsageEmployeeViewService(
      {} as UsageEmployeeRepo,
      {} as UsageOverviewRepo,
      {
        employeeInScope: jest.fn().mockResolvedValue({
          employeeId: 'emp-1',
          employeeCode: 'NV-ENG1',
          departmentId: 'dept-1',
        }),
        isPurgedLeaver: jest.fn().mockResolvedValue(false),
      } as unknown as UsageOverviewScopeService,
      {} as UsageOverviewPeopleService,
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-04'),
      } as unknown as OrganizationReadApi,
      {
        getCollectorApplications: jest.fn().mockResolvedValue([{ id: 'app-1', name: 'ChatGPT', logoUrl: null }]),
      } as unknown as CatalogApi,
    );

    const result = await service.detail(actor, 'emp-1', 'app-1', { from: '2026-12-05', to: '2026-12-06' });

    expect(result).toMatchObject({
      status: 'NO_DATA',
      lastActiveWindow: null,
      activeWindows: [],
      activeDays: 0,
      coveredDays: 0,
    });
  });
});
