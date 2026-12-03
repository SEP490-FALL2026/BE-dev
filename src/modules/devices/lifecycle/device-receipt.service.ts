import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationApi } from '../../organization/public/organization.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { byUser, devicesEvent } from '../devices-audit-event.mapper';
import { custodyOf, type DeviceCondition } from '../devices-custody.policy';
import { DeviceNotFoundError } from '../public/devices.errors';
import { RegistrationEndService } from '../registry/registration-end.service';
import { DeviceAlreadyRetiredError } from '../registry/registry.errors';
import { RegistryRepo, type RegistrationRecord } from '../registry/registry.repo';
import { DeviceReturnTaskRepo } from '../return-task/device-return-task.repo';
import { DeviceNotHeldError, DeviceVoidedError } from './lifecycle.errors';
import { DeviceEvidenceTrail } from '../evidence/device-evidence-trail.service';
import {
  normalizeSoftwareRemoval,
  requireLifecycleActor,
  requireReturnTaskActor,
  type NormalizedSoftwareRemoval,
} from './lifecycle.mapper';
import { judgeReturn, type SoftwareRemovalInput } from './lifecycle.policy';

export interface DeviceReturnInput {
  condition: DeviceCondition;
  conditionNote?: string | undefined;
  softwareRemoval: SoftwareRemovalInput;
  evidenceDocumentIds?: string[];
}

/**
 * Receives a held or awaiting-return machine back into stock, ending any open registration, completing any open
 * return task, and recording its condition.
 *
 * Lock order: machine FOR UPDATE (tier 2b), open registration FOR UPDATE, then open return task FOR UPDATE.
 */
@Injectable()
export class DeviceReceiptService {
  constructor(
    private readonly repo: RegistryRepo,
    private readonly ending: RegistrationEndService,
    private readonly returnTasks: DeviceReturnTaskRepo,
    private readonly organization: OrganizationApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly audit: DeviceEvidenceTrail,
    private readonly runner: TransactionRunner,
  ) {}

  /** Returns a held machine to stock and records its condition and software removal confirmation. */
  async returnToStock(
    actor: AuthenticatedPrincipal,
    deviceId: string,
    input: DeviceReturnInput,
    now: Date = new Date(),
  ): Promise<void> {
    const organization = await this.requireOrganization();

    await this.runner.run((tx) => this.returnInTx(tx, organization.id, actor, deviceId, input, now));
  }

  private async returnInTx(
    tx: DbTx,
    organizationId: string,
    actor: AuthenticatedPrincipal,
    deviceId: string,
    input: DeviceReturnInput,
    now: Date,
  ): Promise<void> {
    const device = await this.repo.lockDevice(tx, deviceId);
    if (!device) throw new DeviceNotFoundError();
    const open = await this.repo.lockOpenRegistration(tx, deviceId);
    const returnTask = await this.returnTasks.lockOpenByDeviceId(tx, deviceId);
    this.assertMayReturn(
      custodyOf({
        voidedAt: device.voidedAt,
        retiredAt: device.retiredAt,
        hasOpenReturnTask: returnTask !== null,
        hasOpenRegistration: open !== null,
      }),
    );

    const removal = normalizeSoftwareRemoval(input.softwareRemoval);
    const today = await this.organizationReads.businessToday(now, tx);
    const bySubstitute = await this.authorizeReturn(tx, actor, deviceId, today, open, returnTask);
    const evidenceDocumentIds = await this.audit.attach(tx, actor, deviceId, input.evidenceDocumentIds);
    if (returnTask) {
      await this.returnTasks.markReceived(tx, returnTask.id, {
        conditionOnReceipt: input.condition,
        softwareRemoval: removal.outcome,
        softwareRemovalNote: removal.note,
        handledByAppUserId: actor.appUserId,
        handledAt: now,
      });
    }

    await this.receive(tx, {
      organizationId,
      actor,
      deviceId,
      openRegistration: open,
      condition: input.condition,
      conditionNote: input.conditionNote ?? null,
      softwareRemoval: removal,
      now,
      bySubstitute,
      returnTaskId: returnTask?.id ?? null,
      recordAudit: true,
      evidenceDocumentIds,
    });

    if (returnTask) {
      await this.auditTaskCompleted(tx, organizationId, actor, returnTask.id, {
        deviceId,
        condition: input.condition,
        softwareRemoval: removal,
        bySubstitute,
        evidenceDocumentIds,
      });
    }
  }

