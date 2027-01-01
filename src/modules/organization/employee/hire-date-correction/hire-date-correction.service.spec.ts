import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OrganizationContextService } from '../../organization-context.service';
import { EmployeeNotFoundError } from '../../public/organization.errors';
import type { EmployeeRecord } from '../../public/organization.types';
import type { EmployeeRecordService } from '../employee-record.service';
import {
  EmployeeForbiddenError,
  EmployeeRowInvalidError,
  EmployeeSelfChangeForbiddenError,
  EmployeeUpdateEmptyError,
} from '../employee.errors';
import { HireDateCorrectionService } from './hire-date-correction.service';

const TX = {} as DbTx;
const SUPER_ADMIN: AuthenticatedPrincipal = {
  subject: 'u-sa',
  appUserId: 'u-sa',
  employeeId: 'emp-sa',
  roles: ['SUPER_ADMIN'],
  directRoles: ['SUPER_ADMIN'],
  sessionId: 's-1',
};

const EMPLOYEE: EmployeeRecord = {
  id: 'emp-1',
  organizationId: 'org-1',
  employeeCode: 'E-001',
  fullName: 'Nguyen Van A',
  workEmail: 'a@acme.vn',
  employmentType: 'STAFF',
  status: 'ACTIVE',
  workState: 'WORKING',
  hireDate: '2026-12-16',
  contractEndDate: null,
  jobTitle: 'Engineer',
};

function makeService(overrides: { employee?: EmployeeRecord | null; placements?: { validFrom: string }[] } = {}) {
  const context = {
    findOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }),
    businessToday: jest.fn().mockResolvedValue('2026-12-31'),
  } as unknown as OrganizationContextService;
  const lock = jest.fn().mockResolvedValue(undefined);
  const updateOfficialFields = jest.fn().mockResolvedValue(undefined);
  const employees = {
    lock,
    find: jest.fn().mockResolvedValue(overrides.employee === undefined ? EMPLOYEE : overrides.employee),
    placementsOf: jest.fn().mockResolvedValue(
      (overrides.placements ?? [{ validFrom: '2026-12-16' }]).map((p, i) => ({
        id: `p${i}`,
        departmentId: 'd1',
        ...p,
      })),
    ),
    updateOfficialFields,
    profileNotices: jest.fn().mockResolvedValue([
      {
        organizationId: 'org-1',
        recipientEmployeeId: 'emp-1',
        code: 'EMPLOYEE_PROFILE_UPDATED',
        subjectId: 'emp-1',
        params: { employeeId: 'emp-1', departmentId: 'd1' },
      },
    ]),
  } as unknown as EmployeeRecordService;
  const recordAudit = jest.fn().mockResolvedValue(undefined);
  const audit = { record: recordAudit } as unknown as AuditApi;
  const notifyInApp = jest.fn().mockResolvedValue(undefined);
  const notifications = { notifyInApp } as unknown as NotificationsApi;
  const runner = {
    run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn(TX)),
  } as unknown as TransactionRunner;

  const service = new HireDateCorrectionService(context, employees, audit, notifications, runner);

  return { service, lock, updateOfficialFields, recordAudit, notifyInApp };
}

describe('HireDateCorrectionService (SPEC S12)', () => {
  it('VD-S12a updates hireDate, records before/after/reason in audit, and keeps reason out of notifications', async () => {
    const { service, updateOfficialFields, recordAudit, notifyInApp } = makeService();
    const reason = 'Sai ngay hop dong theo QD-01/2026';

    const view = await service.correct(SUPER_ADMIN, 'emp-1', { hireDate: '2026-12-15', reason });

    expect(view.hireDate).toBe('2026-12-15');
    expect(updateOfficialFields).toHaveBeenCalledWith(TX, 'emp-1', { hireDate: '2026-12-15' });
    expect(recordAudit).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'EMPLOYEE.HIRE_DATE_CORRECTED',
        resourceType: 'Employee',
        resourceId: 'emp-1',
        before: { employeeCode: 'E-001', hireDate: '2026-12-16' },
        after: { hireDate: '2026-12-15', reason },
      }),
    );
    expect(notifyInApp).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(notifyInApp.mock.calls)).not.toContain(reason);
  });

  it('VD-S12e refuses non-SUPER_ADMIN and self-change before locking', async () => {
    const { service, lock } = makeService();
    const itAdmin: AuthenticatedPrincipal = { ...SUPER_ADMIN, roles: ['IT_ADMIN'], directRoles: ['IT_ADMIN'] };

    await expect(service.correct(itAdmin, 'emp-1', { hireDate: '2026-12-15', reason: 'r' })).rejects.toBeInstanceOf(
      EmployeeForbiddenError,
    );
    await expect(
      service.correct(SUPER_ADMIN, 'emp-sa', { hireDate: '2026-12-15', reason: 'r' }),
    ).rejects.toBeInstanceOf(EmployeeSelfChangeForbiddenError);
    expect(lock).not.toHaveBeenCalled();
  });

  it('enforces order: existence -> UPDATE_EMPTY -> four hireDate rules using earliest placement', async () => {
    const missing = makeService({ employee: null });
    await expect(
      missing.service.correct(SUPER_ADMIN, 'emp-x', { hireDate: '2026-12-15', reason: 'r' }),
    ).rejects.toBeInstanceOf(EmployeeNotFoundError);

    const sameDay = makeService();
    await expect(
      sameDay.service.correct(SUPER_ADMIN, 'emp-1', { hireDate: '2026-12-16', reason: 'r' }),
    ).rejects.toBeInstanceOf(EmployeeUpdateEmptyError);

    const multiPlacement = makeService({
      placements: [{ validFrom: '2026-12-20' }, { validFrom: '2026-12-16' }],
    });
    await expect(
      multiPlacement.service.correct(SUPER_ADMIN, 'emp-1', { hireDate: '2026-12-17', reason: 'r' }),
    ).rejects.toMatchObject({
      reasons: [{ field: 'hireDate', code: 'HIRE_DATE_AFTER_PLACEMENT' }],
    });

    const futureCurrent = makeService({ employee: { ...EMPLOYEE, hireDate: '2027-01-10' } });
    await expect(
      futureCurrent.service.correct(SUPER_ADMIN, 'emp-1', { hireDate: '2026-12-15', reason: 'r' }),
    ).rejects.toBeInstanceOf(EmployeeRowInvalidError);
  });
});
