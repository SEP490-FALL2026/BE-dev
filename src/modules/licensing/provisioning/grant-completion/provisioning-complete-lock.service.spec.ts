import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { ProvisioningHolderService } from '../tasks/provisioning-holder.service';
import { ProvisioningService } from '../tasks/provisioning-tasks.service';

const ACTOR: AuthenticatedPrincipal = {
  subject: 'app-it',
  appUserId: 'app-it',
  sessionId: 'sess-1',
  employeeId: 'e-it',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
};
const tx = {} as DbTx;

describe('ProvisioningService.complete beforeLock ordering (T5a, R2-2)', () => {
  it('does not lock beneficiary or revocation when grant request is not a plan switch', async () => {
    const lockEmployeeForShare = jest.fn();
    const lockLiveRevocation = jest.fn();
    const switchSourceOf = jest.fn().mockResolvedValue(null);
    const liveSuccessorOf = jest.fn();
    const holders = new ProvisioningHolderService(
      { lockEmployeeForShare } as never,
      {} as never,
      {} as never,
      {} as never,
      { get: () => ({ switchSourceOf }) } as never,
      { liveSuccessorOf } as never,
      { lockLiveRevocation } as never,
    );

    const probe = {
      kind: 'GRANT',
      requestId: 'req-normal',
      assignment: { employeeId: 'emp-1', switchSourceAssignmentId: null },
    } as unknown as ProvisioningTaskRecord;

    await holders.lockPlanSwitchSource(tx, probe);

    expect(switchSourceOf).toHaveBeenCalledWith(tx, 'req-normal');
    expect(lockEmployeeForShare).not.toHaveBeenCalled();
    expect(liveSuccessorOf).not.toHaveBeenCalled();
    expect(lockLiveRevocation).not.toHaveBeenCalled();
  });

  it('locks in exact order: holdBeneficiaryOfTask -> lockLiveRevocation -> repo.lock -> reportOutcome', async () => {
    const order: string[] = [];
    const lockEmployeeForShare = jest.fn().mockImplementation(() => {
      order.push('holdBeneficiaryOfTask');
      return Promise.resolve();
    });
    const lockLiveRevocation = jest.fn().mockImplementation(() => {
      order.push('lockLiveRevocation');
      return Promise.resolve(null);
    });
    const switchSourceOf = jest.fn().mockResolvedValue('asg-old');
    const liveSuccessorOf = jest.fn().mockResolvedValue('asg-live');
    const holders = new ProvisioningHolderService(
      { lockEmployeeForShare } as never,
      {} as never,
      {} as never,
      {} as never,
      { get: () => ({ switchSourceOf }) } as never,
      { liveSuccessorOf } as never,
      { lockLiveRevocation } as never,
    );

    const probe = {
      id: 'task-grant',
      kind: 'GRANT',
      status: 'IN_PROGRESS',
      channel: 'MANUAL',
      requestId: 'req-switch',
      assignment: { employeeId: 'emp-1', switchSourceAssignmentId: null },
    } as unknown as ProvisioningTaskRecord;

    const frame = {
      work: jest.fn(
        async (
          _actor: unknown,
          _id: string,
          action: {
            beforeLock: ((t: DbTx, p: ProvisioningTaskRecord) => Promise<void>) | null;
            write: (ctx: {
              tx: DbTx;
              task: ProvisioningTaskRecord;
              now: Date;
              organizationId: string;
            }) => Promise<unknown>;
          },
        ) => {
          await action.beforeLock?.(tx, probe);
          order.push('repo.lock');
          await action.write({ tx, task: probe, now: new Date(), organizationId: 'org-1' });
          return probe;
        },
      ),
    };
    const completion = {
      write: jest.fn().mockImplementation(() => {
        order.push('reportOutcome');
        return Promise.resolve([]);
      }),
    };
    const views = { views: jest.fn().mockResolvedValue([{ id: 'task-grant' }]) };
    const service = new ProvisioningService(
      {} as never,
      frame as never,
      views as never,
      {} as never,
      {} as never,
      {} as never,
      completion as never,
      holders,
    );

    await service.complete(ACTOR, 'task-grant', { expected: 'seat-completion', evidence: 'granted' });

    expect(liveSuccessorOf).toHaveBeenCalledWith(tx, 'asg-old', 'emp-1');
    expect(lockLiveRevocation).toHaveBeenCalledWith(tx, 'asg-live');
    expect(order).toEqual(['holdBeneficiaryOfTask', 'lockLiveRevocation', 'repo.lock', 'reportOutcome']);
  });

  it('for in-place switch tasks locks only beneficiary employee and never locks REVOKE (tier 3b)', async () => {
    const lockEmployeeForShare = jest.fn().mockResolvedValue(undefined);
    const lockLiveRevocation = jest.fn();
    const switchSourceOf = jest.fn();
    const holders = new ProvisioningHolderService(
      { lockEmployeeForShare } as never,
      {} as never,
      {} as never,
      {} as never,
      { get: () => ({ switchSourceOf }) } as never,
      {} as never,
      { lockLiveRevocation } as never,
    );

    const probe = {
      kind: 'GRANT',
      requestId: 'req-in-place',
      assignment: { employeeId: 'emp-1', switchSourceAssignmentId: 'asg-old' },
    } as unknown as ProvisioningTaskRecord;

    await holders.lockPlanSwitchSource(tx, probe);

    expect(lockEmployeeForShare).toHaveBeenCalledWith(tx, 'emp-1');
    expect(lockLiveRevocation).not.toHaveBeenCalled();
    expect(switchSourceOf).not.toHaveBeenCalled();
  });
});
