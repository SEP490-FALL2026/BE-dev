import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { AssignmentEndService } from '../../assignment/assignment-end.service';
import type { SystemActor } from '../../public/licensing.types';
import type { ProvisioningTaskFrame } from '../provisioning-task-frame.service';
import type { ProvisioningTaskReasonRepo } from '../provisioning-task-reason.repo';
import type { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { RevocationReadRepo } from '../revocation-read.repo';
import type { RevocationRecorder } from '../revocation-recorder.service';
import { RevocationService } from '../revocation.service';
import { REVOCATION_TASK_OPENED_SOURCES, RevocationTaskFactory } from './provisioning-revocation-open.service';
import { RevocationOpeningQuery } from '../revocation-opening-query/provisioning-revocation-opening-query.service';

describe('REVOCATION_TASK_OPENED_SOURCES', () => {
  it('includes PLAN_SWITCH so IT Admins are notified when a plan-switch revocation opens', () => {
    expect(REVOCATION_TASK_OPENED_SOURCES.has('PLAN_SWITCH')).toBe(true);
  });
});

describe('RevocationService.open (noReopenAfterFailure)', () => {
  const tx = {} as DbTx;
  const actor: SystemActor = { kind: 'SYSTEM', correlationId: 'transfer-grace:tr-1' };
  const assignment = {
    id: 'asg-1',
    kind: 'PERSONAL',
    planId: 'plan-1',
    employeeId: 'emp-1',
    validUntil: null,
    failedAt: null,
    cancelledAt: null,
  };

  function makeSut(overrides?: { closedFailed?: { id: string; dueOn?: string | null } | null }) {
    const create = jest.fn().mockResolvedValue({ id: 'new-task-1', status: 'QUEUED' });
    const record = jest.fn().mockResolvedValue(null);
    const findClosedFailedRevocationFor = jest
      .fn()
      .mockResolvedValue(overrides?.closedFailed ? { dueOn: null, ...overrides.closedFailed } : null);

    const lockLiveRevocation = jest.fn().mockResolvedValue(null);
    const lockAssignment = jest.fn().mockResolvedValue(assignment);
    const tasks = { lockLiveRevocation } as unknown as ProvisioningTaskRepo;
    const reasons = { find: jest.fn().mockResolvedValue(null) } as unknown as ProvisioningTaskReasonRepo;
    const ending = { lock: lockAssignment } as unknown as AssignmentEndService;
    const catalog = {
      getPlanRevocationInfo: jest
        .fn()
        .mockResolvedValue([{ planId: 'plan-1', applicationId: 'app-1', provisioningType: 'K2' }]),
    } as unknown as CatalogApi;
    const frame = {
      selfExecutionMode: jest.fn().mockResolvedValue('ALLOW'),
      requireOrganizationId: jest.fn().mockResolvedValue('org-1'),
    } as unknown as ProvisioningTaskFrame;
    const factory = { create } as unknown as RevocationTaskFactory;
    const recorder = { record } as unknown as RevocationRecorder;
    const queries = { findClosedFailedRevocationFor } as unknown as RevocationReadRepo;

    const getValue = jest.fn().mockResolvedValue(5);
    const getNonWorkingDates = jest.fn().mockResolvedValue(new Set());
    const businessToday = jest.fn((now: Date) => Promise.resolve(now.toISOString().slice(0, 10)));
    const opening = new RevocationOpeningQuery(tasks, reasons, ending, queries);
    const service = new RevocationService(
      opening,
      catalog,
      frame,
      factory,
      recorder,
      { getValue, getNonWorkingDates } as unknown as OperatingParametersApi,
      { businessToday } as unknown as OrganizationReadApi,
    );

    const locks = { lockLiveRevocation, lockAssignment };
    return { service, create, record, findClosedFailedRevocationFor, getValue, getNonWorkingDates, locks };
  }

  const baseInput = {
    assignmentId: 'asg-1',
    source: 'TRANSFER',
    decision: { decidedRole: 'TRANSFER_PROCESS', referenceKind: 'DEPARTMENT_TRANSFER', referenceId: 'tr-1' },
  };

  it.each([
    ['RETURN', '2026-12-11', '2026-12-17'],
    ['RETURN', '2026-12-06', '2026-12-11'],
    ['MANAGER_NOT_NEEDED', '2026-12-14', '2026-12-18'],
  ])('records the working-day deadline for %s opened on %s', async (source, openedOn, dueOn) => {
    const { service, record } = makeSut();
    await service.open(tx, actor, { ...baseInput, source, now: new Date(openedOn) });
    expect(record).toHaveBeenCalledWith(tx, actor, expect.objectContaining({ timing: { dueOn, notBefore: null } }));
  });

  it('keeps an explicit return deadline without reading the calendar', async () => {
    const { service, record, getValue, getNonWorkingDates } = makeSut();
    const timing = { dueOn: '2026-12-30', notBefore: null };
    await service.open(tx, actor, { ...baseInput, source: 'RETURN', timing: { dueOn: timing.dueOn } });
    expect(record).toHaveBeenCalledWith(tx, actor, expect.objectContaining({ timing }));
    expect(getValue).not.toHaveBeenCalled();
    expect(getNonWorkingDates).not.toHaveBeenCalled();
  });

  it('loads the calendar once per transaction and respects a later notBefore', async () => {
    const { service, record, getValue, getNonWorkingDates } = makeSut();
    const input = { ...baseInput, source: 'RETURN', now: new Date('2026-12-11') };
    await service.open(tx, actor, input);
    await service.open(tx, actor, { ...input, timing: { notBefore: '2026-12-21' } });
    expect(record).toHaveBeenLastCalledWith(
      tx,
      actor,
      expect.objectContaining({ timing: { dueOn: '2026-12-21', notBefore: '2026-12-21' } }),
    );
    expect(getValue).toHaveBeenCalledTimes(1);
    expect(getNonWorkingDates).toHaveBeenCalledTimes(1);
  });

  it('returns the CLOSED_FAILED task without creating a new one when noReopenAfterFailure is true and a closed-failed task exists for that source and reference', async () => {
    const { service, create, record, findClosedFailedRevocationFor, locks } = makeSut({
      closedFailed: { id: 'failed-task-1' },
    });

    const result = await service.open(tx, actor, { ...baseInput, noReopenAfterFailure: true });

    expect(result).toEqual({
      taskId: 'failed-task-1',
      created: false,
      reasonAdded: false,
      status: 'CLOSED_FAILED',
      dueOn: null,
    });
    expect(findClosedFailedRevocationFor).toHaveBeenCalledWith(tx, 'asg-1', 'TRANSFER', 'tr-1');
    const [firstTaskLock, secondTaskLock] = locks.lockLiveRevocation.mock.invocationCallOrder;
    const [assignmentLock] = locks.lockAssignment.mock.invocationCallOrder;
    expect(firstTaskLock).toBeLessThan(assignmentLock);
    expect(assignmentLock).toBeLessThan(secondTaskLock);
    expect(create).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('creates a new task when noReopenAfterFailure is false even if a CLOSED_FAILED task exists', async () => {
    const { service, create, record, findClosedFailedRevocationFor } = makeSut({
      closedFailed: { id: 'failed-task-1' },
    });

    const result = await service.open(tx, actor, { ...baseInput, noReopenAfterFailure: false });

    expect(result).toEqual({
      taskId: 'new-task-1',
      created: true,
      reasonAdded: false,
      status: 'QUEUED',
      dueOn: null,
    });
    expect(findClosedFailedRevocationFor).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
  });

  it('creates a new task when noReopenAfterFailure is true and no CLOSED_FAILED task exists for that source and reference', async () => {
    const { service, create, record } = makeSut({ closedFailed: null });

    const result = await service.open(tx, actor, { ...baseInput, noReopenAfterFailure: true });

    expect(result).toEqual({
      taskId: 'new-task-1',
      created: true,
      reasonAdded: false,
      status: 'QUEUED',
      dueOn: null,
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
  });
});

describe('RevocationTaskFactory (unplaced work waiting notice)', () => {
  const tx = {} as DbTx;
  const actor: SystemActor = { kind: 'SYSTEM', correlationId: 'offboarding:case-1' };

  it('notifies usable Super Admin with UNPLACED_WORK_WAITING when opening a revocation for a never-placed employee', async () => {
    const insertRevocation = jest
      .fn()
      .mockResolvedValue({ id: 'rev-task-1', status: 'QUEUED', assignment: { planId: 'plan-1' } });
    const notifyInApp = jest.fn().mockResolvedValue(true);
    const factory = new RevocationTaskFactory(
      { insertRevocation } as unknown as ProvisioningTaskRepo,
      {
        businessToday: jest.fn().mockResolvedValue('2026-11-23'),
        workDepartmentsOf: jest.fn().mockResolvedValue(new Map()),
        itAdminsActingFor: jest.fn(),
        notStartedAmong: jest.fn().mockResolvedValue(new Set()),
        unplacedAmong: jest.fn().mockResolvedValue(new Set(['emp-unplaced'])),
      } as unknown as OrganizationReadApi,
      {
        findUsableItAdminEmployeeIds: jest.fn(),
        findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue('emp-sa'),
      } as unknown as IdentityAccessApi,
      { getValue: jest.fn().mockResolvedValue('3') } as unknown as OperatingParametersApi,
      { notifyInApp } as unknown as NotificationsApi,
    );

    await factory.create(tx, actor, {
      organizationId: 'org-1',
      assignment: { id: 'asg-1', employeeId: 'emp-unplaced' },
      source: 'DEPARTURE',
      notBefore: null,
      now: new Date('2026-11-23T00:00:00Z'),
    });

    expect(notifyInApp).toHaveBeenCalledWith(tx, {
      organizationId: 'org-1',
      recipientEmployeeId: 'emp-sa',
      code: 'UNPLACED_WORK_WAITING',
      subject: null,
      params: { workKind: 'PROVISIONING_TASK', workId: 'rev-task-1', employeeId: 'emp-unplaced', planId: 'plan-1' },
      eventKey: 'unplacedWork:PROVISIONING_TASK:rev-task-1',
    });
  });

  it('does not notify UNPLACED_WORK_WAITING when beneficiary has a work department', async () => {
    const insertRevocation = jest.fn().mockResolvedValue({ id: 'rev-task-2', status: 'QUEUED' });
    const notifyInApp = jest.fn();
    const factory = new RevocationTaskFactory(
      { insertRevocation } as unknown as ProvisioningTaskRepo,
      {
        businessToday: jest.fn().mockResolvedValue('2026-11-23'),
        workDepartmentsOf: jest.fn().mockResolvedValue(new Map([['emp-1', 'dept-1']])),
        itAdminsActingFor: jest
          .fn()
          .mockResolvedValue(new Map([['dept-1', { defaultAssignee: 'it-1', actors: ['it-1'] }]])),
        unplacedAmong: jest.fn(),
      } as unknown as OrganizationReadApi,
      {
        findUsableItAdminEmployeeIds: jest.fn(),
        findUsableSuperAdminEmployeeId: jest.fn(),
      } as unknown as IdentityAccessApi,
      { getValue: jest.fn().mockResolvedValue('3') } as unknown as OperatingParametersApi,
      { notifyInApp } as unknown as NotificationsApi,
    );

    await factory.create(tx, actor, {
      organizationId: 'org-1',
      assignment: { id: 'asg-1', employeeId: 'emp-1' },
      source: 'DEPARTURE',
      notBefore: null,
      now: new Date('2026-11-23T00:00:00Z'),
    });

    expect(notifyInApp).not.toHaveBeenCalled();
  });

  it('rejects creating a revocation task with EmployeeNotStartedError when the employee only has a future placement', async () => {
    const { EmployeeNotStartedError } = await import('../../../organization/public/organization.errors');
    const insertRevocation = jest.fn();
    const notifyInApp = jest.fn();
    const factory = new RevocationTaskFactory(
      { insertRevocation } as unknown as ProvisioningTaskRepo,
      {
        businessToday: jest.fn().mockResolvedValue('2026-11-23'),
        workDepartmentsOf: jest.fn().mockResolvedValue(new Map()),
        itAdminsActingFor: jest.fn(),
        notStartedAmong: jest.fn().mockResolvedValue(new Set(['emp-future'])),
        unplacedAmong: jest.fn(),
      } as unknown as OrganizationReadApi,
      {
        findUsableItAdminEmployeeIds: jest.fn(),
        findUsableSuperAdminEmployeeId: jest.fn(),
      } as unknown as IdentityAccessApi,
      { getValue: jest.fn().mockResolvedValue('3') } as unknown as OperatingParametersApi,
      { notifyInApp } as unknown as NotificationsApi,
    );

    await expect(
      factory.create(tx, actor, {
        organizationId: 'org-1',
        assignment: { id: 'asg-1', employeeId: 'emp-future' },
        source: 'DEPARTURE',
        notBefore: null,
        now: new Date('2026-11-23T00:00:00Z'),
      }),
    ).rejects.toBeInstanceOf(EmployeeNotStartedError);
    expect(insertRevocation).not.toHaveBeenCalled();
    expect(notifyInApp).not.toHaveBeenCalled();
  });
});

describe('RevocationTaskFactory (REVOCATION_TASK_OPENED, notify-clarity T10)', () => {
  const tx = {} as DbTx;
  const userActor = (employeeId: string) => ({
    subject: 'u-1',
    appUserId: 'u-1',
    sessionId: 's-1',
    employeeId,
    roles: ['IT_ADMIN'],
    directRoles: ['IT_ADMIN'],
  });

  function setup(opts: { actors: string[]; superAdmin?: string | null }) {
    const insertRevocation = jest
      .fn()
      .mockResolvedValue({ id: 'rev-1', status: 'QUEUED', assignment: { planId: 'plan-1', employeeId: 'emp-1' } });
    const notifyInApp = jest.fn<Promise<boolean>, [DbTx, Record<string, unknown>]>().mockResolvedValue(true);
    const findUsableSuperAdminEmployeeId = jest
      .fn()
      .mockResolvedValue(opts.superAdmin === undefined ? 'sa-1' : opts.superAdmin);
    const factory = new RevocationTaskFactory(
      { insertRevocation } as unknown as ProvisioningTaskRepo,
      {
        businessToday: jest.fn().mockResolvedValue('2026-11-23'),
        workDepartmentsOf: jest.fn().mockResolvedValue(new Map([['emp-1', 'dept-1']])),
        itAdminsActingFor: jest
          .fn()
          .mockResolvedValue(new Map([['dept-1', { defaultAssignee: opts.actors[0] ?? null, actors: opts.actors }]])),
        unplacedAmong: jest.fn().mockResolvedValue(new Set()),
      } as unknown as OrganizationReadApi,
      {
        findUsableItAdminEmployeeIds: jest.fn(),
        findUsableSuperAdminEmployeeId,
      } as unknown as IdentityAccessApi,
      { getValue: jest.fn().mockResolvedValue('3') } as unknown as OperatingParametersApi,
      { notifyInApp } as unknown as NotificationsApi,
    );
    return { factory, notifyInApp, findUsableSuperAdminEmployeeId };
  }

  it('notifies acting IT Admins (in charge and substitute) for RETURN/GHOST_SEAT/MANAGER_NOT_NEEDED', async () => {
    const { factory, notifyInApp } = setup({ actors: ['it-1', 'sub-1'] });
    await factory.create(tx, userActor('emp-1'), {
      organizationId: 'org-1',
      assignment: { id: 'asg-1', employeeId: 'emp-1' },
      source: 'GHOST_SEAT',
      notBefore: '2026-12-10',
      now: new Date('2026-11-23T00:00:00Z'),
    });

    expect(notifyInApp).toHaveBeenCalledTimes(2);
    expect(notifyInApp.mock.calls.map((c) => c[1].recipientEmployeeId)).toEqual(['it-1', 'sub-1']);
    expect(notifyInApp.mock.calls[0][1]).toEqual({
      organizationId: 'org-1',
      recipientEmployeeId: 'it-1',
      code: 'REVOCATION_TASK_OPENED',
      subject: { type: 'PROVISIONING_TASK', id: 'rev-1' },
      params: {
        taskId: 'rev-1',
        employeeId: 'emp-1',
        planId: 'plan-1',
        departmentId: 'dept-1',
        source: 'GHOST_SEAT',
        notBefore: '2026-12-10',
        audience: 'IT_ADMIN',
      },
      eventKey: 'REVOCATION_TASK_OPENED:rev-1',
    });
  });

  it('falls back to Super Admin when actors is empty, but NOT when the sole acting IT Admin is the actor (I-3)', async () => {
    const empty = setup({ actors: [], superAdmin: 'sa-1' });
    await empty.factory.create(tx, userActor('emp-1'), {
      organizationId: 'org-1',
      assignment: { id: 'asg-1', employeeId: 'emp-1' },
      source: 'RETURN',
      notBefore: null,
      now: new Date('2026-11-23T00:00:00Z'),
    });
    expect(
      empty.notifyInApp.mock.calls.map((c) => [
        c[1].recipientEmployeeId,
        (c[1].params as { audience: string }).audience,
      ]),
    ).toEqual([['sa-1', 'SUPER_ADMIN']]);

    const soleSelf = setup({ actors: ['it-1'], superAdmin: 'sa-1' });
    await soleSelf.factory.create(tx, userActor('it-1'), {
      organizationId: 'org-1',
      assignment: { id: 'asg-1', employeeId: 'emp-1' },
      source: 'GHOST_SEAT',
      notBefore: null,
      now: new Date('2026-11-23T00:00:00Z'),
    });
    expect(soleSelf.notifyInApp).not.toHaveBeenCalled();
    expect(soleSelf.findUsableSuperAdminEmployeeId).not.toHaveBeenCalled();

    const withSub = setup({ actors: ['it-1', 'sub-1'], superAdmin: 'sa-1' });
    await withSub.factory.create(tx, userActor('it-1'), {
      organizationId: 'org-1',
      assignment: { id: 'asg-1', employeeId: 'emp-1' },
      source: 'MANAGER_NOT_NEEDED',
      notBefore: null,
      now: new Date('2026-11-23T00:00:00Z'),
    });
    expect(withSub.notifyInApp.mock.calls.map((c) => c[1].recipientEmployeeId)).toEqual(['sub-1']);
  });
});
