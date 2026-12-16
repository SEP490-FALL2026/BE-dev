import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { isWorkingDay } from '../../../../core/working-days';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../../audit/public/audit.api';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { licensingAuditEvent } from '../../licensing-audit-event.mapper';
import { GhostSeatRevocationOverdueRepo } from './ghost-seat-revocation-overdue.repo';
import { overdueRecipientsOf } from './revocation-overdue-recipient.policy';

const PAGE = 200;
type OverdueTask = Awaited<ReturnType<GhostSeatRevocationOverdueRepo['page']>>[number];
type OverdueCode = 'GHOST_SEAT_REVOCATION_OVERDUE' | 'REVOCATION_TASK_OVERDUE';

/** Reminds IT about late revocation tasks across sources, with departures handled by the departure case reminder. */
@Injectable()
export class GhostSeatRevocationOverdueService {
  constructor(
    private readonly repo: GhostSeatRevocationOverdueRepo,
    private readonly runner: TransactionRunner,
    private readonly catalog: CatalogApi,
    private readonly access: IdentityAccessApi,
    private readonly notifications: NotificationsApi,
    private readonly parameters: OperatingParametersApi,
    private readonly organization: OrganizationReadApi,
    private readonly audit: AuditApi,
  ) {}

  async noticeOverdue(now: Date = new Date()): Promise<number> {
    const organization = await this.organization.getOrganization();
    if (!organization) return 0;
    const today = await this.organization.businessToday(now);
    if (!isWorkingDay(today, await this.parameters.getNonWorkingDates(today, today))) return 0;
    const usable = new Set(await this.access.findAllUsableItAdminEmployeeIds());
    if (usable.size === 0) return 0;

    let told = 0;
    let afterId: string | null = null;
    for (;;) {
      const page = await this.repo.page(organization.id, today, afterId, PAGE);
      if (page.length === 0) return told;
      told += await this.tellPage(organization.id, today, page, usable);
      if (page.length < PAGE) return told;
      afterId = page[page.length - 1].id;
    }
  }

  private async tellPage(
    organizationId: string,
    today: BusinessDate,
    tasks: readonly OverdueTask[],
    usableItAdmins: ReadonlySet<string>,
  ): Promise<number> {
    const plans = await this.catalog.getPlanSummaries([...new Set(tasks.map((task) => task.assignment.planId))]);
    const applications = new Map(plans.map((plan) => [plan.planId, plan.applicationId]));
    const claimers = await this.access.employeeIdsOfAccounts([
      ...new Set(tasks.flatMap((task) => task.claimedByAppUserId ?? [])),
    ]);
    const departments = await this.organization.workDepartmentsOf(
      [...new Set(tasks.map((task) => task.assignment.employeeId))],
      today,
    );
    const acting = await this.organization.itAdminsActingFor([...new Set(departments.values())], (ids) =>
      Promise.resolve(new Set(ids.filter((id) => usableItAdmins.has(id)))),
    );
    let told = 0;
    for (const task of tasks) {
      const applicationId = applications.get(task.assignment.planId);
      if (!applicationId || task.dueOn === null) continue;
      const departmentId = departments.get(task.assignment.employeeId);
      const responsibleEmployeeId = departmentId ? (acting.get(departmentId)?.defaultAssignee ?? null) : null;
      const recipients = overdueRecipientsOf({
        claimerEmployeeId: task.claimedByAppUserId ? (claimers.get(task.claimedByAppUserId) ?? null) : null,
        responsibleEmployeeId,
        usableItAdmins,
      });
      const params = {
        taskId: task.id,
        assignmentId: task.assignmentId,
        employeeId: task.assignment.employeeId,
        applicationId,
        dueOn: task.dueOn,
      };
      const code = task.hasOverdueGhostSeat ? 'GHOST_SEAT_REVOCATION_OVERDUE' : 'REVOCATION_TASK_OVERDUE';
      if (await this.tell(organizationId, today, recipients, params, code)) told += 1;
    }
    return told;
  }

  private async tell(
    organizationId: string,
    today: BusinessDate,
    recipients: readonly string[],
    params: {
      taskId: string;
      assignmentId: string;
      employeeId: string;
      applicationId: string;
      dueOn: BusinessDate;
    },
    code: OverdueCode,
  ): Promise<boolean> {
    return this.runner.run(async (tx) => {
      const eventKey = `GHOST_SEAT_REVOCATION_OVERDUE:${params.taskId}:${today}`;
      let written = false;
      for (const recipientEmployeeId of recipients) {
        const created = await this.notifications.notifyInApp(tx, {
          organizationId,
          recipientEmployeeId,
          code,
          subject: { type: 'PROVISIONING_TASK', id: params.taskId },
          params,
          eventKey,
        });
        if (created) written = true;
      }
      if (written) {
        await this.audit.record(
          tx,
          licensingAuditEvent(
            { kind: 'SYSTEM', correlationId: eventKey },
            organizationId,
            'PROVISIONING_TASK.REVOCATION_OVERDUE',
            'ProvisioningTask',
            params.taskId,
            null,
            { ...params, code, day: today },
          ),
        );
      }
      return written;
    });
  }
}
