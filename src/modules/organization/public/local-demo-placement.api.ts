import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { EmployeePlacementStartRepo } from '../employee/first-placement-correction/employee-placement-start.repo';
import { EmployeeRecordService } from '../employee/employee-record.service';

/** Why the first placement of a person was not moved: the demo dataset has to start from a person entered today and placed once. */
export type PlacementBackdateRefusal =
  | 'START_NOT_BEFORE_TODAY'
  | 'START_BEFORE_HIRE_DATE'
  | 'EMPLOYEE_NOT_FOUND'
  | 'NOT_ONE_PLACEMENT'
  | 'NOT_STARTING_TODAY'
  | 'NOT_CHANGED';

/**
 * Local-only move of a first placement for the demo seed CLI, declared only in `OrganizationLocalSeedFacadeModule` and loaded by the seed graph:
 * employees entered today can have a past hire date. Their historical seat-months use the department they were placed in from that date.
 */
@Injectable()
export class LocalDemoPlacementApi {
  constructor(
    private readonly employees: EmployeeRecordService,
    private readonly starts: EmployeePlacementStartRepo,
  ) {}

  /** Moves the only placement starting today to an earlier day on or after the employee's hire date. */
  async backdateFirstPlacement(
    tx: DbTx,
    input: { employeeId: string; today: BusinessDate; startsOn: BusinessDate },
  ): Promise<
    { placementId: string; previous: BusinessDate; current: BusinessDate } | { refused: PlacementBackdateRefusal }
  > {
    if (input.startsOn >= input.today) return { refused: 'START_NOT_BEFORE_TODAY' };
    await this.employees.lock(tx, input.employeeId, 'UPDATE');
    const employee = await this.employees.find(input.employeeId, tx);
    if (employee === null) return { refused: 'EMPLOYEE_NOT_FOUND' };
    if (input.startsOn < employee.hireDate) return { refused: 'START_BEFORE_HIRE_DATE' };
    const placements = await this.employees.placementsOf(tx, input.employeeId);
    if (placements.length !== 1) return { refused: 'NOT_ONE_PLACEMENT' };
    const [only] = placements;
    if (only.validFrom !== input.today) return { refused: 'NOT_STARTING_TODAY' };
    const current = input.startsOn;
    if (!(await this.starts.backdate(tx, only.id, only.validFrom, current))) return { refused: 'NOT_CHANGED' };

    return { placementId: only.id, previous: only.validFrom, current };
  }
}
