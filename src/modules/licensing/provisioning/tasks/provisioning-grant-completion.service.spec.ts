import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { ProvisioningGrantCompletion } from './provisioning-grant-completion.service';

const actor: AuthenticatedPrincipal = {
  subject: 'u',
  appUserId: 'u',
  sessionId: 's',
  employeeId: 'e',
  roles: ['IT_ADMIN'],
  directRoles: ['IT_ADMIN'],
};
const tx = {} as DbTx;
function setup(kind = 'GRANT') {
  const attach = jest.fn().mockResolvedValue(['a', 'b']);
  const markCompleted = jest.fn();
  const provisioningTypeOf = jest.fn().mockResolvedValue('K2');
  const reportExtended = jest.fn();
  const service = new ProvisioningGrantCompletion(
    { markCompleted } as never,
    { businessToday: () => Promise.resolve('2026-11-28') } as never,
    { get: () => ({ reportExtended }) } as never,
    { provisioningTypeOf } as never,
    { recordGranted: () => Promise.resolve({ effectiveFrom: '2026-11-28', expectedEndDate: null }) } as never,
    {} as never,
    { planGrant: () => null } as never,
    { attach } as never,
  );
  const task = {
    id: 'task',
    kind,
    requestId: kind === 'EXTEND' ? 'req' : null,
    assignmentId: 'asg',
    assignment: { planId: 'plan', employeeId: 'emp' },
    purchase: null,
  } as ProvisioningTaskRecord;
  return { service, attach, markCompleted, provisioningTypeOf, reportExtended, task };
}

describe('grant completion evidence order', () => {
  it('passes the frame time through to attachment for both grant and extension', async () => {
    const frameNow = new Date('2026-11-28T12:34:56Z');
    for (const kind of ['GRANT', 'EXTEND']) {
      const h = setup(kind);
      await h.service.write(
        tx,
        actor,
        { task: h.task, now: frameNow, organizationId: 'org' },
        { evidence: 'done', evidenceDocumentIds: ['a'] },
      );
      expect(h.attach).toHaveBeenCalledWith(tx, actor, 'task', ['a'], 'PROVISIONING_EVIDENCE', frameNow, {
        required: true,
      });
    }
  });
  it.each(['GRANT', 'EXTEND'])('attaches once before any completion write of %s', async (kind) => {
    const h = setup(kind);
    await expect(
      h.service.write(
        tx,
        actor,
        { task: h.task, now: new Date(), organizationId: 'org' },
        { evidence: 'done', evidenceDocumentIds: ['b', 'a'] },
      ),
    ).resolves.toEqual(['a', 'b']);
    expect(h.attach).toHaveBeenCalledTimes(1);
    expect(h.attach).toHaveBeenCalledWith(tx, actor, 'task', ['b', 'a'], 'PROVISIONING_EVIDENCE', expect.any(Date), {
      required: true,
    });
    expect(h.attach.mock.invocationCallOrder[0]).toBeLessThan(h.markCompleted.mock.invocationCallOrder[0]);
    if (kind === 'GRANT')
      expect(h.attach.mock.invocationCallOrder[0]).toBeLessThan(h.provisioningTypeOf.mock.invocationCallOrder[0]);
  });
  it('does not mark completed or acquire plan facts when attachment refuses', async () => {
    const h = setup();
    h.attach.mockRejectedValue(new Error('refused'));
    await expect(
      h.service.write(
        tx,
        actor,
        { task: h.task, now: new Date(), organizationId: 'org' },
        { evidence: 'done', evidenceDocumentIds: ['bad'] },
      ),
    ).rejects.toThrow('refused');
    expect(h.markCompleted).not.toHaveBeenCalled();
    expect(h.provisioningTypeOf).not.toHaveBeenCalled();
  });
});
