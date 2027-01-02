import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AssignmentEndService } from '../../assignment/assignment-end.service';
import type { OpenRevocationInput } from '../../public/licensing.types';
import type { ProvisioningTaskReasonRepo } from '../provisioning-task-reason.repo';
import type { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { RevocationReadRepo } from '../revocation-read.repo';
import { RevocationOpeningQuery } from './provisioning-revocation-opening-query.service';

describe('RevocationOpeningQuery.lock', () => {
  const tx = {} as DbTx;
  const input: OpenRevocationInput = {
    assignmentId: 'assignment-1',
    source: 'ROLE_ENDED',
    decision: {
      decidedByEmployeeId: null,
      decidedRole: 'SYSTEM',
      referenceKind: 'ROLE_RIGHT',
      referenceId: 'assignment-1',
    },
    noReopenAfterFailure: true,
  };
  const assignment = { id: input.assignmentId };
  const closedAt = new Date('2026-12-20T05:00:00.000Z');
  const before = new Date(closedAt.getTime() - 1);
  const after = new Date(closedAt.getTime() + 1);
  const liveDeparture = { id: 'departure-task', status: 'QUEUED', revocationSource: 'DEPARTURE', dueOn: '2026-12-31' };

  function opening(
    live: typeof liveDeparture | null = null,
    opts?: { reasonFound?: boolean; closedDueOn?: string | null },
  ) {
    return new RevocationOpeningQuery(
      { lockLiveRevocation: jest.fn().mockResolvedValue(live) } as unknown as ProvisioningTaskRepo,
      {
        find: jest.fn().mockResolvedValue(opts?.reasonFound ? { id: 'reason-1' } : null),
      } as unknown as ProvisioningTaskReasonRepo,
      { lock: jest.fn().mockResolvedValue(assignment) } as unknown as AssignmentEndService,
      {
        findClosedFailedRevocationFor: jest
          .fn()
          .mockResolvedValue({ id: 'closed-task', closedAt, dueOn: opts?.closedDueOn ?? null }),
      } as unknown as RevocationReadRepo,
    );
  }

  // SPEC S13: OpenedRevocation includes dueOn.
  const existing = {
    kind: 'existing',
    result: { taskId: 'closed-task', created: false, reasonAdded: false, status: 'CLOSED_FAILED', dueOn: null },
  };
  const pending = { kind: 'pending', assignment, live: null };

  it.each([
    { label: 'absent', cutoff: undefined, expected: existing },
    { label: 'null', cutoff: null, expected: existing },
    { label: 'one millisecond before closure', cutoff: before, expected: existing },
    { label: 'equal to closure', cutoff: closedAt, expected: pending },
    { label: 'one millisecond after closure', cutoff: after, expected: pending },
  ])('VD-29e handles a cutoff $label', async ({ cutoff, expected }) => {
    const request = cutoff === undefined ? input : { ...input, reopenFailedClosedUntil: cutoff };
    expect(await opening().lock(tx, 'ROLE_ENDED', request)).toEqual(expected);
  });

  it('VD-29f returns the live departure task even when the old closure would prevent reopening', async () => {
    const request = { ...input, reopenFailedClosedUntil: before };
    expect(await opening(liveDeparture).lock(tx, 'ROLE_ENDED', request)).toEqual({
      kind: 'pending',
      assignment,
      live: liveDeparture,
    });
  });

  it('S13 returns live.dueOn when the same source and reference already exist on the live task', async () => {
    expect(await opening(liveDeparture, { reasonFound: true }).lock(tx, 'ROLE_ENDED', input)).toEqual({
      kind: 'existing',
      result: {
        taskId: 'departure-task',
        created: false,
        reasonAdded: false,
        status: 'QUEUED',
        dueOn: '2026-12-31',
      },
    });
  });

  it('S13 returns failed.dueOn when a CLOSED_FAILED task blocks reopening', async () => {
    expect(await opening(null, { closedDueOn: '2026-12-25' }).lock(tx, 'ROLE_ENDED', input)).toEqual({
      kind: 'existing',
      result: {
        taskId: 'closed-task',
        created: false,
        reasonAdded: false,
        status: 'CLOSED_FAILED',
        dueOn: '2026-12-25',
      },
    });
  });
});