  private async auditTaskCompleted(
    tx: DbTx,
    organizationId: string,
    actor: AuthenticatedPrincipal,
    taskId: string,
    details: {
      deviceId: string;
      condition: DeviceCondition;
      softwareRemoval: NormalizedSoftwareRemoval;
      bySubstitute: boolean;
      evidenceDocumentIds: string[];
    },
  ): Promise<void> {
    const { deviceId, condition, softwareRemoval, bySubstitute, evidenceDocumentIds } = details;
    await this.audit.record(
      tx,
      devicesEvent(byUser(actor), organizationId, 'DEVICE_RETURN_TASK.COMPLETED', 'DeviceReturnTask', taskId, null, {
        outcome: 'RECEIVED',
        deviceId,
        condition,
        softwareRemoval,
        viaDeviceReturn: true,
        evidenceDocumentIds,
        ...(bySubstitute ? { bySubstitute: true } : {}),
      }),
    );
  }

  private authorizeReturn(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    deviceId: string,
    today: string,
    open: RegistrationRecord | null,
    returnTask: { id: string; departmentId: string | null; employeeId: string } | null,
  ): Promise<boolean> {
    if (returnTask) {
      return requireReturnTaskActor(
        tx,
        { organizationReads: this.organizationReads, identity: this.identity },
        {
          actorEmployeeId: actor.employeeId,
          departmentId: returnTask.departmentId,
          taskEmployeeId: returnTask.employeeId,
          taskId: returnTask.id,
          today,
        },
      );
    }
    if (!open) return Promise.resolve(false);

    return requireLifecycleActor(
      tx,
      { organizationReads: this.organizationReads, identity: this.identity },
      {
        actorEmployeeId: actor.employeeId,
        today,
        deviceId,
        oldHolderEmployeeId: open.holderEmployeeId,
        recipientEmployeeId: null,
      },
    );
  }

  /** Shared transaction step for return-to-stock, device replacement, and return-task receipt. */
  async receive(
    tx: DbTx,
    input: {
      organizationId: string;
      actor: AuthenticatedPrincipal;
      deviceId: string;
      openRegistration: RegistrationRecord | null;
      condition: DeviceCondition;
      conditionNote: string | null;
      softwareRemoval: NormalizedSoftwareRemoval;
      now: Date;
      bySubstitute?: boolean;
      returnTaskId?: string | null;
      recordAudit?: boolean;
      evidenceDocumentIds?: string[];
    },
  ): Promise<void> {
    if (input.returnTaskId) {
      await this.organization.endUnplacedWorkDesignations(tx, {
        workKind: 'DEVICE_RETURN_TASK',
        workId: input.returnTaskId,
        endedByAppUserId: input.actor.appUserId,
        endedAt: input.now,
      });
    }
    if (input.openRegistration) {
      await this.ending.end(
        tx,
        input.openRegistration,
        { at: input.now, cause: 'RETURNED', softwareRemoval: input.softwareRemoval },
        byUser(input.actor),
      );
    }
    await this.repo.updateCondition(tx, input.deviceId, input.condition, input.conditionNote);

    if (input.recordAudit !== false) {
      await this.audit.record(
        tx,
        devicesEvent(
          byUser(input.actor),
          input.organizationId,
          'DEVICE.RETURNED',
          'ManagedDevice',
          input.deviceId,
          null,
          {
            condition: input.condition,
            conditionNote: input.conditionNote,
            endedRegistrationId: input.openRegistration?.id ?? null,
            softwareRemoval: input.softwareRemoval,
            ...(input.evidenceDocumentIds?.length ? { evidenceDocumentIds: input.evidenceDocumentIds } : {}),
            ...(input.returnTaskId ? { returnTaskId: input.returnTaskId } : {}),
            ...(input.bySubstitute ? { bySubstitute: true } : {}),
          },
        ),
      );
    }
  }

  private assertMayReturn(custody: ReturnType<typeof custodyOf>): void {
    switch (judgeReturn({ custody })) {
      case 'OK':
        return;
      case 'VOIDED':
        throw new DeviceVoidedError();
      case 'ALREADY_RETIRED':
        throw new DeviceAlreadyRetiredError();
      case 'NOT_HELD':
        throw new DeviceNotHeldError();
    }
  }

  private async requireOrganization() {
    const organization = await this.organizationReads.getOrganization();
    if (!organization) throw new Error('The register of machines was used before installation');

    return organization;
  }
}
