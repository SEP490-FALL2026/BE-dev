import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AssignmentEndService } from '../../assignment/assignment-end.service';
import { AssignmentNotFoundError } from '../../public/licensing.errors';
import type { AssignmentRecord } from '../../public/licensing.types';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { InPlaceSwitchCompletion } from './in-place-switch-completion.service';

const tx = {} as DbTx;
const actor = { appUserId: 'u-it', employeeId: 'e-it', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;

const makeTask = (switchSourceAssignmentId: string | null): ProvisioningTaskRecord =>
  ({
    id: 'task-1',
    kind: 'GRANT',
    requestId: 'req-b',
    assignmentId: 'asg-n',
    assignment: {
      employeeId: 'emp-1',
      planId: 'plan-full',
      subscriptionId: 'sub-1',
      accountIdentifier: 'e@corp.example',
      validUntil: null,
      switchSourceAssignmentId,
    },
  }) as unknown as ProvisioningTaskRecord;

describe('InPlaceSwitchCompletion (SPEC-S 2.0 §5.7)', () => {
  it('readSource returns null when switchSourceAssignmentId is null and throws AssignmentNotFoundError when chain does not contain source', async () => {
    const rightChainsOf = jest.fn().mockResolvedValue([{ assignmentId: 'other', chainAssignmentIds: [] }]);
    const service = new InPlaceSwitchCompletion(
      {} as never,
      {} as never,
      { rightChainsOf } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.readSource(tx, makeTask(null))).resolves.toBeNull();
    await expect(service.readSource(tx, makeTask('asg-l'))).rejects.toBeInstanceOf(AssignmentNotFoundError);
  });

  it('prepare ends L and records trace only in case (i), and skips both in case (ii)', async () => {
    const source = {
      assignmentId: 'asg-l',
      grantRequestId: 'req-a',
      chainAssignmentIds: ['asg-l'],
      grantedStartDate: '2026-12-01',
      grantedEndDate: null,
      personalCommitmentMonths: null,
    };
    const seatL = {
      id: 'asg-l',
      planId: 'plan-collab',
      subscriptionId: 'sub-1',
      employeeId: 'emp-1',
      validUntil: null as string | null,
      isMachineAccount: false,
    };
    const seatN = { id: 'asg-n', planId: 'plan-full', subscriptionId: 'sub-1', employeeId: 'emp-1', validUntil: null };
    const end = jest.fn().mockResolvedValue(undefined);
    const recordInPlaceSwitch = jest.fn().mockResolvedValue(undefined);
    const liveSuccessorOf = jest.fn().mockResolvedValue('asg-l');
    const service = new InPlaceSwitchCompletion(
      {
        find: jest.fn().mockResolvedValue(seatL),
        lock: jest.fn((_t, id: string) => Promise.resolve(id === 'asg-l' ? seatL : seatN)),
        recordInPlaceSwitch,
      } as never,
      { end } as never,
      { liveSuccessorOf } as never,
      { findLiveRevocationId: jest.fn().mockResolvedValue(null) } as never,
      {
        findLineWithPeriodByPlan: jest.fn((_s, planId: string) => Promise.resolve({ line: { id: `line-${planId}` } })),
        lockPeriodsAndLines: jest.fn().mockResolvedValue(undefined),
      } as never,
      {
        lockSeatTarget: jest.fn((_t, ref: { planId: string }) =>
          Promise.resolve({ planId: ref.planId, subscriptionLineId: `line-${ref.planId}` }),
        ),
      } as never,
      { getPeriods: jest.fn().mockResolvedValue([{ id: 'sub-1', renewedById: null }]) } as never,
      { businessToday: jest.fn().mockResolvedValue('2026-12-20') } as never,
    );

    const res1 = await service.prepare(tx, actor, {
      task: makeTask('asg-l'),
      now: new Date('2026-12-20T00:00:00Z'),
      organizationId: 'org-1',
      source,
      requestId: 'req-b',
    });
    expect(res1.completedOn).toBe('2026-12-20');
    expect(res1.inPlaceSwitch).toEqual({ grantTaskId: 'task-1', source, endedOn: '2026-12-20' });
    expect(end).toHaveBeenCalledTimes(1);
    expect(recordInPlaceSwitch).toHaveBeenCalledTimes(1);

    // Case (ii): L already ended on/before completedOn and has no live successor.
    end.mockClear();
    recordInPlaceSwitch.mockClear();
    seatL.validUntil = '2026-12-18';
    liveSuccessorOf.mockResolvedValue(null);
    const res2 = await service.prepare(tx, actor, {
      task: makeTask('asg-l'),
      now: new Date('2026-12-20T00:00:00Z'),
      organizationId: 'org-1',
      source,
      requestId: 'req-b',
    });
    expect(res2).toEqual({ completedOn: '2026-12-20', inPlaceSwitch: null });
    expect(end).not.toHaveBeenCalled();
    expect(recordInPlaceSwitch).not.toHaveBeenCalled();
  });
});

describe('AssignmentEndService audit payload forms (SPEC-S 2.0 §5.2)', () => {
  const openAssignment: AssignmentRecord = {
    id: 'asg-1',
    source: 'REQUEST',
    kind: 'PERSONAL',
    planId: 'plan-1',
    subscriptionId: 'sub-1',
    employeeId: 'emp-1',
    accountIdentifier: 'e@corp.example',
    reason: null,
    costCenterId: null,
    owningDepartmentId: 'dept-1',
    effectiveFrom: '2026-12-01',
    effectiveFromBasis: 'ACTUAL',
    validUntil: null,
    expectedEndDate: null,
    grantedOn: '2026-12-01',
    predecessorId: null,
    switchSourceAssignmentId: null,
    isMachineAccount: false,
    machineAccountNote: null,
    roleRight: false,
    roleRightOriginId: null,
    roleRightLotId: null,
    failedAt: null,
    cancelledAt: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
  };

  it('writes revocationTaskId in audit after for revocation end', async () => {
    const end = jest.fn().mockResolvedValue(undefined);
    const record = jest.fn().mockResolvedValue(undefined);
    const service = new AssignmentEndService({ end } as never, {} as never, { record } as never);

    await service.end(tx, actor, {
      organizationId: 'org-1',
      assignment: openAssignment,
      until: '2026-12-20',
      taskId: 'rev-1',
    });

    expect(end).toHaveBeenCalledWith(tx, 'asg-1', '2026-12-20');
    expect(record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'LICENSE_ASSIGNMENT.ENDED',
        after: { validUntil: '2026-12-20', revocationTaskId: 'rev-1' },
      }),
    );
  });

  it('writes inPlaceSwitch and omits revocationTaskId in audit after for in-place switch end', async () => {
    const end = jest.fn().mockResolvedValue(undefined);
    const record = jest.fn().mockResolvedValue(undefined);
    const service = new AssignmentEndService({ end } as never, {} as never, { record } as never);

    await service.end(tx, actor, {
      organizationId: 'org-1',
      assignment: openAssignment,
      until: '2026-12-20',
      cause: { kind: 'IN_PLACE_SWITCH', grantTaskId: 'grant-1', requestId: 'req-b', newAssignmentId: 'asg-n' },
    });

    expect(end).toHaveBeenCalledWith(tx, 'asg-1', '2026-12-20');
    const [, event] = (record.mock.calls as [unknown, { after: Record<string, unknown> }][])[0];
    expect(event.after).toEqual({
      validUntil: '2026-12-20',
      inPlaceSwitch: { grantTaskId: 'grant-1', requestId: 'req-b', newAssignmentId: 'asg-n' },
    });
    expect('revocationTaskId' in event.after).toBe(false);
  });
});
