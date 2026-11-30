import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import type { SpendEffectsService } from '../spend-effects/spend-effects.service';
import { SpendBatchGroupReturnService } from './spend-batch-group-return.service';

const tx = {} as DbTx;
const actor: AuthenticatedPrincipal = {
  employeeId: 'approver',
  appUserId: 'user',
  subject: 'user',
  sessionId: 'session',
  roles: ['SPENDING_APPROVER'],
  directRoles: ['SPENDING_APPROVER'],
};
const group = {
  id: 'group',
  type: 'GROUP_GRANT',
  organizationId: 'org',
  requesterEmployeeId: 'requester',
  beneficiaryEmployeeIds: ['person'],
};
const judged = { verdict: { answers: [] } as unknown as ChecklistVerdict, reason: 'Please clarify' };
function build() {
  const runner = { run: (work: (client: DbTx) => unknown) => work(tx) };
  const requests = { lockById: jest.fn().mockResolvedValue(group) };
  const steps = {
    findOpen: jest.fn().mockResolvedValue({ id: 'step', state: 'PENDING', assigneeEmployeeId: 'approver' }),
  };
  const lines = { lock: jest.fn().mockResolvedValue([{ employeeId: 'person', state: 'NEED_CONFIRMED' }]) };
  const effects = {
    returnByApprover: jest
      .fn<ReturnType<SpendEffectsService['returnByApprover']>, Parameters<SpendEffectsService['returnByApprover']>>()
      .mockResolvedValue({ requestState: 'AWAITING_SPEND_SUBMISSION' }),
  };
  const checklists = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new SpendBatchGroupReturnService(
    runner as never,
    requests as never,
    steps as never,
    lines as never,
    effects as never,
    checklists as never,
  );
  return { service, steps, effects, checklists };
}

describe('batch group return analysis reference (W5a SPEC 6.2.1(10))', () => {
  it.each([undefined, '019a0000-0000-7000-8000-000000000009'])(
    'forwards the optional analysis reference without changing the group return %s',
    async (analysisId) => {
      const f = build();
      await expect(f.service.returnWhole(actor, 'group', judged, analysisId)).resolves.toEqual({
        requestState: 'AWAITING_SPEND_SUBMISSION',
      });
      expect(f.effects.returnByApprover).toHaveBeenCalledTimes(1);
      const by = f.effects.returnByApprover.mock.calls[0][4];
      expect(by.reason).toBe('Please clarify');
      expect(by.now).toBeInstanceOf(Date);
      if (analysisId === undefined) expect(by).not.toHaveProperty('analysisId');
      else expect(by).toHaveProperty('analysisId', analysisId);
      expect(f.checklists.record).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          decision: 'RETURN',
          subjects: [{ kind: 'ACCESS_REQUEST', id: 'group', lineEmployeeId: 'person', decision: 'RETURN' }],
        }),
      );
    },
  );
  it('keeps the assignee guard before returning or recording the checklist', async () => {
    const f = build();
    f.steps.findOpen.mockResolvedValue({ id: 'step', state: 'PENDING', assigneeEmployeeId: 'other' });
    await expect(
      f.service.returnWhole(actor, 'group', judged, '019a0000-0000-7000-8000-000000000009'),
    ).rejects.toMatchObject({ reason: 'NOT_THE_ASSIGNEE' });
    expect(f.effects.returnByApprover).not.toHaveBeenCalled();
    expect(f.checklists.record).not.toHaveBeenCalled();
  });
});
