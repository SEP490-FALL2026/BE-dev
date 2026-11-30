import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { SpendStepRecord } from '../spend/spend-step.repo';
import { GroupSpendRecordService } from './group-spend-record.service';
import type { GroupSpendReport } from './group-spend-report.service';

describe('group spend record optional metadata relay (D-26)', () => {
  it.each([false, true])('forwards optional cross-check context %s to the existing hold', async (present) => {
    const tx = {} as DbTx;
    const actor = { employeeId: 'approver' } as AuthenticatedPrincipal;
    const request = { id: 'request', organizationId: 'org', departmentId: 'department' } as AccessRequestRecord;
    const holds = { hold: jest.fn().mockResolvedValue(undefined) };
    const service = new GroupSpendRecordService(
      { record: jest.fn() } as never,
      { insertMany: jest.fn() } as never,
      { move: jest.fn() } as never,
      { resolve: jest.fn().mockResolvedValue({ request: { state: 'AWAITING_EXECUTION' } }) } as never,
      holds as never,
      { report: jest.fn() } as never,
    );
    const now = new Date('2026-11-30');
    const verdicts = [{ employeeId: 'a', decision: 'APPROVE' as const }];
    const crossCheck = { results: [], confirmations: [] };
    await service.record(tx, actor, request, {
      step: { id: 'step' } as SpendStepRecord,
      verdicts,
      checkId: 'check',
      usesReserve: false,
      reserveReason: null,
      now,
      ...(present ? { crossCheck } : {}),
    });
    expect(holds.hold).toHaveBeenCalledWith(tx, actor, request, verdicts, {
      checkId: 'check',
      now,
      ...(present ? { crossCheck } : {}),
    });
  });
  it.each([undefined, 'analysis'])('preserves the hold and state while relaying analysisId %s', async (analysisId) => {
    const tx = {} as DbTx;
    const actor = { employeeId: 'approver' } as AuthenticatedPrincipal;
    const request = { id: 'request', organizationId: 'org', departmentId: 'department' } as AccessRequestRecord;
    const decisions = { record: jest.fn().mockResolvedValue(undefined) };
    const holds = { hold: jest.fn().mockResolvedValue(undefined) };
    const reports = {
      report: jest
        .fn<ReturnType<GroupSpendReport['report']>, Parameters<GroupSpendReport['report']>>()
        .mockResolvedValue(undefined),
    };
    const service = new GroupSpendRecordService(
      decisions as never,
      { insertMany: jest.fn() } as never,
      { move: jest.fn() } as never,
      { resolve: jest.fn().mockResolvedValue({ request: { state: 'AWAITING_EXECUTION' } }) } as never,
      holds as never,
      reports as never,
    );
    const now = new Date('2026-11-30');
    const verdicts = [{ employeeId: 'a', decision: 'APPROVE' as const }];
    const input = {
      step: { id: 'step' } as SpendStepRecord,
      verdicts,
      checkId: 'check',
      usesReserve: false,
      reserveReason: null,
      now,
      ...(analysisId === undefined ? {} : { analysisId }),
    };
    await expect(service.record(tx, actor, request, input)).resolves.toEqual({ requestState: 'AWAITING_EXECUTION' });
    expect(holds.hold).toHaveBeenCalledWith(tx, actor, request, verdicts, { checkId: 'check', now });
    const recorded = reports.report.mock.calls[0][3];
    if (analysisId) expect(recorded).toHaveProperty('analysisId', 'analysis');
    else expect(recorded).not.toHaveProperty('analysisId');
    expect(holds.hold.mock.invocationCallOrder[0]).toBeLessThan(reports.report.mock.invocationCallOrder[0]);
  });
});
