import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { AssignmentEndService } from '../../assignment/assignment-end.service';
import type {
  AssignmentRecord,
  OpenedRevocation,
  OpenRevocationInput,
  RevocationSource,
} from '../../public/licensing.types';
import { ProvisioningTaskReasonRepo } from '../provisioning-task-reason.repo';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { RevocationReadRepo } from '../revocation-read.repo';

type RevocationOpening =
  | { kind: 'existing'; result: OpenedRevocation }
  | { kind: 'pending'; assignment: AssignmentRecord; live: ProvisioningTaskRecord | null };

/** Locks the task and assignment in the order used when opening or working a revocation. */
@Injectable()
export class RevocationOpeningQuery {
  constructor(
    private readonly tasks: ProvisioningTaskRepo,
    private readonly reasons: ProvisioningTaskReasonRepo,
    private readonly ending: AssignmentEndService,
    private readonly queries: RevocationReadRepo,
  ) {}

  async lock(tx: DbTx, source: RevocationSource, input: OpenRevocationInput): Promise<RevocationOpening> {
    const referenceId = input.decision.referenceId ?? null;
    let live = await this.tasks.lockLiveRevocation(tx, input.assignmentId);
    const assignment = await this.ending.lock(tx, input.assignmentId);
    live ??= await this.tasks.lockLiveRevocation(tx, input.assignmentId);

    if (live && (await this.reasons.find(tx, live.id, source, referenceId))) {
      return {
        kind: 'existing',
        result: { taskId: live.id, created: false, reasonAdded: false, status: live.status, dueOn: live.dueOn },
      };
    }
    if (!live && input.noReopenAfterFailure) {
      const failed = await this.queries.findClosedFailedRevocationFor(tx, input.assignmentId, source, referenceId);
      const cutoff = input.reopenFailedClosedUntil;
      const canReopen = cutoff != null && failed?.closedAt != null && failed.closedAt <= cutoff;
      if (failed && !canReopen) {
        return {
          kind: 'existing',
          result: {
            taskId: failed.id,
            created: false,
            reasonAdded: false,
            status: 'CLOSED_FAILED',
            dueOn: failed.dueOn,
          },
        };
      }
    }
    return { kind: 'pending', assignment, live };
  }
}
