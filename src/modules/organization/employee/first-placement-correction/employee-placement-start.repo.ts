import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';

/** The one write of `LocalDemoPlacementApi`: the first day of a placement of the demo dataset, moved back (all the SQL of it). */
@Injectable()
export class EmployeePlacementStartRepo {
  /**
   * Moves the first day of a placement from `from` to `to`. The guard `valid_from = from` makes the write a no-op for a placement that is not as the caller
   * read it, and the trigger of the history refuses it for a placement that has been told to the organization. Returns whether a row changed.
   */
  async backdate(tx: DbTx, placementId: string, from: BusinessDate, to: BusinessDate): Promise<boolean> {
    const changed = await tx.$executeRaw`
      UPDATE employee_placements SET valid_from = ${to}::date
       WHERE id = ${placementId}::uuid AND valid_from = ${from}::date`;

    return changed === 1;
  }
}
