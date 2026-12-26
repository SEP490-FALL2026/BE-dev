import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { DepartureReminderHook } from '../../public/licensing.extension-points';
import type { OverdueRevocationTask } from './ghost-seat-revocation-overdue.repo';
import { overdueRecipientsOf } from './revocation-overdue-recipient.policy';

@Injectable()
export class RevocationOverduePeopleService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly access: IdentityAccessApi,
    private readonly organization: OrganizationReadApi,
    private readonly departures: DepartureReminderHook,
  ) {}

  async pageRecipients(
    today: BusinessDate,
    tasks: readonly OverdueRevocationTask[],
    usableItAdmins: ReadonlySet<string>,
  ): Promise<Map<string, { applicationId: string; recipients: string[] }>> {
    const ghostDepartures = [
      ...new Set(tasks.flatMap((task) => (task.hasGhostSeatDeparture ? [task.assignment.employeeId] : []))),
    ];
    const reminded = ghostDepartures.length
      ? await this.departures.get().remindedByCase(ghostDepartures, today)
      : new Set<string>();
    const toTell = tasks.filter((task) => !task.hasGhostSeatDeparture || !reminded.has(task.assignment.employeeId));
    if (toTell.length === 0) return new Map();

    const plans = await this.catalog.getPlanSummaries([...new Set(toTell.map((task) => task.assignment.planId))]);
    const applications = new Map(plans.map((plan) => [plan.planId, plan.applicationId]));
    const claimers = await this.access.employeeIdsOfAccounts([
      ...new Set(toTell.flatMap((task) => task.claimedByAppUserId ?? [])),
    ]);
    const departments = await this.organization.workDepartmentsOf(
      [...new Set(toTell.map((task) => task.assignment.employeeId))],
      today,
    );
    const acting = await this.organization.itAdminsActingFor([...new Set(departments.values())], (ids) =>
      Promise.resolve(new Set(ids.filter((id) => usableItAdmins.has(id)))),
    );
    const results = new Map<string, { applicationId: string; recipients: string[] }>();
    for (const task of toTell) {
      const applicationId = applications.get(task.assignment.planId);
      if (!applicationId) continue;
      const departmentId = departments.get(task.assignment.employeeId);
      const responsibleEmployeeId = departmentId ? (acting.get(departmentId)?.defaultAssignee ?? null) : null;
      const recipients = overdueRecipientsOf({
        claimerEmployeeId: task.claimedByAppUserId ? (claimers.get(task.claimedByAppUserId) ?? null) : null,
        responsibleEmployeeId,
        usableItAdmins,
      });
      results.set(task.id, { applicationId, recipients });
    }
    return results;
  }
}
