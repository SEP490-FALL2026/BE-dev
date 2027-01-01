import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { organizationAuditEvent } from '../../organization-audit-event.mapper';
import { OrganizationContextService } from '../../organization-context.service';
import { hireDateCorrectionProblem } from '../../public/hire-date-correction.policy';
import { EmployeeNotFoundError } from '../../public/organization.errors';
import type { MaintainedEmployeeView } from '../employee-maintenance.service';
import { EmployeeRecordService } from '../employee-record.service';
import { EmployeeRowInvalidError, EmployeeUpdateEmptyError } from '../employee.errors';
import { assertMayCorrectEmployee } from '../employee.policy';

export interface CorrectHireDateInput {
  hireDate: BusinessDate;
  reason: string;
}

/**
 * Corrects a hire date that has already passed (SPEC S12, `D31-30`), by the Super Admin alone and never on their own record.
 * Order of checks: role & self-change → existence → `UPDATE_EMPTY` → first reason of `hireDateCorrectionProblem`.
 * Does not recalculate costs, rights, or placements; `reason` is stored in Audit Trail only (never in notifications or logs).
 */
@Injectable()
export class HireDateCorrectionService {
  constructor(
    private readonly context: OrganizationContextService,
    private readonly employees: EmployeeRecordService,
    private readonly audit: AuditApi,
    private readonly notifications: NotificationsApi,
    private readonly runner: TransactionRunner,
  ) {}

  async correct(
    actor: AuthenticatedPrincipal,
    employeeId: string,
    input: CorrectHireDateInput,
  ): Promise<MaintainedEmployeeView> {
    assertMayCorrectEmployee(actor, employeeId);
    const organization = await this.context.findOrganization();
    if (!organization) throw new Error('An employee hire date was changed before installation');

    return this.runner.run((tx) => this.apply(tx, actor, organization.id, employeeId, input));
  }

  private async apply(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    organizationId: string,
    employeeId: string,
    input: CorrectHireDateInput,
  ): Promise<MaintainedEmployeeView> {
    await this.employees.lock(tx, employeeId, 'UPDATE');
    const current = await this.employees.find(employeeId, tx);
    if (!current) throw new EmployeeNotFoundError(employeeId);
    if (input.hireDate === current.hireDate) throw new EmployeeUpdateEmptyError();

    const today = await this.context.businessToday(new Date(), tx);
    const placements = await this.employees.placementsOf(tx, employeeId);
    const firstPlacedOn = placements.reduce<BusinessDate | null>(
      (earliest, placement) => (earliest === null || placement.validFrom < earliest ? placement.validFrom : earliest),
      null,
    );
    const problem = hireDateCorrectionProblem({
      current: current.hireDate,
      next: input.hireDate,
      today,
      firstPlacedOn,
      contractEndDate: current.contractEndDate ?? null,
    });
    if (problem) throw new EmployeeRowInvalidError([{ field: 'hireDate', code: problem }]);

    await this.employees.updateOfficialFields(tx, employeeId, { hireDate: input.hireDate });
    await this.audit.record(
      tx,
      organizationAuditEvent(
        actor,
        organizationId,
        'EMPLOYEE.HIRE_DATE_CORRECTED',
        'Employee',
        employeeId,
        { employeeCode: current.employeeCode, hireDate: current.hireDate },
        { hireDate: input.hireDate, reason: input.reason },
      ),
    );
    const notices = await this.employees.profileNotices(tx, {
      kind: 'UPDATED',
      organizationId,
      employeeId,
      onDate: today,
    });
    for (const notice of notices) await this.notifications.notifyInApp(tx, notice);

    return {
      id: current.id,
      employeeCode: current.employeeCode,
      fullName: current.fullName,
      workEmail: current.workEmail,
      employmentType: current.employmentType,
      hireDate: input.hireDate,
      contractEndDate: current.contractEndDate ?? null,
      jobTitle: current.jobTitle ?? null,
      status: current.status,
      workState: current.workState,
    };
  }
}
