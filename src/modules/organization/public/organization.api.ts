import { Injectable } from '@nestjs/common';
import { BusinessDate, businessDateAt } from '../../../core/business-date';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import { DepartmentRecordService } from '../department/department-record.service';
import { EmployeeRecordService } from '../employee/employee-record.service';
import { OrganizationRepo } from '../organization.repo';
import { UnplacedWorkDesignationRepo } from '../unplaced-work-designation/unplaced-work-designation.repo';
import {
  CreateDepartmentInput,
  CreateEmployeeWithPlacementInput,
  CreateOrganizationInput,
  OfficialFieldsPatch,
  OrganizationRecord,
  UnplacedWorkKind,
} from './organization.types';

/**
 * Public writes and locks for organization records. Other modules use it in their own transaction.
 * Reads use `OrganizationReadApi`.
 */
@Injectable()
export class OrganizationApi {
  constructor(
    private readonly repo: OrganizationRepo,
    private readonly departments: DepartmentRecordService,
    private readonly employees: EmployeeRecordService,
    private readonly unplacedWorkDesignations: UnplacedWorkDesignationRepo,
  ) {}

  createOrganization(tx: DbTx, input: CreateOrganizationInput): Promise<OrganizationRecord> {
    return this.repo.createOrganization(tx, input);
  }

  /** The installation's department takes effect today in the calendar of the organization, named here and not left to the database clock. */
  async createDepartment(tx: DbTx, input: CreateDepartmentInput): Promise<{ id: string }> {
    const organization = await this.repo.findOrganization(tx);
    const effectiveFrom = organization ? businessDateAt(new Date(), organization.timeZone) : undefined;

    return this.departments.createForInstallation(tx, { effectiveFrom, ...input });
  }

  /** The only way to create an employee: Employee and its first placement, in the caller's transaction. */
  createEmployeeWithPlacement(tx: DbTx, input: CreateEmployeeWithPlacementInput): Promise<{ id: string }> {
    return this.employees.createWithPlacement(tx, input);
  }

  lockEmployeeForUpdate(tx: DbTx, employeeId: string): Promise<void> {
    return this.employees.lock(tx, employeeId, 'UPDATE');
  }

  cancelScheduledFirstPlacement(tx: DbTx, placementId: string): Promise<void> {
    return this.employees.cancelScheduledFirstPlacement(tx, placementId);
  }

  restoreFirstPlacement(
    tx: DbTx,
    input: {
      placementId: string;
      organizationId: string;
      employeeId: string;
      departmentId: string;
      validFrom: BusinessDate;
    },
  ): Promise<void> {
    return this.employees.restoreFirstPlacement(tx, input);
  }

  /** Corrects the official fields of an employee whose row the caller holds `FOR UPDATE` (`US-02-02` AC-19). */
  updateEmployeeOfficialFields(tx: DbTx, employeeId: string, patch: OfficialFieldsPatch): Promise<void> {
    return this.employees.updateOfficialFields(tx, employeeId, patch);
  }

  /** Closes any active unplaced-work IT Admin designation when the owning work closes. */
  endUnplacedWorkDesignations(
    tx: DbTx,
    input: {
      workKind: UnplacedWorkKind;
      workId: string;
      employeeId?: string;
      endedByAppUserId?: string | null;
      endedAt?: Date;
    },
  ): Promise<number> {
    return this.unplacedWorkDesignations.endActiveByWork(tx, input);
  }
}
