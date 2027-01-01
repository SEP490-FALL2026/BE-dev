import { Injectable } from '@nestjs/common';
import { isBusinessDate, type BusinessDate } from '../../../../core/business-date';
import { AuditApi } from '../../../audit/public/audit.api';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { AssignmentChainRepo } from '../../seat-history/assignment-chain.repo';
import { toRevocationFacts, type ProvisioningTaskRecord } from '../provisioning-task.types';
import { RevocationAftermath } from './revocation-aftermath.service';

/** Builds the same completion facts for stored revocations as the live completion handler. */
@Injectable()
export class RecordedRevocationCompletionService {
  constructor(
    private readonly aftermath: RevocationAftermath,
    private readonly chains: AssignmentChainRepo,
    private readonly audit: AuditApi,
  ) {}

  /** The date emitted by completion, including when the task names a cancelled future carry. */
  async endedDaysOf(tx: DbTx, taskIds: readonly string[]): Promise<Map<string, BusinessDate>> {
    const ended = new Map<string, BusinessDate>();
    if (taskIds.length === 0) return ended;
    const { rows } = await this.audit.pageOfResources(
      tx,
      taskIds.map((id) => ({ type: 'ProvisioningTask', id })),
      { actions: ['PROVISIONING_TASK.REVOCATION_COMPLETED'], onlySubject: null, skip: 0, take: taskIds.length },
    );
    for (const row of rows) {
      const day = row.after?.validUntil;
      if (typeof day === 'string' && isBusinessDate(day)) ended.set(row.resourceId, day);
    }
    return ended;
  }

  async factsOf(
    tx: DbTx,
    task: ProvisioningTaskRecord,
    done: Omit<Parameters<RevocationAftermath['completedOf']>[2], 'moneyChain'>,
  ) {
    const moneyChain = await this.chains.chainOf(tx, task.assignmentId);
    return {
      ...toRevocationFacts(task),
      completed: await this.aftermath.completedOf(tx, task, { ...done, moneyChain }),
    };
  }
}
