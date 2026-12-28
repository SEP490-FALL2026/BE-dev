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
  const lockForInPlaceCompletion = jest.fn().mockResolvedValue(['req-a', 'req-b']);
  const confirmInPlaceScope = jest.fn().mockResolvedValue(undefined);
  const reportOutcome = jest.fn().mockResolvedValue(undefined);
  const readSource = jest.fn().mockResolvedValue(null);
  const prepare = jest.fn();
  const businessToday = jest.fn().mockResolvedValue('2026-11-28');
  const service = new ProvisioningGrantCompletion(
    { markCompleted } as never,
    { readSource, prepare, businessToday } as never,
    { get: () => ({ reportExtended, lockForInPlaceCompletion, confirmInPlaceScope, reportOutcome }) } as never,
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
    assignment: { planId: 'plan', employeeId: 'emp', switchSourceAssignmentId: null },
    purchase: null,
  } as ProvisioningTaskRecord;
  return {
    service,
    attach,
    markCompleted,
    provisioningTypeOf,
    reportExtended,
    lockForInPlaceCompletion,
    confirmInPlaceScope,
    reportOutcome,
    readSource,
    prepare,
    businessToday,
    task,
  };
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
        {
          expected: kind === 'EXTEND' ? 'extension-completion' : 'seat-completion',
          evidence: 'done',
          evidenceDocumentIds: ['a'],
        },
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
        {
          expected: kind === 'EXTEND' ? 'extension-completion' : 'seat-completion',
          evidence: 'done',
          evidenceDocumentIds: ['b', 'a'],
        },
      ),
    ).resolves.toEqual(['a', 'b']);
    expect(h.attach).toHaveBeenCalledTimes(1);
    expect(h.attach).toHaveBeenCalledWith(tx, actor, 'task', ['b', 'a'], 'PROVISIONING_EVIDENCE', expect.any(Date), {
      required: true,
    });
    expect(h.attach.mock.invocationCallOrder[0]).toBeLessThan(h.markCompleted.mock.invocationCallOrder[0]);
    if (kind === 'GRANT') {
      expect(h.provisioningTypeOf.mock.invocationCallOrder[0]).toBeLessThan(h.attach.mock.invocationCallOrder[0]);
    } else {
      expect(h.provisioningTypeOf).not.toHaveBeenCalled();
    }
  });
  it('does not mark completed or read the switch source when attachment refuses', async () => {
    const h = setup();
    h.attach.mockRejectedValue(new Error('refused'));
    await expect(
      h.service.write(
        tx,
        actor,
        { task: h.task, now: new Date(), organizationId: 'org' },
        { expected: 'seat-completion', evidence: 'done', evidenceDocumentIds: ['bad'] },
      ),
    ).rejects.toThrow('refused');
    expect(h.markCompleted).not.toHaveBeenCalled();
    expect(h.readSource).not.toHaveBeenCalled();
  });

  it('VD-38 calls attach -> readSource -> lockForInPlaceCompletion -> prepare -> confirmInPlaceScope -> markCompleted for in-place switch and skips gate methods otherwise', async () => {
    const order: string[] = [];
    const h = setup('GRANT');
    const source = {
      assignmentId: 'asg-old',
      grantRequestId: 'req-a',
      chainAssignmentIds: ['asg-old'],
      grantedStartDate: '2026-12-01',
      grantedEndDate: null,
      personalCommitmentMonths: null,
    };
    const inPlaceSwitch = { grantTaskId: 'task', source, endedOn: '2026-12-20' };
    h.attach.mockImplementation(() => {
      order.push('attach');
      return Promise.resolve(['a']);
    });
    h.readSource.mockImplementation(() => {
      order.push('readSource');
      return Promise.resolve(source);
    });
    h.lockForInPlaceCompletion.mockImplementation(() => {
      order.push('lockForInPlaceCompletion');
      return Promise.resolve(['req-a', 'req-b']);
    });
    h.prepare.mockImplementation(() => {
      order.push('prepare');
      return Promise.resolve({ completedOn: '2026-12-20', inPlaceSwitch });
    });
    h.confirmInPlaceScope.mockImplementation(() => {
      order.push('confirmInPlaceScope');
      return Promise.resolve();
    });
    h.markCompleted.mockImplementation(() => {
      order.push('markCompleted');
      return Promise.resolve();
    });

    const inPlaceTask = {
      ...h.task,
      requestId: 'req-b',
      assignment: { ...h.task.assignment, switchSourceAssignmentId: 'asg-old' },
    } as ProvisioningTaskRecord;

    await h.service.write(
      tx,
      actor,
      { task: inPlaceTask, now: new Date('2026-12-20T00:00:00Z'), organizationId: 'org' },
      { expected: 'seat-completion', evidence: 'done', evidenceDocumentIds: ['a'] },
    );

    expect(order).toEqual([
      'attach',
      'readSource',
      'lockForInPlaceCompletion',
      'prepare',
      'confirmInPlaceScope',
      'markCompleted',
    ]);
    expect(h.businessToday).not.toHaveBeenCalled();

    // Non-in-place task does not call the two gate methods.
    const normal = setup('GRANT');
    await normal.service.write(
      tx,
      actor,
      { task: normal.task, now: new Date('2026-12-20T00:00:00Z'), organizationId: 'org' },
      { expected: 'seat-completion', evidence: 'done', evidenceDocumentIds: ['a'] },
    );
    expect(normal.lockForInPlaceCompletion).not.toHaveBeenCalled();
    expect(normal.confirmInPlaceScope).not.toHaveBeenCalled();
  });
});
