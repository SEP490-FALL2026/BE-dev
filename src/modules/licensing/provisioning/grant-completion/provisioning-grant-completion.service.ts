import { ProvisioningEvidenceFilesService } from '../evidence-files/provisioning-evidence-files.service';
import { Injectable } from '@nestjs/common';
import { readSqlState, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AssignmentService } from '../../assignment/assignment.service';
import { LicenseKeyAssignmentService } from '../../license-key/license-key-assignment.service';
import { ProvisioningSwitchSourceChangedError } from '../../public/licensing.errors';
import { GrantRequestGateHook } from '../../public/licensing.extension-points';
import type { InPlaceSwitchFacts } from '../../public/licensing.types';
import { SharedPoolService } from '../../shared-pool/shared-pool.service';
import type { K1ChecklistClaim } from '../k1-checklist/provisioning-k1-checklist.policy';
import { ProvisioningK1Checklist } from '../k1-checklist/provisioning-k1-checklist.service';
import { ProvisioningK1ChecklistError, ProvisioningKeyError } from '../provisioning.errors';
import { assertKeyFits } from '../provisioning.policy';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { assertCompletionRoute, grantCompletionRouteOf, type GrantCompletionRoute } from '../completion-route.policy';
import { InPlaceSwitchCompletion } from './in-place-switch-completion.service';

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
    private readonly inPlace: InPlaceSwitchCompletion,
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
    input: GrantCompletionInput & { expected: GrantCompletionRoute; evidenceFilesRequired?: boolean },
  ): Promise<string[]> {
    const { task, now } = context;
    const kind = task.kind === 'EXTEND' ? 'EXTEND' : 'GRANT';
    const provisioningType =
      kind === 'EXTEND' ? null : await this.sharedPool.provisioningTypeOf(tx, task.assignment.planId);
    assertCompletionRoute(input.expected, grantCompletionRouteOf(kind, provisioningType));
    const evidenceDocumentIds = await this.evidenceFiles.attach(
      tx,
      actor,
      context.task.id,
      input.evidenceDocumentIds,
      'PROVISIONING_EVIDENCE',
      context.now,
      { required: input.evidenceFilesRequired ?? true },
    );
    if (provisioningType === null) {
      if (task.requestId === null) throw new Error('An extension task must have a request');
      await this.writeExtension(tx, actor, { task, requestId: task.requestId, now }, input);
    } else {
      await this.writeGrant(tx, actor, context, input, provisioningType);
    }
    return evidenceDocumentIds;
  }

  private async writeGrant(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    { task, now, organizationId }: { task: ProvisioningTaskRecord; now: Date; organizationId: string },
    input: GrantCompletionInput,
    provisioningType: Awaited<ReturnType<SharedPoolService['provisioningTypeOf']>>,
  ): Promise<void> {
    const source = await this.inPlace.readSource(tx, task);
    const prepared =
      source !== null ? await this.prepareInPlace(tx, actor, { task, now, organizationId, source }) : null;
    assertKeyFits(provisioningType, input.licenseKeyId);
    // A K1 grant keeps its checklist first; the evidence it stands on is the one of the checklist, or the one beside it.
    const checklist = this.checklists.planGrant({
      type: provisioningType,
      claim: input.k1Checklist,
      evidence: input.evidence,
    });
    if (checklist) await this.checklists.record(tx, task.id, checklist);
    await this.repo.markCompleted(tx, task.id, actor.appUserId, checklist?.evidence ?? input.evidence, now);

    const completedOn = prepared ? prepared.completedOn : await this.inPlace.businessToday(now, tx);
    await this.finishGrant(tx, actor, {
      task,
      organizationId,
      provisioningType,
      completedOn,
      licenseKeyId: input.licenseKeyId,
      sourceAssignmentId: source?.assignmentId ?? null,
      inPlaceSwitch: prepared?.inPlaceSwitch ?? null,
    });
  }

  private async finishGrant(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      task: ProvisioningTaskRecord;
      organizationId: string;
      provisioningType: Awaited<ReturnType<SharedPoolService['provisioningTypeOf']>>;
      completedOn: string;
      licenseKeyId: string | undefined;
      sourceAssignmentId: string | null;
      inPlaceSwitch: InPlaceSwitchFacts | null;
    },
  ): Promise<void> {
    const keyMeta = await this.assignKeyForGrant(tx, actor, {
      task: input.task,
      organizationId: input.organizationId,
      provisioningType: input.provisioningType,
      completedOn: input.completedOn,
      licenseKeyId: input.licenseKeyId,
    });
    if (input.provisioningType === 'K4' && input.task.purchase === null && keyMeta?.licenseLotId) {
      await this.sharedPool.assertK4LotGrantable(tx, {
        planId: input.task.assignment.planId,
        lotId: keyMeta.licenseLotId,
        requestId: input.task.requestId,
        afterKeyAssigned: true,
      });
    }
    const granted = await this.recordGranted(tx, input.task.assignmentId, input.completedOn, input.sourceAssignmentId);
    await this.notifyGrantedOutcome(tx, {
      task: input.task,
      provisioningType: input.provisioningType,
      completedOn: input.completedOn,
      granted,
      keyMeta,
      inPlaceSwitch: input.inPlaceSwitch,
    });
    if (keyMeta && !keyMeta.costBorne) await this.keys.markCostBorne(tx, keyMeta.licenseKeyId);
  }

  private async prepareInPlace(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      task: ProvisioningTaskRecord;
      now: Date;
      organizationId: string;
      source: NonNullable<Awaited<ReturnType<InPlaceSwitchCompletion['readSource']>>>;
    },
  ) {
    if (input.task.requestId === null) throw new Error('In-place plan switch grant task has no requestId');
    const requestId = input.task.requestId;
    const lockedRequestIds = await this.gate.get().lockForInPlaceCompletion(tx, { requestId, source: input.source });
    const prepared = await this.inPlace.prepare(tx, actor, { ...input, requestId });
    if (prepared.inPlaceSwitch !== null) {
      await this.gate.get().confirmInPlaceScope(tx, { requestId, source: input.source, lockedRequestIds });
    }

    return prepared;
  }

  private async recordGranted(tx: DbTx, assignmentId: string, completedOn: string, inPlaceSourceId: string | null) {
    try {
      return await this.assignments.recordGranted(tx, assignmentId, completedOn);
    } catch (error) {
      if (inPlaceSourceId !== null && readSqlState(error) === '23P01') {
        throw new ProvisioningSwitchSourceChangedError(inPlaceSourceId, 'SUPERSEDED');
      }
      throw error;
    }
  }

  private async notifyGrantedOutcome(
    tx: DbTx,
    params: {
      task: ProvisioningTaskRecord;
      provisioningType: 'K1' | 'K2' | 'K3' | 'K4' | 'K5';
      completedOn: string;
      granted: { effectiveFrom: string; expectedEndDate: string | null };
      keyMeta: { licenseKeyId: string; licenseLotId: string | null; costBorne: boolean } | null;
      inPlaceSwitch: InPlaceSwitchFacts | null;
    },
  ): Promise<void> {
    const { task, provisioningType, completedOn, granted, keyMeta, inPlaceSwitch } = params;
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
      ...(inPlaceSwitch ? { inPlaceSwitch } : {}),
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
