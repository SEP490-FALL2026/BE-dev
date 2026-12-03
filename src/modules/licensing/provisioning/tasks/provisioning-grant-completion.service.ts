import { ProvisioningEvidenceFilesService } from '../evidence-files/provisioning-evidence-files.service';
import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { AssignmentService } from '../../assignment/assignment.service';
import { LicenseKeyAssignmentService } from '../../license-key/license-key-assignment.service';
import { GrantRequestGateHook } from '../../public/licensing.extension-points';
import { SharedPoolService } from '../../shared-pool/shared-pool.service';
import type { K1ChecklistClaim } from '../k1-checklist/provisioning-k1-checklist.policy';
import { ProvisioningK1Checklist } from '../k1-checklist/provisioning-k1-checklist.service';
import { ProvisioningK1ChecklistError, ProvisioningKeyError } from '../provisioning.errors';
import { assertKeyFits } from '../provisioning.policy';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';

interface GrantCompletionInput {
  evidence: string | null;
  licenseKeyId?: string | undefined;
  k1Checklist?: K1ChecklistClaim | undefined;
  evidenceDocumentIds?: readonly string[] | undefined;
}

/**
 * What the completion of the task of a grant writes, in the transaction that holds the task (`US-07-01`, `BR-MF1-09`): the task is
 * completed, a K4 seat is given the free key of the store the IT Admin names (the subscription, then the key, locked in that order), the day
 * the right begins is recorded (`BR-MF1-06a`), the request is told the outcome with whether the seat came from the pool, and a grant taken
 * from the pool with nothing bought records the cost it avoided once (`BR-MF1-09c`). The grant of a K1 seat is completed with its checklist
 * (`QĐ-111az`): judged and kept with the task, before the task is marked completed (a completed task is never changed again). Throws
 * ProvisioningKeyError, ProvisioningK1ChecklistError, LicenseKeyNotFoundError, LicenseKeyStateError and whatever the request gate throws. The
 * task of an extension (`EXTEND`, `BR-MF1-08d`) only completes and tells the request, which writes the record that follows the renewed one.
 */
@Injectable()
export class ProvisioningGrantCompletion {
  constructor(
    private readonly repo: ProvisioningTaskRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly gate: GrantRequestGateHook,
    private readonly sharedPool: SharedPoolService,
    private readonly assignments: AssignmentService,
    private readonly keys: LicenseKeyAssignmentService,
    private readonly checklists: ProvisioningK1Checklist,
    private readonly evidenceFiles: ProvisioningEvidenceFilesService,
  ) {}

  /**
   * An extension grants nothing and names no key or checklist: the renewal it answers for is applied by the module of requests (`BR-MF1-08d`).
   * Throws ProvisioningKeyError, ProvisioningK1ChecklistError.
   */
  private async writeExtension(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    context: { task: ProvisioningTaskRecord; requestId: string; now: Date },
    input: GrantCompletionInput,
  ): Promise<void> {
    if (input.licenseKeyId !== undefined) throw new ProvisioningKeyError('KEY_NOT_APPLICABLE');
    if (input.k1Checklist !== undefined) throw new ProvisioningK1ChecklistError('K1_CHECKLIST_NOT_ALLOWED');
    await this.repo.markCompleted(tx, context.task.id, actor.appUserId, input.evidence, context.now);
    await this.gate.get().reportExtended(tx, actor, context.requestId, context.now);
  }

