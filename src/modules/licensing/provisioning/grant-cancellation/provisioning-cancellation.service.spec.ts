import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { ProvisioningCancellationService } from './provisioning-cancellation.service';

describe('ProvisioningCancellationService (notify-clarity T6 I-1)', () => {
  it('records beneficiaryEmployeeId on the PROVISIONING_TASK.CANCELLED audit payload', async () => {
    const task = {
      id: 'task-1',
      kind: 'GRANT',
      status: 'QUEUED',
      attempts: 0,
      assignmentId: 'assign-1',
      assignment: { employeeId: 'emp-ben-2', planId: 'plan-1' },
    };
    const tasks = {
      lockGrantOfRequest: jest.fn().mockResolvedValue(task),
      markCancelled: jest.fn().mockResolvedValue(undefined),
    };
    const assignments = { cancel: jest.fn().mockResolvedValue(undefined) };
    const organization = { endUnplacedWorkDesignations: jest.fn().mockResolvedValue(undefined) };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };

    const service = new ProvisioningCancellationService(
      tasks as never,
      assignments as never,
      organization as never,
      audit as never,
    );
    const actor: AuthenticatedPrincipal = {
      subject: 'user-1',
      appUserId: 'user-1',
      employeeId: 'emp-head',
      roles: ['EMPLOYEE'],
      directRoles: ['EMPLOYEE'],
      sessionId: 'sess-1',
    };

    const result = await service.cancelForWithdrawal({} as never, actor, {
      organizationId: 'org-1',
      requestId: 'req-1',
      employeeId: 'emp-ben-2',
      now: new Date('2026-12-01T00:00:00Z'),
    });

    expect(result).toEqual({ status: 'CANCELLED', taskId: 'task-1', taskStatus: 'QUEUED' });
    expect(audit.record).toHaveBeenCalledTimes(1);
    const [, event] = audit.record.mock.calls[0] as [unknown, { action: string; after: Record<string, unknown> }];
    expect(event.action).toBe('PROVISIONING_TASK.CANCELLED');
    expect(event.after.beneficiaryEmployeeId).toBe('emp-ben-2');
  });
});
