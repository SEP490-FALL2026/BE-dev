import { Injectable } from '@nestjs/common';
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
  ) {}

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
