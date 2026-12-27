import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { toRevocationFacts, type ProvisioningTaskRecord } from '../provisioning-task.types';
import { RevocationAftermath } from './revocation-aftermath.service';

/** Builds the same completion facts for stored revocations as the live completion handler. */
@Injectable()
export class RecordedRevocationCompletionService {
  constructor(private readonly aftermath: RevocationAftermath) {}

  async factsOf(tx: DbTx, task: ProvisioningTaskRecord, done: Parameters<RevocationAftermath['completedOf']>[2]) {
    return { ...toRevocationFacts(task), completed: await this.aftermath.completedOf(tx, task, done) };
  }
}
