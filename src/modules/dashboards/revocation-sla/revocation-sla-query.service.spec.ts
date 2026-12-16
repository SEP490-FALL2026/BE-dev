import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { LicensingDashboardApi } from '../../licensing/public/licensing-dashboard.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { PersonnelDashboardApi } from '../../personnel/public/personnel-dashboard.api';
import { rangeOf, RevocationSlaQueryService } from './revocation-sla-query.service';

describe('rangeOf: the days the windows open on, when the report is asked for fewer than two', () => {
  const today = '2026-11-14';

  it.each<[string, { from?: string; to?: string }, { from: string; to: string }]>([
    ['neither: this month up to today', {}, { from: '2026-11-01', to: '2026-11-14' }],
    ['only the end: from the first of its month', { to: '2026-10-20' }, { from: '2026-10-01', to: '2026-10-20' }],
    ['only the start: up to today', { from: '2026-11-05' }, { from: '2026-11-05', to: '2026-11-14' }],
    [
      'only a start far back: no further than a year on (the report reads at most 366 days)',
      { from: '2025-01-01' },
      { from: '2025-01-01', to: '2026-01-01' },
    ],
    ['both: as asked', { from: '2026-09-01', to: '2026-09-30' }, { from: '2026-09-01', to: '2026-09-30' }],
  ])('%s', (_name, query, range) => {
    expect(rangeOf(query, today)).toEqual(range);
  });
});

