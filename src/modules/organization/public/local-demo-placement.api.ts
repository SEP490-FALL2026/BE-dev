import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { EmployeePlacementStartRepo } from '../employee/first-placement-correction/employee-placement-start.repo';
import { EmployeeRecordService } from '../employee/employee-record.service';

/** Why the first placement of a person was not moved: the demo dataset has to start from a person entered today and placed once. */
export type PlacementBackdateRefusal = 'DAYS_NOT_ONE' | 'NOT_ONE_PLACEMENT' | 'NOT_STARTING_TODAY' | 'NOT_CHANGED';

/**
 * Local-only move of a first placement for the demo seed CLI, declared only in `OrganizationLocalSeedFacadeModule` and loaded by the seed graph:
 * a person the seed enters today starts today, and a department transfer needs an effective day after the start of the current placement
 * (`EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`), so the earliest transfer is tomorrow. To show a transfer that takes effect on the day of the seed,
 * the seed moves the start of one person's only placement one day back (Owner 02/12/2026, an exception of the demo data like `lockBudgetCycle`).
 * It never touches a placement that has a successor, is not the person's only one, or does not start today.
 */
@Injectable()
export class LocalDemoPlacementApi {
  constructor(
    private readonly employees: EmployeeRecordService,
    private readonly starts: EmployeePlacementStartRepo,
  ) {}

  /**
   * Moves the start of the only placement of the employee from `today` to the day before, and says what it moved.
   * `days` is 1 and nothing else: the contract is one step, for one person of the dataset.
   */
  async backdateFirstPlacement(
    tx: DbTx,
    input: { employeeId: string; today: BusinessDate; days: number },
  ): Promise<
    { placementId: string; previous: BusinessDate; current: BusinessDate } | { refused: PlacementBackdateRefusal }
  > {
    if (input.days !== 1) return { refused: 'DAYS_NOT_ONE' };
    const placements = await this.employees.placementsOf(tx, input.employeeId);
    if (placements.length !== 1) return { refused: 'NOT_ONE_PLACEMENT' };
    const [only] = placements;
    if (only.validFrom !== input.today) return { refused: 'NOT_STARTING_TODAY' };
    const current = addDays(input.today, -1);
    if (!(await this.starts.backdate(tx, only.id, only.validFrom, current))) return { refused: 'NOT_CHANGED' };

    return { placementId: only.id, previous: only.validFrom, current };
  }
}
