import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

@Injectable()
export class SharedPoolPendingRepo {
  async subscriptionIdsOfOpenGrants(tx: DbTx, planId: string): Promise<(string | null)[]> {
    const tasks = await tx.provisioningTask.findMany({
      where: { kind: 'GRANT', status: { in: ['QUEUED', 'IN_PROGRESS'] }, assignment: { planId } },
      select: { assignment: { select: { subscriptionId: true } } },
    });
    return tasks.map(({ assignment }) => assignment.subscriptionId);
  }
}
