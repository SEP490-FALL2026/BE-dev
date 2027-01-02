import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import { addWorkingDays } from '../../../core/working-days';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { InPlaceSwitchFacts } from '../../licensing/public/licensing.types';
import {
  AssignmentNotOpenError,
  RevocationRefusedError,
  SeatTargetNotFoundError,
} from '../../licensing/public/licensing.errors';
import { NotificationsApi } from '../../notifications/public/notifications.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';

const PLAN_SWITCH_REVOCATION_WORKING_DAYS = 2;

export interface PlanSwitchCompletedRequest {
  id: string;
  organizationId: string;
  beneficiaryEmployeeId: string;
  switchFromAssignmentId: string;
  newPlanId: string | null;
}

export interface PlanSwitchRevocationResult {
  mode: 'REVOKE_AFTER_GRANT' | 'NOTHING_TO_REVOKE' | 'NOT_REVOKED' | 'IN_PLACE';
  revocationTaskId: string | null;
  reason: string | null;
}

/**
 * After a plan-switch GRANT completes (`SPEC §3.3`), resolves the live successor of `switchFromAssignmentId`
 * and opens (or adds reason `PLAN_SWITCH` to) its revocation task with `dueOn = grantedOn + 2 working days` (Q-3, Q-8).
 */
@Injectable()
export class PlanSwitchRevocationService {
  constructor(
    private readonly licensing: LicensingApi,
    private readonly identity: IdentityAccessApi,
    private readonly parameters: OperatingParametersApi,
    private readonly audit: AuditApi,
    private readonly notifications: NotificationsApi,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  async afterGrantCompleted(
    tx: DbTx,
    request: PlanSwitchCompletedRequest,
    grantedOn: BusinessDate,
    now: Date,
    inPlaceSwitch?: InPlaceSwitchFacts,
  ): Promise<PlanSwitchRevocationResult> {
    if (inPlaceSwitch) {
      await this.recordApplied(tx, request, {
        mode: 'IN_PLACE',
        revokedAssignmentId: inPlaceSwitch.source.assignmentId,
        revocationTaskId: null,
        addedToExisting: null,
        reason: null,
      });

      return { mode: 'IN_PLACE', revocationTaskId: null, reason: null };
    }
    const liveId = await this.licensing.liveSuccessorOf(
      tx,
      request.switchFromAssignmentId,
      request.beneficiaryEmployeeId,
    );
    if (!liveId) {
      await this.recordApplied(tx, request, {
        mode: 'NOTHING_TO_REVOKE',
        revokedAssignmentId: null,
        revocationTaskId: null,
        addedToExisting: null,
        reason: null,
      });
      return { mode: 'NOTHING_TO_REVOKE', revocationTaskId: null, reason: null };
    }

    if (await this.isRoleRight(tx, request.beneficiaryEmployeeId, liveId)) {
      await this.recordApplied(tx, request, {
        mode: 'NOT_REVOKED',
        revokedAssignmentId: null,
        revocationTaskId: null,
        addedToExisting: null,
        reason: 'ROLE_RIGHT',
      });
      return { mode: 'NOT_REVOKED', revocationTaskId: null, reason: 'ROLE_RIGHT' };
    }

    const nonWorkingDates = await this.parameters.getNonWorkingDates(grantedOn, addDays(grantedOn, 14));
    const dueOn = addWorkingDays(grantedOn, PLAN_SWITCH_REVOCATION_WORKING_DAYS, nonWorkingDates);

    return this.openOrHandleRefusal(tx, request, liveId, dueOn, now);
  }

  private async openOrHandleRefusal(
    tx: DbTx,
    request: PlanSwitchCompletedRequest,
    liveId: string,
    dueOn: BusinessDate,
    now: Date,
  ): Promise<PlanSwitchRevocationResult> {
    try {
      const opened = await this.licensing.openRevocation(
        tx,
        { kind: 'SYSTEM', correlationId: `plan-switch:${request.id}` },
        {
          assignmentId: liveId,
          source: 'PLAN_SWITCH',
          decision: { decidedRole: 'SYSTEM', referenceKind: 'ACCESS_REQUEST', referenceId: request.id },
          timing: { dueOn },
          notice: { holder: true },
          now,
        },
      );
      await this.recordApplied(tx, request, {
        mode: 'REVOKE_AFTER_GRANT',
        revokedAssignmentId: liveId,
        revocationTaskId: opened.taskId,
        addedToExisting: !opened.created,
        reason: null,
      });
      await this.notifyHolder(tx, request, liveId, opened.taskId, opened.dueOn ?? dueOn);

      return { mode: 'REVOKE_AFTER_GRANT', revocationTaskId: opened.taskId, reason: null };
    } catch (error) {
      return this.handleOpenError(tx, request, liveId, error, now);
    }
  }

  private async handleOpenError(
    tx: DbTx,
    request: PlanSwitchCompletedRequest,
    liveId: string,
    error: unknown,
    now: Date,
  ): Promise<PlanSwitchRevocationResult> {
    if (error instanceof AssignmentNotOpenError) {
      await this.recordApplied(tx, request, {
        mode: 'NOTHING_TO_REVOKE',
        revokedAssignmentId: null,
        revocationTaskId: null,
        addedToExisting: null,
        reason: null,
      });
      return { mode: 'NOTHING_TO_REVOKE', revocationTaskId: null, reason: null };
    }
    const reason =
      error instanceof RevocationRefusedError
        ? error.problem
        : error instanceof SeatTargetNotFoundError
          ? 'SEAT_TARGET_NOT_FOUND'
          : null;
    if (reason === null) throw error;

    await this.recordApplied(tx, request, {
      mode: 'NOT_REVOKED',
      revokedAssignmentId: liveId,
      revocationTaskId: null,
      addedToExisting: null,
      reason,
    });
    await this.notifyItManualRevoke(tx, request, now);
    return { mode: 'NOT_REVOKED', revocationTaskId: null, reason };
  }

  private async isRoleRight(tx: DbTx, employeeId: string, assignmentId: string): Promise<boolean> {
    const approverId = await this.identity.getSpendingApproverEmployeeId(tx);
    const superAdminId = employeeId === approverId ? null : await this.identity.findUsableSuperAdminEmployeeId(tx);
    if (employeeId !== approverId && employeeId !== superAdminId) return false;
    const [chain] = await this.licensing.listRightChainsOf(tx, [assignmentId]);
    return chain !== undefined && chain.grantRequestId === null;
  }

  private async notifyHolder(
    tx: DbTx,
    request: PlanSwitchCompletedRequest,
    liveId: string,
    taskId: string,
    dueOn: BusinessDate,
  ): Promise<void> {
    const [oldSeat] = await this.licensing.findAssignmentsByIds([liveId], tx);
    if (!oldSeat || !request.newPlanId) return;
    await this.notifications.notifyInApp(tx, {
      organizationId: request.organizationId,
      recipientEmployeeId: request.beneficiaryEmployeeId,
      code: 'PLAN_SWITCH_OLD_PLAN_REVOKING',
      subject: { type: 'PROVISIONING_TASK', id: taskId },
      params: { taskId, planId: oldSeat.planId, newPlanId: request.newPlanId, dueOn },
      eventKey: `PLAN_SWITCH_OLD_PLAN_REVOKING:${request.id}`,
    });
  }

  private async notifyItManualRevoke(tx: DbTx, request: PlanSwitchCompletedRequest, now: Date): Promise<void> {
    const recipients = await this.resolveManualRevokeRecipients(tx, request.beneficiaryEmployeeId, now);
    for (const recipientEmployeeId of recipients) {
      await this.notifications.notifyInApp(tx, {
        organizationId: request.organizationId,
        recipientEmployeeId,
        code: 'PLAN_SWITCH_MANUAL_REVOKE',
        subject: { type: 'ACCESS_REQUEST', id: request.id },
        params: { requestId: request.id, employeeId: request.beneficiaryEmployeeId },
        eventKey: `PLAN_SWITCH_MANUAL_REVOKE:${request.id}:${recipientEmployeeId}`,
      });
    }
  }

  private async resolveManualRevokeRecipients(tx: DbTx, employeeId: string, now: Date): Promise<string[]> {
    const today = await this.organizationReads.businessToday(now, tx);
    const unit = (await this.organizationReads.getOwningUnits([employeeId], today, tx)).get(employeeId);
    const entry = unit
      ? (
          await this.organizationReads.itAdminsActingFor(
            [unit.departmentId],
            (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
            tx,
          )
        ).get(unit.departmentId)
      : undefined;
    const itRecipients = entry?.actors?.length ? entry.actors : entry?.defaultAssignee ? [entry.defaultAssignee] : [];
    if (itRecipients.length > 0) return [...itRecipients];
    const superAdmin = await this.identity.findUsableSuperAdminEmployeeId(tx);
    return superAdmin ? [superAdmin] : [];
  }

  private recordApplied(
    tx: DbTx,
    request: PlanSwitchCompletedRequest,
    detail: {
      mode: PlanSwitchRevocationResult['mode'];
      revokedAssignmentId: string | null;
      revocationTaskId: string | null;
      addedToExisting: boolean | null;
      reason: string | null;
    },
  ): Promise<void> {
    return this.audit.record(tx, {
      organizationId: request.organizationId,
      actorKind: 'SYSTEM',
      action: 'ACCESS_REQUEST.PLAN_SWITCH_APPLIED',
      resourceType: 'ACCESS_REQUEST',
      resourceId: request.id,
      before: null,
      after: {
        mode: detail.mode,
        switchFromAssignmentId: request.switchFromAssignmentId,
        revokedAssignmentId: detail.revokedAssignmentId,
        revocationTaskId: detail.revocationTaskId,
        addedToExisting: detail.addedToExisting,
        reason: detail.reason,
      },
      correlationId: request.id,
    });
  }
}
