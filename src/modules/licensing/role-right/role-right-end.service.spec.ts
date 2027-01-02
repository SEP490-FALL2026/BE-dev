import { Logger } from '@nestjs/common';
import { AssignmentNotOpenError, RevocationRefusedError, SeatTargetNotFoundError } from '../public/licensing.errors';
import { RoleRightEndService } from './role-right-end.service';

describe('the role-right end sweep', () => {
  const now = new Date('2026-12-20T05:00:00Z');
  const first = { id: 'first', employeeId: 'employee-one' };
  const second = { id: 'second', employeeId: 'employee-two' };
  const tx = {} as never;

  const setup = () => {
    const openRoleRights = jest.fn().mockResolvedValue([first, second]);
    const lockEmployeeForShare = jest.fn().mockResolvedValue(undefined);
    const lockSpendingApproverAmong = jest.fn().mockResolvedValue(null);
    const lastSpendingApproverEndedAt = jest.fn().mockResolvedValue(new Date('2026-12-20T04:00:00Z'));
    const open = jest
      .fn()
      .mockResolvedValue({ taskId: 'task-1', created: true, reasonAdded: false, status: 'QUEUED', dueOn: null });
    const run = jest.fn((work: (transaction: never) => Promise<unknown>) => work(tx));
    const service = new RoleRightEndService(
      { openRoleRights } as never,
      { lockEmployeeForShare } as never,
      { lockSpendingApproverAmong, lastSpendingApproverEndedAt } as never,
      { open } as never,
      { run } as never,
    );

    return {
      service,
      openRoleRights,
      lockEmployeeForShare,
      lockSpendingApproverAmong,
      lastSpendingApproverEndedAt,
      open,
      run,
    };
  };

  it('VD-19 locks the employee before the role and forwards the sweep instant to the revocation gate', async () => {
    const { service, lockEmployeeForShare, lockSpendingApproverAmong, lastSpendingApproverEndedAt, open, run } =
      setup();

    await expect(service.sweep(now)).resolves.toBe(2);
    expect(run).toHaveBeenCalledTimes(2);
    expect(lockEmployeeForShare).toHaveBeenNthCalledWith(1, tx, first.employeeId);
    expect(lockSpendingApproverAmong).toHaveBeenNthCalledWith(1, tx, [first.employeeId]);
    expect(lockEmployeeForShare.mock.invocationCallOrder[0]).toBeLessThan(
      lockSpendingApproverAmong.mock.invocationCallOrder[0],
    );
    expect(lastSpendingApproverEndedAt).toHaveBeenNthCalledWith(1, tx, first.employeeId);
    expect(lockSpendingApproverAmong.mock.invocationCallOrder[0]).toBeLessThan(
      lastSpendingApproverEndedAt.mock.invocationCallOrder[0],
    );
    expect(open).toHaveBeenNthCalledWith(1, tx, expect.objectContaining({ kind: 'SYSTEM' }), {
      assignmentId: first.id,
      source: 'ROLE_ENDED',
      decision: {
        decidedByEmployeeId: null,
        decidedRole: 'SYSTEM',
        referenceKind: 'ROLE_RIGHT',
        referenceId: first.id,
      },
      noReopenAfterFailure: true,
      reopenFailedClosedUntil: new Date('2026-12-20T04:00:00Z'),
      now,
    });
  });

  it('VD-20 leaves the seat of a current spending approver alone and continues to the next candidate', async () => {
    const { service, lockSpendingApproverAmong, open } = setup();
    lockSpendingApproverAmong.mockResolvedValueOnce(first.employeeId);

    await expect(service.sweep(now)).resolves.toBe(1);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(tx, expect.any(Object), expect.objectContaining({ assignmentId: second.id }));
  });

  it('VD-19 continues when a candidate closed after the read', async () => {
    const { service, open } = setup();
    open.mockRejectedValueOnce(new AssignmentNotOpenError());

    await expect(service.sweep(now)).resolves.toBe(1);
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('groups missing targets and rights that closed after the sweep read', async () => {
    const { service, open } = setup();
    open.mockRejectedValueOnce(new SeatTargetNotFoundError('PLAN')).mockRejectedValueOnce(new AssignmentNotOpenError());
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await expect(service.sweep(now)).resolves.toBe(0);
      expect(log.mock.calls).toEqual([
        ['Opening role-right revocation refused: PLAN.NOT_FOUND (1 rights)'],
        ['Opening role-right revocation refused: LICENSE_ASSIGNMENT.NOT_OPEN (1 rights)'],
      ]);
    } finally {
      log.mockRestore();
    }
  });

  it('groups business refusals for the current pass and logs unexpected errors individually', async () => {
    const { service, openRoleRights, open } = setup();
    openRoleRights.mockResolvedValue([first, second, { ...first, id: 'third' }, { ...second, id: 'fourth' }]);
    open
      .mockRejectedValueOnce(new RevocationRefusedError('TYPE_NOT_SUPPORTED', 'K3'))
      .mockRejectedValueOnce(new RevocationRefusedError('ASSIGNMENT_IS_SERVICE_ACCOUNT'))
      .mockRejectedValueOnce(new RevocationRefusedError('TYPE_NOT_SUPPORTED', 'K3'))
      .mockRejectedValueOnce(new Error('unexpected'));
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await expect(service.sweep(now)).resolves.toBe(0);
      expect(log).toHaveBeenCalledTimes(3);
      expect(log).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('fourth failed: Error retryable=false'),
        expect.anything(),
      );
      expect(log).toHaveBeenNthCalledWith(
        2,
        'Opening role-right revocation refused: REVOCATION.TYPE_NOT_SUPPORTED (2 rights)',
      );
      expect(log).toHaveBeenNthCalledWith(
        3,
        'Opening role-right revocation refused: REVOCATION.ASSIGNMENT_IS_SERVICE_ACCOUNT (1 rights)',
      );
    } finally {
      log.mockRestore();
    }
  });
});
