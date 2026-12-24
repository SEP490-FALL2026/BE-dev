import { Injectable, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { PersonnelNotifier } from '../event-notice/personnel-notifier.service';
import { personnelSystemAuditEvent } from '../personnel-audit-event.mapper';
import { PersonnelFileHookContributions, type PersonnelFileEvent } from '../public/personnel.extension-points';
import { isHighPriority, sameFlags } from './role-duties.policy';
import { RoleDutiesRepo, type RoleDutyCase } from './role-duties.repo';
import { RoleDutiesService, type RoleView } from './role-duties.service';

type Stage = 'RECORDED' | 'DUE_CHANGED' | 'LEFT';

/**
 * Tells the Super Admin and the IT Admin which roles the person who leaves holds that someone must take over (`US-03-04` AC-11, AC-27,
 * AC-28): when the departure is recorded the audit event `OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED` names the roles once, and the snapshot of
 * the flags is written to the case for the filter of the list. When the day moves the snapshot is written again, and the event again only
 * if the roles changed. When the person has left, a Super Admin role or a workspace that still has no one to take over is told again with
 * the highest priority (the workspace will lose its owner: change the owner or use the emergency account the plan names). By its rules it
 * never holds a record, a lock or a revocation back: nothing here changes a role, a step or an account, and no password or key is read or
 * written. (A failure of the hook itself, a bug or a statement the database refuses, is not a rule: it rolls the record back like any
 * failure inside the transaction.)
 * The event is the point the notification channel takes the alert from (`g4-notification-delivery`), and the Super Admin is told in the
 * inbox in the same transaction, once for each role the person holds that nobody takes over: a department head who has a
 * successor is replaced and is not told.
 */
@Injectable()
export class RoleDutiesHook implements OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [PersonnelFileHookContributions] as const;

  constructor(
    private readonly hooks: PersonnelFileHookContributions,
    private readonly repo: RoleDutiesRepo,
    private readonly roles: RoleDutiesService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly notifier: PersonnelNotifier,
  ) {}

  onModuleInit(): void {
    this.hooks.add('personnel.role-duties', {
      onRecorded: (tx, event) => this.settle(tx, event, 'RECORDED'),
      onDueChanged: (tx, event) => this.settle(tx, event, 'DUE_CHANGED'),
      onCancelled: () => Promise.resolve(),
      onLeft: (tx, event) => this.settle(tx, event, 'LEFT'),
    });
  }

  private async settle(tx: DbTx, event: PersonnelFileEvent, stage: Stage): Promise<void> {
    if (event.fileKind !== 'OFFBOARDING') return;
    const found = await this.repo.findCase(event.fileId, tx);
    if (!found) return;
    const view = (
      await this.roles.rolesOf([{ employeeId: found.employeeId, headsDepartment: found.headSuccessor !== null }], tx)
    ).get(found.employeeId);
    if (!view) return;

    await this.repo.writeFlags(found.id, view.flags, tx);
    const tell =
      stage === 'RECORDED'
        ? view.flags.length > 0
        : stage === 'DUE_CHANGED'
          ? view.flags.length > 0 && !sameFlags(found.roleFlags, view.flags)
          : isHighPriority(view.flags);
    const organization = tell ? await this.organizationReads.getOrganization(tx) : null;
    if (!tell || !organization) return;

    await this.recordFlagged(tx, organization.id, found, view, stage, event.dueOn);
    for (const flag of view.flags) {
      if (flag === 'DEPARTMENT_HEAD' && found.headSuccessor === 'EMPLOYEE') continue;
      await this.notifier.roleHolderLeaving(tx, {
        organizationId: organization.id,
        employeeId: found.employeeId,
        departmentId: found.departmentId,
        caseId: found.id,
        roleFlag: flag,
        effectiveOn: event.dueOn,
        stage,
      });
    }
  }

  private async recordFlagged(
    tx: DbTx,
    organizationId: string,
    found: RoleDutyCase,
    view: RoleView,
    stage: Stage,
    dueOn: PersonnelFileEvent['dueOn'],
  ): Promise<void> {
    await this.audit.record(
      tx,
      personnelSystemAuditEvent(
        organizationId,
        'OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED',
        'OffboardingCase',
        found.id,
        found.id,
        null,
        {
          employeeId: found.employeeId,
          stage,
          priority: isHighPriority(view.flags) ? 'HIGH' : 'NORMAL',
          audience: ['SUPER_ADMIN', 'IT_ADMIN'],
          flags: view.flags,
          lastWorkingDay: found.lastWorkingDay,
          dueOn,
          itAdminDepartmentCodes: view.itAdminDepartmentCodes,
          departmentHeadSuccessor: found.headSuccessor,
          // At the departure: the workspace will lose its owner. Change the owner, or use the emergency account the plan names.
          workspacesLoseOwner: stage === 'LEFT' && view.workspaces.length > 0,
          emergencyAccounts: view.emergencyAccounts.map(({ workspaceId, workspaceName }) => ({
            workspaceId,
            workspaceName,
          })),
          workspaces: view.workspaces.map((duty) => ({
            planId: duty.planId,
            planName: duty.planName,
            applicationName: duty.applicationName,
            role: duty.role,
            emergencyAccountDeclared: duty.emergencyAccountDeclared,
          })),
        },
      ),
    );
  }
}
