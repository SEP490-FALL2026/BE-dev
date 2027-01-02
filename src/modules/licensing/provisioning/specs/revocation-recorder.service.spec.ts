import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { OpenRevocationInput, SystemActor } from '../../public/licensing.types';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { RevocationRecorder } from '../revocation-recorder.service';

describe('RevocationRecorder.record (S13)', () => {
  const tx = {} as DbTx;
  const actor: SystemActor = { kind: 'SYSTEM', correlationId: 'corr-1' };
  const now = new Date('2026-12-31T08:00:00Z');
  const input: OpenRevocationInput = {
    assignmentId: 'asg-1',
    source: 'PLAN_SWITCH',
    decision: { decidedRole: 'SYSTEM', referenceKind: 'ACCESS_REQUEST', referenceId: 'req-1' },
    timing: { dueOn: '2027-01-04' },
  };

  function makeTask(overrides: Partial<ProvisioningTaskRecord> = {}): ProvisioningTaskRecord {
    return {
      id: 'task-1',
      kind: 'REVOKE',
      channel: 'MANUAL',
      status: 'QUEUED',
      requestId: null,
      assignmentId: 'asg-1',
      defaultResponsibleEmployeeId: 'it-1',
      claimedByAppUserId: null,
      claimedAt: null,
      completedByAppUserId: null,
      completedAt: null,
      evidence: null,
      failedByAppUserId: null,
      failedAt: null,
      failureReason: null,
      failureKind: null,
      attempts: 0,
      maxAttempts: 4,
      lastError: null,
      nextRetryAt: null,
      closedByAppUserId: null,
      closedAt: null,
      closeReason: null,
      handedOffByAppUserId: null,
      handedOffAt: null,
      handOffEvidence: null,
      revocationSource: 'RETURN',
      completion: null,
      paidThroughOn: null,
      accessState: null,
      accessCutOn: null,
      accessEvidence: null,
      completionNote: null,
      purchase: null,
      dueOn: '2026-12-31',
      notBefore: null,
      createdAt: now,
      assignment: {
        employeeId: 'emp-1',
        planId: 'plan-1',
        subscriptionId: 'sub-1',
        accountIdentifier: 'emp@acme.vn',
        validUntil: null,
        switchSourceAssignmentId: null,
      },
      ...overrides,
    };
  }

  function build(standing: { dueOn: string | null; notBefore: string | null }[]) {
    const insertedReason = {
      id: 'reason-1',
      taskId: 'task-1',
      source: 'PLAN_SWITCH',
      decidedByEmployeeId: null,
      decidedRole: 'SYSTEM',
      referenceKind: 'ACCESS_REQUEST',
      referenceId: 'req-1',
      note: null,
      dueOn: '2027-01-04',
      notBefore: null,
    };
    const reasons = {
      insert: jest.fn().mockResolvedValue(insertedReason),
      listOf: jest.fn().mockResolvedValue(
        standing.map((timing, idx) => ({
          ...insertedReason,
          id: `r-${idx}`,
          ...timing,
        })),
      ),
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const frame = { tellSuperAdmin: jest.fn().mockResolvedValue(undefined) };
    const listeners = { emit: jest.fn().mockResolvedValue(undefined) };
    const markTiming = jest.fn().mockResolvedValue(undefined);
    const tasks = { markTiming };
    const notifications = { notifyInApp: jest.fn().mockResolvedValue(undefined) };

    const recorder = new RevocationRecorder(
      reasons as never,
      audit as never,
      frame as never,
      listeners as never,
      tasks as never,
      notifications as never,
    );
    return { recorder, markTiming };
  }

  it('returns the earliest standing dueOn written to the task when the task is not COMPLETED', async () => {
    const { recorder, markTiming } = build([
      { dueOn: '2026-12-31', notBefore: null },
      { dueOn: '2027-01-04', notBefore: null },
    ]);

    const dueOn = await recorder.record(tx, actor, {
      organizationId: 'org-1',
      task: makeTask({ status: 'QUEUED', dueOn: '2026-12-31' }),
      reused: true,
      assignmentId: 'asg-1',
      source: 'PLAN_SWITCH',
      input,
      selfExecuted: false,
      timing: { dueOn: '2027-01-04', notBefore: null },
      plan: { planId: 'plan-1', applicationId: 'app-1' },
      now,
    });

    expect(markTiming).toHaveBeenCalledWith(tx, 'task-1', { dueOn: '2026-12-31', notBefore: null });
    expect(dueOn).toBe('2026-12-31');
  });

  it('returns null when no standing reason has a dueOn and the task is not COMPLETED', async () => {
    const { recorder, markTiming } = build([{ dueOn: null, notBefore: null }]);

    const dueOn = await recorder.record(tx, actor, {
      organizationId: 'org-1',
      task: makeTask({ status: 'QUEUED', dueOn: null }),
      reused: false,
      assignmentId: 'asg-1',
      source: 'ABRUPT_DEPARTURE',
      input: { ...input, source: 'ABRUPT_DEPARTURE', timing: undefined },
      selfExecuted: false,
      timing: { dueOn: null, notBefore: null },
      plan: { planId: 'plan-1', applicationId: 'app-1' },
      now,
    });

    expect(markTiming).toHaveBeenCalledWith(tx, 'task-1', { dueOn: null, notBefore: null });
    expect(dueOn).toBeNull();
  });

  it('does not update timing and returns task.dueOn when the task is already COMPLETED', async () => {
    const { recorder, markTiming } = build([
      { dueOn: '2026-12-20', notBefore: null },
      { dueOn: '2026-12-10', notBefore: null },
    ]);

    const dueOn = await recorder.record(tx, actor, {
      organizationId: 'org-1',
      task: makeTask({ status: 'COMPLETED', dueOn: '2026-12-20' }),
      reused: true,
      assignmentId: 'asg-1',
      source: 'PLAN_SWITCH',
      input,
      selfExecuted: false,
      timing: { dueOn: '2026-12-10', notBefore: null },
      plan: { planId: 'plan-1', applicationId: 'app-1' },
      now,
    });

    expect(markTiming).not.toHaveBeenCalled();
    expect(dueOn).toBe('2026-12-20');
  });
});
