import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import {
  AssignmentNotFoundError,
  AssignmentNotOpenError,
  RevocationRefusedError,
  SeatTargetNotFoundError,
} from '../../licensing/public/licensing.errors';
import { EmployeeNotStartedError } from '../../organization/public/organization.errors';
import { PlanSwitchRevocationService } from './plan-switch-revocation.service';

const tx = {} as DbTx;
const NOW = new Date('2026-12-03T10:00:00Z');
const REQ = {
  id: 'req-switch-1',
  organizationId: 'org-1',
  beneficiaryEmployeeId: 'emp-1',
  switchFromAssignmentId: 'asg-old',
  newPlanId: 'plan-team',
};

function buildSut() {
  const licensing = {
    liveSuccessorOf: jest.fn().mockResolvedValue('asg-live'),
    listRightChainsOf: jest.fn().mockResolvedValue([{ assignmentId: 'asg-live', grantRequestId: 'req-old' }]),
    openRevocation: jest
      .fn()
      .mockResolvedValue({ taskId: 'rev-task-1', created: true, reasonAdded: false, status: 'QUEUED' }),
    findAssignmentsByIds: jest.fn().mockResolvedValue([{ id: 'asg-live', planId: 'plan-plus' }]),
  };
  const identity = {
    getSpendingApproverEmployeeId: jest.fn().mockResolvedValue(null),
    findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue(null),
    findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(['it-1']),
  };
  const parameters = {
    getNonWorkingDates: jest.fn().mockResolvedValue(new Set<string>()),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const notifications = { notifyInApp: jest.fn().mockResolvedValue(undefined) };
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue('2026-12-03'),
    getOwningUnits: jest.fn().mockResolvedValue(new Map([['emp-1', { departmentId: 'dept-1' }]])),
    itAdminsActingFor: jest.fn().mockResolvedValue(new Map([['dept-1', { defaultAssignee: 'it-1' }]])),
  };

  const service = new PlanSwitchRevocationService(
    licensing as never,
    identity as never,
    parameters as never,
    audit as never,
    notifications as never,
    organizationReads as never,
  );

  return { service, licensing, identity, parameters, audit, notifications, organizationReads };
}

