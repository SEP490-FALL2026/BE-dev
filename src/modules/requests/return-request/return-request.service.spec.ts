import { TransactionRunner, TransientDatabaseError } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AccessRequestSuperAdminCannotRequestError } from '../access-request/access-request.errors';
import { ReturnRequestService } from './return-request.service';

describe('ReturnRequestService sender boundary', () => {
  it('refuses the Super Admin before opening a transaction', async () => {
    const run = jest.fn();
    const service = new ReturnRequestService(
      { run } as unknown as TransactionRunner,
      undefined!,
      undefined!,
      undefined!,
      undefined!,
      undefined!,
      undefined!,
    );
    const actor: AuthenticatedPrincipal = {
      subject: 'u1',
      appUserId: 'u1',
      sessionId: 's1',
      employeeId: 'e1',
      directRoles: ['SUPER_ADMIN'],
      roles: ['SUPER_ADMIN'],
    };
    await expect(service.submit(actor, { assignmentId: 'seat', reason: 'No longer needed' })).rejects.toBeInstanceOf(
      AccessRequestSuperAdminCannotRequestError,
    );
    expect(run).not.toHaveBeenCalled();
  });

  it('retries runner.run once on 40P01 deadlock and propagates a second 40P01', async () => {
    const deadlock = () => new TransientDatabaseError('40P01', new Error('deadlock detected'));
    const created = { id: 'ret-1' };
    const run = jest.fn().mockRejectedValueOnce(deadlock()).mockResolvedValueOnce(created);
    const service = new ReturnRequestService(
      { run } as never,
      undefined!,
      undefined!,
      undefined!,
      undefined!,
      undefined!,
      undefined!,
    );
    const actor: AuthenticatedPrincipal = {
      subject: 'u2',
      appUserId: 'u2',
      sessionId: 's2',
      employeeId: 'e2',
      directRoles: ['EMPLOYEE'],
      roles: ['EMPLOYEE'],
    };

    await expect(service.submit(actor, { assignmentId: 'seat', reason: 'No longer needed' })).resolves.toBe(created);
    expect(run).toHaveBeenCalledTimes(2);

    const second = deadlock();
    run.mockReset().mockRejectedValueOnce(deadlock()).mockRejectedValueOnce(second);
    await expect(service.submit(actor, { assignmentId: 'seat', reason: 'No longer needed' })).rejects.toBe(second);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
