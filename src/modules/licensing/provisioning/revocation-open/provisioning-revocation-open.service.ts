import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { EmployeeNotStartedError } from '../../../organization/public/organization.errors';
import type { ActingItAdminsResult } from '../../../organization/public/organization.types';
import { isSystemActor, type RevocationSource, type SystemActor } from '../../public/licensing.types';
import { maxAttempts as maxAttemptsFor } from '../failure.policy';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';

/** Sources whose newly opened revocation task notifies the acting IT Admins (or Super Admin fallback). */
export const REVOCATION_TASK_OPENED_SOURCES: ReadonlySet<RevocationSource> = new Set([
  'RETURN',
  'MANAGER_NOT_NEEDED',
  'GHOST_SEAT',
  'PLAN_SWITCH',
]);

/** The task a seat did not have yet: manual, queued for the IT Admin in charge of the holder's department today. */
@Injectable()
export class RevocationTaskFactory {
  constructor(
    private readonly tasks: ProvisioningTaskRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly parameters: OperatingParametersApi,
    private readonly notifications: NotificationsApi,
  ) {}

  async create(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    input: {
      organizationId: string;
      assignment: { id: string; employeeId: string };
      source: RevocationSource;
      notBefore: BusinessDate | null;
      now: Date;
    },
  ): Promise<ProvisioningTaskRecord> {
    const today = await this.organizationReads.businessToday(input.now, tx);
    const deptId = (await this.organizationReads.workDepartmentsOf([input.assignment.employeeId], today, tx)).get(
      input.assignment.employeeId,
    );
    if (deptId === undefined) {
      if (
        (await this.organizationReads.notStartedAmong([input.assignment.employeeId], today, tx)).has(
          input.assignment.employeeId,
        )
      ) {
        throw new EmployeeNotStartedError(input.assignment.employeeId);
      }
    }
    const acting = deptId
      ? (
          await this.organizationReads.itAdminsActingFor(
            [deptId],
            (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
            tx,
          )
        ).get(deptId)
      : undefined;
    const defaultResponsibleEmployeeId = acting?.defaultAssignee ?? null;
    // The most tries are fixed here, as for a grant: a parameter changed later reaches only the tasks made after it.
    const maxAttempts = maxAttemptsFor(Number(await this.parameters.getValue('PROVISIONING_RETRY_COUNT', tx)));

    const task = await this.tasks.insertRevocation(tx, {
      organizationId: input.organizationId,
      assignmentId: input.assignment.id,
      source: input.source,
      defaultResponsibleEmployeeId,
      creator: isSystemActor(actor) ? { system: true } : { appUserId: actor.appUserId },
      maxAttempts,
    });
    if (deptId === undefined) {
      await this.notifyIfNeverPlaced(tx, input.organizationId, task, input.assignment.employeeId);
    } else if (REVOCATION_TASK_OPENED_SOURCES.has(input.source)) {
      await this.tellNewRevocationTask(tx, actor, task, {
        organizationId: input.organizationId,
        employeeId: input.assignment.employeeId,
        deptId,
        acting,
        source: input.source,
        notBefore: input.notBefore,
      });
    }

    return task;
  }

  private async tellNewRevocationTask(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    task: ProvisioningTaskRecord,
    facts: {
      organizationId: string;
      employeeId: string;
      deptId: string;
      acting: ActingItAdminsResult | undefined;
      source: RevocationSource;
      notBefore: BusinessDate | null;
    },
  ): Promise<void> {
    const hasIt = (facts.acting?.actors.length ?? 0) > 0;
    const audience = hasIt ? 'IT_ADMIN' : 'SUPER_ADMIN';
    // Decide Super Admin fallback from acting IT Admins BEFORE excluding the acting employee (QĐ-118d/e/g).
    const candidates: readonly (string | null)[] = hasIt
      ? (facts.acting?.actors ?? [])
      : [await this.identity.findUsableSuperAdminEmployeeId(tx)];
    const actorEmployeeId = isSystemActor(actor) ? null : actor.employeeId;
    const recipients = candidates.filter((id): id is string => id !== null && id !== actorEmployeeId);

    for (const recipientEmployeeId of recipients) {
      await this.notifications.notifyInApp(tx, {
        organizationId: facts.organizationId,
        recipientEmployeeId,
        code: 'REVOCATION_TASK_OPENED',
        subject: { type: 'PROVISIONING_TASK', id: task.id },
        params: {
          taskId: task.id,
          employeeId: facts.employeeId,
          planId: task.assignment.planId,
          departmentId: facts.deptId,
          source: facts.source,
          notBefore: facts.notBefore,
          audience,
        },
        eventKey: `REVOCATION_TASK_OPENED:${task.id}`,
      });
    }
  }

  private async notifyIfNeverPlaced(
    tx: DbTx,
    organizationId: string,
    task: ProvisioningTaskRecord,
    employeeId: string,
  ): Promise<void> {
    const unplaced = await this.organizationReads.unplacedAmong([employeeId], tx);
    if (!unplaced.has(employeeId)) return;
    const superAdmin = await this.identity.findUsableSuperAdminEmployeeId(tx);
    if (superAdmin === null) return;

    await this.notifications.notifyInApp(tx, {
      organizationId,
      recipientEmployeeId: superAdmin,
      code: 'UNPLACED_WORK_WAITING',
      subject: null,
      params: { workKind: 'PROVISIONING_TASK', workId: task.id, employeeId, planId: task.assignment.planId },
      eventKey: `unplacedWork:PROVISIONING_TASK:${task.id}`,
    });
  }
}
