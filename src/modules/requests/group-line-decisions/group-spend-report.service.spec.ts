import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditEventInput } from '../../audit/public/audit.types';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { SpendStepRecord } from '../spend/spend-step.repo';
import { GroupSpendReport } from './group-spend-report.service';

const tx = {} as DbTx;
const actor = {
  appUserId: 'user',
  subject: 'user',
  directRoles: [],
  employeeId: 'approver',
  roles: ['SPENDING_APPROVER'],
  sessionId: 'session',
} as AuthenticatedPrincipal;
const request = {
  id: 'request',
  organizationId: 'org',
  requesterEmployeeId: 'requester',
  routing: { mode: 'VIA_HEAD' },
} as AccessRequestRecord;

describe('group spend audit optional analysis reference (D-26)', () => {
  it.each([undefined, 'analysis'])(
    'keeps the old events and forwards analysisId %s to the step audit',
    async (analysisId) => {
      const audit = { record: jest.fn<Promise<void>, [DbTx, AuditEventInput]>().mockResolvedValue(undefined) };
      const ended = jest.fn().mockResolvedValue(undefined);
      const service = new GroupSpendReport(audit as never, { ended } as never);
      const now = new Date('2026-11-30');
      const decided = {
        step: { id: 'step' } as SpendStepRecord,
        verdicts: [
          { employeeId: 'a', decision: 'APPROVE' as const },
          { employeeId: 'b', decision: 'REJECT' as const, reason: 'Not needed' },
        ],
        checkId: 'check',
        usesReserve: false,
        reserveReason: null,
        now,
        deciderRole: 'SPENDING_APPROVER',
        outcome: 'APPROVED' as const,
        analysisId,
      };
      await service.report(tx, actor, request, decided);
      expect(audit.record.mock.calls.map(([, event]) => event.action)).toEqual([
        'ACCESS_REQUEST.LINE_SPEND_DECIDED',
        'ACCESS_REQUEST.LINE_SPEND_DECIDED',
        'ACCESS_REQUEST.SPEND_APPROVED',
      ]);
      const event = audit.record.mock.calls[2][1];
      expect(event.after).toMatchObject({
        approvedEmployeeIds: ['a'],
        rejectedEmployeeIds: ['b'],
        usesReserve: false,
        checkId: 'check',
      });
      if (analysisId) expect(event.after).toHaveProperty('analysisId', 'analysis');
      else expect(event.after).not.toHaveProperty('analysisId');
      expect(ended).toHaveBeenCalledWith(tx, request, ['b'], now);
    },
  );
});
