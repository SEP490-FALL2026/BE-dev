import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { SystemActor } from '../../public/licensing.types';
import { RevocationService } from '../revocation.service';

describe('RevocationService.open (S13 dueOn)', () => {
  const tx = {} as DbTx;
  const actor: SystemActor = { kind: 'SYSTEM', correlationId: 'plan-switch:req-1' };
  const assignment = {
    id: 'asg-1',
    kind: 'PERSONAL',
    planId: 'plan-1',
    employeeId: 'emp-1',
    validUntil: null,
    failedAt: null,
    cancelledAt: null,
  };
  const input = {
    assignmentId: 'asg-1',
    source: 'PLAN_SWITCH',
    decision: { decidedRole: 'SYSTEM', referenceKind: 'ACCESS_REQUEST', referenceId: 'req-1' },
    timing: { dueOn: '2027-01-04' },
  };

  function makeSut(opts: {
    openingResult:
      | {
          kind: 'existing';
          result: { taskId: string; created: boolean; reasonAdded: boolean; status: string; dueOn: string | null };
        }
      | {
          kind: 'pending';
          assignment: typeof assignment;
          live: { id: string; status: string; dueOn: string | null } | null;
        };
    recordedDueOn?: string | null;
  }) {
    const opening = { lock: jest.fn().mockResolvedValue(opts.openingResult) };
    const catalog = {
      getPlanRevocationInfo: jest
        .fn()
        .mockResolvedValue([{ planId: 'plan-1', applicationId: 'app-1', provisioningType: 'K2' }]),
    };
    const frame = {
      selfExecutionMode: jest.fn().mockResolvedValue('ALLOW'),
      requireOrganizationId: jest.fn().mockResolvedValue('org-1'),
    };
    const create = jest.fn().mockResolvedValue({ id: 'new-task', status: 'QUEUED', dueOn: null });
    const factory = { create };
    const record = jest.fn().mockResolvedValue(opts.recordedDueOn ?? null);
    const recorder = { record };
    const parameters = {
      getValue: jest.fn().mockResolvedValue(5),
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set()),
    };
    const organizationReads = {
      businessToday: jest.fn().mockResolvedValue('2026-12-31'),
    };

    return {
      service: new RevocationService(
        opening as never,
        catalog as never,
        frame as never,
        factory as never,
        recorder as never,
        parameters as never,
        organizationReads as never,
      ),
      record,
      create,
    };
  }

  it('returns dueOn directly from recorder.record when creating a new task', async () => {
    const { service } = makeSut({
      openingResult: { kind: 'pending', assignment, live: null },
      recordedDueOn: '2027-01-04',
    });

    const result = await service.open(tx, actor, input);

    expect(result).toEqual({
      taskId: 'new-task',
      created: true,
      reasonAdded: false,
      status: 'QUEUED',
      dueOn: '2027-01-04',
    });
  });

  it('returns dueOn directly from recorder.record when adding a reason to a live task', async () => {
    const { service, create } = makeSut({
      openingResult: {
        kind: 'pending',
        assignment,
        live: { id: 'live-task', status: 'QUEUED', dueOn: '2026-12-31' },
      },
      recordedDueOn: '2026-12-31',
    });

    const result = await service.open(tx, actor, input);

    expect(create).not.toHaveBeenCalled();
    expect(result).toEqual({
      taskId: 'live-task',
      created: false,
      reasonAdded: true,
      status: 'QUEUED',
      dueOn: '2026-12-31',
    });
  });

  it('returns the existing result with dueOn unchanged when opening.lock short-circuits', async () => {
    const existingResult = {
      taskId: 'live-task',
      created: false,
      reasonAdded: false,
      status: 'QUEUED',
      dueOn: '2026-12-31',
    };
    const { service, record } = makeSut({
      openingResult: { kind: 'existing', result: existingResult },
    });

    const result = await service.open(tx, actor, input);

    expect(record).not.toHaveBeenCalled();
    expect(result).toEqual(existingResult);
  });
});