  async write(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    context: { task: ProvisioningTaskRecord; now: Date; organizationId: string },
    input: GrantCompletionInput,
  ): Promise<string[]> {
    const evidenceDocumentIds = await this.evidenceFiles.attach(
      tx,
      actor,
      context.task.id,
      input.evidenceDocumentIds,
      'PROVISIONING_EVIDENCE',
      context.now,
      { required: true },
    );
    const { task, now, organizationId } = context;
    if (task.kind === 'EXTEND' && task.requestId !== null) {
      await this.writeExtension(tx, actor, { task, requestId: task.requestId, now }, input);

      return evidenceDocumentIds;
    }
    const provisioningType = await this.sharedPool.provisioningTypeOf(tx, task.assignment.planId);
    assertKeyFits(provisioningType, input.licenseKeyId);
    // A K1 grant keeps its checklist first; the evidence it stands on is the one of the checklist, or the one beside it.
    const checklist = this.checklists.planGrant({
      type: provisioningType,
      claim: input.k1Checklist,
      evidence: input.evidence,
    });
    if (checklist) await this.checklists.record(tx, task.id, checklist);
    await this.repo.markCompleted(tx, task.id, actor.appUserId, checklist?.evidence ?? input.evidence, now);

    const completedOn = await this.organizationReads.businessToday(now, tx);
    const keyMeta = await this.assignKeyForGrant(tx, actor, {
      task,
      organizationId,
      provisioningType,
      completedOn,
      licenseKeyId: input.licenseKeyId,
    });
    if (provisioningType === 'K4' && task.purchase === null && keyMeta?.licenseLotId) {
      await this.sharedPool.assertK4LotGrantable(tx, {
        planId: task.assignment.planId,
        lotId: keyMeta.licenseLotId,
        requestId: task.requestId,
        afterKeyAssigned: true,
      });
    }
    const granted = await this.assignments.recordGranted(tx, task.assignmentId, completedOn);
    await this.notifyGrantedOutcome(tx, { task, provisioningType, completedOn, granted, keyMeta });
    if (keyMeta && !keyMeta.costBorne) await this.keys.markCostBorne(tx, keyMeta.licenseKeyId);
    return evidenceDocumentIds;
  }

  private async notifyGrantedOutcome(
    tx: DbTx,
    params: {
      task: ProvisioningTaskRecord;
      provisioningType: 'K1' | 'K2' | 'K3' | 'K4' | 'K5';
      completedOn: string;
      granted: { effectiveFrom: string; expectedEndDate: string | null };
      keyMeta: { licenseKeyId: string; licenseLotId: string | null; costBorne: boolean } | null;
    },
  ): Promise<void> {
    const { task, provisioningType, completedOn, granted, keyMeta } = params;
    if (task.requestId === null) return;
    // From the pool means taken from a free seat or key: a K2 or K4 grant with nothing bought for it (`BR-MF1-09c`).
    const fromPool = (provisioningType === 'K2' || provisioningType === 'K4') && task.purchase === null;
    await this.gate.get().reportOutcome(tx, task.requestId, 'COMPLETED', task.assignment.employeeId, {
      taskId: task.id,
      fromPool,
      provisioningType,
      grantedOn: completedOn,
      assignmentId: task.assignmentId,
      effectiveFrom: granted.effectiveFrom,
      expectedEndDate: granted.expectedEndDate,
      ...(keyMeta
        ? {
            licenseLotId: keyMeta.licenseLotId,
            licenseKeyId: keyMeta.licenseKeyId,
            keyCostBorneBeforeGrant: keyMeta.costBorne,
          }
        : {}),
    });
  }

  private async assignKeyForGrant(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    params: {
      task: ProvisioningTaskRecord;
      organizationId: string;
      provisioningType: 'K1' | 'K2' | 'K3' | 'K4' | 'K5';
      completedOn: string;
      licenseKeyId: string | undefined;
    },
  ): Promise<{ licenseKeyId: string; licenseLotId: string | null; costBorne: boolean } | null> {
    if (params.licenseKeyId === undefined) return null;
    const chosenLotId =
      params.task.assignment.subscriptionId ??
      (params.provisioningType === 'K4'
        ? await this.sharedPool.chooseLine(tx, {
            planId: params.task.assignment.planId,
            provisioningType: 'K4',
            today: params.completedOn,
            requestId: params.task.requestId,
            excludeTaskId: params.task.id,
          })
        : null);

    return this.keys.assign(tx, actor, {
      organizationId: params.organizationId,
      licenseKeyId: params.licenseKeyId,
      assignmentId: params.task.assignmentId,
      subscriptionId: params.task.assignment.subscriptionId,
      licenseLotId: chosenLotId,
    });
  }
}