describe('RevocationSlaQueryService (SPEC §3.8)', () => {
  const superAdmin: AuthenticatedPrincipal = {
    subject: 'u-sa',
    appUserId: 'u-sa',
    sessionId: 's-1',
    employeeId: 'sa-1',
    directRoles: ['SUPER_ADMIN'],
    roles: ['SUPER_ADMIN'],
  };

  it('uses earliest TRANSFER reason dueOn (falling back to effectiveOn when no reason dueOn) and omits transferReRequests', async () => {
    const service = new RevocationSlaQueryService(
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-20'),
        getDepartmentBriefs: jest.fn().mockResolvedValue([{ id: 'd-des', name: 'Design' }]),
        getEmployees: jest.fn().mockResolvedValue([]),
      } as unknown as OrganizationReadApi,
      {} as unknown as IdentityAccessApi,
      {
        revocationWindows: jest.fn().mockResolvedValue([
          {
            source: 'TRANSFER',
            id: 'tr-1',
            employeeId: 'e-1',
            departmentId: 'd-des',
            startOn: '2026-12-14',
            dueOn: '2026-12-14',
            rightsLeft: false,
          },
        ]),
        lateDepartures: jest.fn().mockResolvedValue([]),
      } as unknown as PersonnelDashboardApi,
      {
        revocationTasksOf: jest.fn().mockImplementation((kind: string) =>
          kind === 'DEPARTMENT_TRANSFER'
            ? Promise.resolve([
                {
                  referenceId: 'tr-1',
                  status: 'COMPLETED',
                  dueOn: '2026-12-16',
                  completedOn: '2026-12-16',
                  responsibleEmployeeId: 'it-1',
                },
              ])
            : Promise.resolve([]),
        ),
        revocationReasonDueOf: jest.fn().mockResolvedValue(new Map([['tr-1', '2026-12-16']])),
        revocationTaskUnitsOf: jest.fn().mockResolvedValue([]),
      } as unknown as LicensingDashboardApi,
      { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) } as unknown as OperatingParametersApi,
    );

    const result = await service.report(superAdmin, {
      from: '2026-12-01',
      to: '2026-12-31',
      source: 'TRANSFER',
      groupBy: 'department',
      page: 1,
      pageSize: 20,
    });

    expect(result).toMatchObject({ completed: 1, onTime: 1, overdueOpen: 0, source: 'TRANSFER' });
    expect('transferReRequests' in result).toBe(false);
  });

  it('uses earliest TRANSFER reason dueOn from revocationReasonDueOf (including reasons on CLOSED_FAILED tasks)', async () => {
    const revocationReasonDueOf = jest.fn().mockResolvedValue(new Map([['tr-reopen', '2026-12-14']]));
    const service = new RevocationSlaQueryService(
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-20'),
        getDepartmentBriefs: jest.fn().mockResolvedValue([{ id: 'd-des', name: 'Design' }]),
        getEmployees: jest.fn().mockResolvedValue([]),
      } as unknown as OrganizationReadApi,
      {} as unknown as IdentityAccessApi,
      {
        revocationWindows: jest.fn().mockResolvedValue([
          {
            source: 'TRANSFER',
            id: 'tr-reopen',
            employeeId: 'e-1',
            departmentId: 'd-des',
            startOn: '2026-12-14',
            dueOn: '2026-12-14',
            rightsLeft: false,
          },
        ]),
        lateDepartures: jest.fn().mockResolvedValue([]),
      } as unknown as PersonnelDashboardApi,
      {
        // Only the reopened task (due 2026-12-20) appears in revocationTasksOf; the earlier CLOSED_FAILED task (due 2026-12-14) is excluded from it.
        revocationTasksOf: jest.fn().mockImplementation((kind: string) =>
          kind === 'DEPARTMENT_TRANSFER'
            ? Promise.resolve([
                {
                  referenceId: 'tr-reopen',
                  status: 'COMPLETED',
                  dueOn: '2026-12-20',
                  completedOn: '2026-12-20',
                  responsibleEmployeeId: 'it-1',
                },
              ])
            : Promise.resolve([]),
        ),
        revocationReasonDueOf,
        revocationTaskUnitsOf: jest.fn().mockResolvedValue([]),
      } as unknown as LicensingDashboardApi,
      { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) } as unknown as OperatingParametersApi,
    );

    const result = await service.report(superAdmin, {
      from: '2026-12-01',
      to: '2026-12-31',
      source: 'TRANSFER',
      groupBy: 'department',
      page: 1,
      pageSize: 20,
    });

    expect(revocationReasonDueOf).toHaveBeenCalledWith('DEPARTMENT_TRANSFER', ['tr-reopen']);
    // Effective dueOn is 2026-12-14 (from CLOSED_FAILED task reason), not 2026-12-20 -> completed 2026-12-20 is late.
    expect(result).toMatchObject({ completed: 1, onTime: 0, overdueOpen: 0, source: 'TRANSFER' });
  });

  it('uses earliest TRANSFER reason dueOn when two active tasks carry different reason deadlines', async () => {
    const service = new RevocationSlaQueryService(
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-20'),
        getDepartmentBriefs: jest.fn().mockResolvedValue([{ id: 'd-des', name: 'Design' }]),
        getEmployees: jest.fn().mockResolvedValue([]),
      } as unknown as OrganizationReadApi,
      {} as unknown as IdentityAccessApi,
      {
        revocationWindows: jest.fn().mockResolvedValue([
          {
            source: 'TRANSFER',
            id: 'tr-two',
            employeeId: 'e-1',
            departmentId: 'd-des',
            startOn: '2026-12-14',
            dueOn: '2026-12-14',
            rightsLeft: false,
          },
        ]),
        lateDepartures: jest.fn().mockResolvedValue([]),
      } as unknown as PersonnelDashboardApi,
      {
        revocationTasksOf: jest.fn().mockImplementation((kind: string) =>
          kind === 'DEPARTMENT_TRANSFER'
            ? Promise.resolve([
                {
                  referenceId: 'tr-two',
                  status: 'COMPLETED',
                  dueOn: '2026-12-15',
                  completedOn: '2026-12-16',
                  responsibleEmployeeId: 'it-1',
                },
                {
                  referenceId: 'tr-two',
                  status: 'COMPLETED',
                  dueOn: '2026-12-19',
                  completedOn: '2026-12-17',
                  responsibleEmployeeId: 'it-1',
                },
              ])
            : Promise.resolve([]),
        ),
        revocationReasonDueOf: jest.fn().mockResolvedValue(new Map([['tr-two', '2026-12-15']])),
        revocationTaskUnitsOf: jest.fn().mockResolvedValue([]),
      } as unknown as LicensingDashboardApi,
      { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) } as unknown as OperatingParametersApi,
    );

    const result = await service.report(superAdmin, {
      from: '2026-12-01',
      to: '2026-12-31',
      source: 'TRANSFER',
      groupBy: 'department',
      page: 1,
      pageSize: 20,
    });

    // Completed on 2026-12-17 > earliest dueOn 2026-12-15 (even though second reason is 2026-12-19) -> late.
    expect(result).toMatchObject({ completed: 1, onTime: 0, overdueOpen: 0, source: 'TRANSFER' });
  });

  it('falls back to effectiveOn when TRANSFER has no reason dueOn', async () => {
    const service = new RevocationSlaQueryService(
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-20'),
        getDepartmentBriefs: jest.fn().mockResolvedValue([{ id: 'd-des', name: 'Design' }]),
        getEmployees: jest.fn().mockResolvedValue([]),
      } as unknown as OrganizationReadApi,
      {} as unknown as IdentityAccessApi,
      {
        revocationWindows: jest.fn().mockResolvedValue([
          {
            source: 'TRANSFER',
            id: 'tr-none-ontime',
            employeeId: 'e-1',
            departmentId: 'd-des',
            startOn: '2026-12-14',
            dueOn: '2026-12-14',
            rightsLeft: false,
          },
          {
            source: 'TRANSFER',
            id: 'tr-none-late',
            employeeId: 'e-2',
            departmentId: 'd-des',
            startOn: '2026-12-14',
            dueOn: '2026-12-14',
            rightsLeft: false,
          },
        ]),
        lateDepartures: jest.fn().mockResolvedValue([]),
      } as unknown as PersonnelDashboardApi,
      {
        revocationTasksOf: jest.fn().mockImplementation((kind: string) =>
          kind === 'DEPARTMENT_TRANSFER'
            ? Promise.resolve([
                {
                  referenceId: 'tr-none-ontime',
                  status: 'COMPLETED',
                  dueOn: null,
                  completedOn: '2026-12-14',
                  responsibleEmployeeId: 'it-1',
                },
                {
                  referenceId: 'tr-none-late',
                  status: 'COMPLETED',
                  dueOn: null,
                  completedOn: '2026-12-15',
                  responsibleEmployeeId: 'it-1',
                },
              ])
            : Promise.resolve([]),
        ),
        revocationReasonDueOf: jest.fn().mockResolvedValue(new Map()),
        revocationTaskUnitsOf: jest.fn().mockResolvedValue([]),
      } as unknown as LicensingDashboardApi,
      { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) } as unknown as OperatingParametersApi,
    );

    const result = await service.report(superAdmin, {
      from: '2026-12-01',
      to: '2026-12-31',
      source: 'TRANSFER',
      groupBy: 'department',
      page: 1,
      pageSize: 20,
    });

    expect(result).toMatchObject({ completed: 2, onTime: 1, overdueOpen: 0, source: 'TRANSFER' });
  });

  it('reads only standalone TASK units when source=TASK', async () => {
    const revocationWindows = jest.fn();
    const revocationTaskUnitsOf = jest.fn().mockResolvedValue([
      {
        taskId: 't-1',
        departmentId: 'd-des',
        startOn: '2026-12-11',
        dueOn: '2026-12-11',
        status: 'COMPLETED',
        completedOn: '2026-12-14',
        responsibleEmployeeId: 'it-1',
      },
      {
        taskId: 't-2',
        departmentId: 'd-des',
        startOn: '2026-12-11',
        dueOn: '2026-12-15',
        status: 'COMPLETED',
        completedOn: '2026-12-15',
        responsibleEmployeeId: 'it-1',
      },
    ]);
    const service = new RevocationSlaQueryService(
      {
        businessToday: jest.fn().mockResolvedValue('2026-12-20'),
        getDepartmentBriefs: jest.fn().mockResolvedValue([{ id: 'd-des', name: 'Design' }]),
        getEmployees: jest.fn().mockResolvedValue([]),
      } as unknown as OrganizationReadApi,
      {} as unknown as IdentityAccessApi,
      { revocationWindows, lateDepartures: jest.fn().mockResolvedValue([]) } as unknown as PersonnelDashboardApi,
      {
        revocationTasksOf: jest.fn().mockResolvedValue([]),
        revocationTaskUnitsOf,
      } as unknown as LicensingDashboardApi,
      { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) } as unknown as OperatingParametersApi,
    );

    const result = await service.report(superAdmin, {
      from: '2026-12-01',
      to: '2026-12-31',
      source: 'TASK',
      groupBy: 'department',
      page: 1,
      pageSize: 20,
    });

    expect(revocationWindows).not.toHaveBeenCalled();
    expect(revocationTaskUnitsOf).toHaveBeenCalledWith({
      from: '2026-12-01',
      to: '2026-12-31',
      today: '2026-12-20',
      departmentIds: undefined,
    });
    expect(result).toMatchObject({ completed: 2, onTime: 1, overdueOpen: 0, source: 'TASK' });
  });
});