describe('PlanSwitchRevocationService.afterGrantCompleted (T5b)', () => {
  it('opens PLAN_SWITCH revocation with dueOn = grantedOn + 2 working days, notifies holder, and records Audit', async () => {
    const f = buildSut();

    // 2026-12-03 is Thursday -> +2 working days = 2026-12-07 (Monday)
    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'REVOKE_AFTER_GRANT', revocationTaskId: 'rev-task-1', reason: null });
    expect(f.licensing.openRevocation).toHaveBeenCalledWith(
      tx,
      { kind: 'SYSTEM', correlationId: 'plan-switch:req-switch-1' },
      expect.objectContaining({
        assignmentId: 'asg-live',
        source: 'PLAN_SWITCH',
        decision: { decidedRole: 'SYSTEM', referenceKind: 'ACCESS_REQUEST', referenceId: 'req-switch-1' },
        timing: { dueOn: '2026-12-07' },
        notice: { holder: true },
        now: NOW,
      }),
    );
    expect(f.audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED',
        after: expect.objectContaining({
          mode: 'REVOKE_AFTER_GRANT',
          switchFromAssignmentId: 'asg-old',
          revokedAssignmentId: 'asg-live',
          revocationTaskId: 'rev-task-1',
          addedToExisting: false,
          reason: null,
        }) as unknown,
      }),
    );
    expect(f.notifications.notifyInApp).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        recipientEmployeeId: 'emp-1',
        code: 'PLAN_SWITCH_OLD_PLAN_REVOKING',
      }),
    );
  });

  it('records addedToExisting = true when seat already had a live revocation task (Q-8, AC-8)', async () => {
    const f = buildSut();
    f.licensing.openRevocation.mockResolvedValue({
      taskId: 'rev-existing',
      created: false,
      reasonAdded: true,
      status: 'QUEUED',
    });

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'REVOKE_AFTER_GRANT', revocationTaskId: 'rev-existing', reason: null });
    expect(f.audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        after: expect.objectContaining({ addedToExisting: true }) as unknown,
      }),
    );
  });

  it('returns NOTHING_TO_REVOKE and audits when liveSuccessorOf returns null (AC-9)', async () => {
    const f = buildSut();
    f.licensing.liveSuccessorOf.mockResolvedValue(null);

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'NOTHING_TO_REVOKE', revocationTaskId: null, reason: null });
    expect(f.licensing.openRevocation).not.toHaveBeenCalled();
    expect(f.audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED',
        after: expect.objectContaining({ mode: 'NOTHING_TO_REVOKE' }) as unknown,
      }),
    );
  });

  it('returns NOT_REVOKED ROLE_RIGHT when beneficiary became a role holder with no-request right (§3.6)', async () => {
    const f = buildSut();
    f.identity.getSpendingApproverEmployeeId.mockResolvedValue('emp-1');
    f.licensing.listRightChainsOf.mockResolvedValue([{ assignmentId: 'asg-live', grantRequestId: null }]);

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'NOT_REVOKED', revocationTaskId: null, reason: 'ROLE_RIGHT' });
    expect(f.licensing.openRevocation).not.toHaveBeenCalled();
  });

  it('swallows AssignmentNotOpenError and audits NOTHING_TO_REVOKE (SPEC §3.3 error table)', async () => {
    const f = buildSut();
    f.licensing.openRevocation.mockRejectedValue(new AssignmentNotOpenError());

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'NOTHING_TO_REVOKE', revocationTaskId: null, reason: null });
  });

  it('AC-20: swallows RevocationRefusedError, audits NOT_REVOKED with problem, and notifies IT Admin', async () => {
    const f = buildSut();
    f.licensing.openRevocation.mockRejectedValue(new RevocationRefusedError('TYPE_NOT_SUPPORTED'));

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'NOT_REVOKED', revocationTaskId: null, reason: 'TYPE_NOT_SUPPORTED' });
    expect(f.audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        after: expect.objectContaining({ mode: 'NOT_REVOKED', reason: 'TYPE_NOT_SUPPORTED' }) as unknown,
      }),
    );
    expect(f.notifications.notifyInApp).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        recipientEmployeeId: 'it-1',
        code: 'PLAN_SWITCH_MANUAL_REVOKE',
      }),
    );
  });

  it('swallows SeatTargetNotFoundError, audits NOT_REVOKED SEAT_TARGET_NOT_FOUND, and notifies IT Admin', async () => {
    const f = buildSut();
    f.licensing.openRevocation.mockRejectedValue(new SeatTargetNotFoundError('PLAN'));

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'NOT_REVOKED', revocationTaskId: null, reason: 'SEAT_TARGET_NOT_FOUND' });
    expect(f.notifications.notifyInApp).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ code: 'PLAN_SWITCH_MANUAL_REVOKE' }),
    );
  });

  it('M-2: falls back to Super Admin for PLAN_SWITCH_MANUAL_REVOKE when department has no IT Admin', async () => {
    const f = buildSut();
    f.licensing.openRevocation.mockRejectedValue(new RevocationRefusedError('TYPE_NOT_SUPPORTED'));
    f.organizationReads.itAdminsActingFor.mockResolvedValue(
      new Map([['dept-1', { actors: [], defaultAssignee: null }]]),
    );
    f.identity.findUsableSuperAdminEmployeeId.mockResolvedValue('sa-1');

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW);

    expect(result).toEqual({ mode: 'NOT_REVOKED', revocationTaskId: null, reason: 'TYPE_NOT_SUPPORTED' });
    expect(f.notifications.notifyInApp).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        recipientEmployeeId: 'sa-1',
        code: 'PLAN_SWITCH_MANUAL_REVOKE',
      }),
    );
  });

  it.each([
    ['EmployeeNotStartedError', new EmployeeNotStartedError('emp-1')],
    ['AssignmentNotFoundError', new AssignmentNotFoundError()],
    ['unexpected Error', new Error('db boom')],
  ])('rethrows %s so grant completion fails loudly (SPEC §3.3)', async (_label, err) => {
    const f = buildSut();
    f.licensing.openRevocation.mockRejectedValue(err);

    await expect(f.service.afterGrantCompleted(tx, REQ, '2026-12-03', NOW)).rejects.toThrow(err);
  });

  it('records mode IN_PLACE without opening revocation or notifying when inPlaceSwitch facts are provided', async () => {
    const f = buildSut();
    const inPlaceSwitch = {
      grantTaskId: 'grant-1',
      endedOn: '2026-12-20',
      source: {
        assignmentId: 'asg-old',
        grantRequestId: 'req-a',
        chainAssignmentIds: ['asg-old'],
        grantedStartDate: '2026-12-01',
        grantedEndDate: null,
        personalCommitmentMonths: null,
      },
    };

    const result = await f.service.afterGrantCompleted(tx, REQ, '2026-12-20', NOW, inPlaceSwitch);

    expect(result).toEqual({ mode: 'IN_PLACE', revocationTaskId: null, reason: null });
    expect(f.licensing.liveSuccessorOf).not.toHaveBeenCalled();
    expect(f.licensing.openRevocation).not.toHaveBeenCalled();
    expect(f.notifications.notifyInApp).not.toHaveBeenCalled();
    expect(f.audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED',
        after: expect.objectContaining({
          mode: 'IN_PLACE',
          switchFromAssignmentId: 'asg-old',
          revokedAssignmentId: 'asg-old',
          revocationTaskId: null,
          addedToExisting: null,
          reason: null,
        }) as unknown,
      }),
    );
  });
});
