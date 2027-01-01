import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { SaasIssueError } from '../saas-issue.errors';
import { assigneeOf } from '../saas-issue.policy';
import type { SaasIssueRecord } from '../saas-issue.repo';

/**
 * Resolves who currently acts for the reporter's work department on a SaaS issue report (`QĐ-118d`, `D29-20`).
 */
@Injectable()
export class SaasIssueActingService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  /** Checks that `actor` is currently in charge of or substituting for the reporter's department. Does not require an assigned issue. */
  async requireActing(
    tx: DbTx | undefined,
    actor: AuthenticatedPrincipal,
    issue: SaasIssueRecord,
    today: BusinessDate,
  ): Promise<{ bySubstitute: boolean; onBehalfOf: string | null }> {
    const acting = await this.actingForReporter(tx, issue.reporterEmployeeId, today);
    if (!acting || !acting.actors.includes(actor.employeeId)) throw new SaasIssueError('NOT_IN_CHARGE');

    const bySubstitute = acting.substitute === actor.employeeId;
    const onBehalfOf = bySubstitute
      ? (acting.inCharge ??
        (issue.assignedItAdminEmployeeId !== actor.employeeId ? issue.assignedItAdminEmployeeId : null))
      : actor.employeeId === issue.assignedItAdminEmployeeId
        ? null
        : issue.assignedItAdminEmployeeId;

    return { bySubstitute, onBehalfOf };
  }

  /** Resolves the reporter's department and default assignee (substitute over usable in-charge). */
  async assigneeOf(
    tx: DbTx,
    reporterEmployeeId: string,
    today: BusinessDate,
  ): Promise<{ departmentId: string | null; assignee: { employeeId: string; byFallback: boolean } | null }> {
    const departmentId =
      (await this.organizationReads.workDepartmentsOf([reporterEmployeeId], today, tx)).get(reporterEmployeeId) ?? null;
    if (departmentId === null) return { departmentId: null, assignee: null };

    const acting = (
      await this.organizationReads.itAdminsActingFor(
        [departmentId],
        (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
        tx,
      )
    ).get(departmentId);

    return {
      departmentId,
      assignee: acting ? assigneeOf({ inCharge: acting.inCharge, substitute: acting.substitute }) : null,
    };
  }

  superAdminId(tx: DbTx): Promise<string | null> {
    return this.identity.findUsableSuperAdminEmployeeId(tx);
  }

  /**
   * Who represents the IT side for a reporter's message, reply, or reopen (SPEC M4 rule 3):
   * substitute (unless they are the reporter), else in-charge, else substitute, else assigned IT Admin.
   * May return the reporter's own id; the notifier skips self-notifications.
   */
  async itSideOf(tx: DbTx, issue: SaasIssueRecord, today: BusinessDate): Promise<string | null> {
    const acting = await this.actingForReporter(tx, issue.reporterEmployeeId, today);
    const inCharge = acting?.inCharge ?? null;
    const substitute = acting?.substitute ?? null;

    return substitute !== null && substitute !== issue.reporterEmployeeId
      ? substitute
      : (inCharge ?? substitute ?? issue.assignedItAdminEmployeeId);
  }

  private async actingForReporter(tx: DbTx | undefined, reporterEmployeeId: string, today: BusinessDate) {
    const departmentId =
      (await this.organizationReads.workDepartmentsOf([reporterEmployeeId], today, tx)).get(reporterEmployeeId) ?? null;
    if (departmentId === null) return null;

    return (
      (
        await this.organizationReads.itAdminsActingFor(
          [departmentId],
          (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
          tx,
        )
      ).get(departmentId) ?? null
    );
  }
}
