import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import type { SeatTarget } from '../../../catalog/public/catalog.types';
import { SeatLedgerApi } from '../../../catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { AssignmentEndService } from '../../assignment/assignment-end.service';
import { AssignmentRepo } from '../../assignment/assignment.repo';
import {
  AssignmentNotFoundError,
  ProvisioningSwitchSourceBusyError,
  ProvisioningSwitchSourceChangedError,
} from '../../public/licensing.errors';
import type { AssignmentRecord, InPlaceSwitchFacts, RightChain } from '../../public/licensing.types';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { RevocationViewService } from '../revocation-view.service';

/**
 * In-place plan switch completion helper (`SPEC-S 2.0 §5.2, §5.7`): reads the source chain without locking,
 * then acquires locks in strict tier order (6 -> 6c -> 7 -> 8), validates the 6 source-state cases under lock,
 * ends the source assignment `L` at `completedOn` in case (i), and records the durable trace row.
 */
@Injectable()
export class InPlaceSwitchCompletion {
  constructor(
    private readonly assignments: AssignmentRepo,
    private readonly assignmentEnd: AssignmentEndService,
    private readonly revocationView: RevocationViewService,
    private readonly tasks: ProvisioningTaskRepo,
    private readonly seatLedger: SeatLedgerApi,
    private readonly catalog: CatalogApi,
    private readonly periods: SubscriptionPeriodApi,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  businessToday(now: Date, tx: DbTx): Promise<BusinessDate> {
    return this.organizationReads.businessToday(now, tx);
  }

  async readSource(tx: DbTx, task: ProvisioningTaskRecord): Promise<RightChain | null> {
    const sourceId = task.assignment.switchSourceAssignmentId;
    if (task.kind !== 'GRANT' || sourceId === null) return null;
    const [chain] = await this.revocationView.rightChainsOf(tx, [sourceId]);
    if (!chain || chain.assignmentId !== sourceId || !chain.chainAssignmentIds.includes(sourceId)) {
      throw new AssignmentNotFoundError();
    }

    return chain;
  }

  async prepare(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      task: ProvisioningTaskRecord;
      now: Date;
      organizationId: string;
      source: RightChain;
      requestId: string;
    },
  ): Promise<{ completedOn: BusinessDate; inPlaceSwitch: InPlaceSwitchFacts | null }> {
    const completedOn = await this.organizationReads.businessToday(input.now, tx);
    const { lockedL, lockedN, subscriptionId, targetN } = await this.lockResources(
      tx,
      input.task,
      input.source,
      completedOn,
    );

    await this.assertSubscriptionAndSourceStillValid(tx, { subscriptionId, targetN, lockedL });

    const successorId = await this.revocationView.liveSuccessorOf(tx, lockedL.id, lockedN.employeeId);
    if (lockedL.validUntil === null && successorId === lockedL.id) {
      return this.completeInPlaceCase(tx, actor, { ...input, completedOn, lockedL, lockedN });
    }
    if (lockedL.validUntil !== null && lockedL.validUntil <= completedOn && successorId === null) {
      return { completedOn, inPlaceSwitch: null };
    }
    const reason = successorId !== null && successorId !== lockedL.id ? 'CARRIED' : 'ENDS_LATER';
    throw new ProvisioningSwitchSourceChangedError(lockedL.id, reason);
  }

  private async lockResources(
    tx: DbTx,
    task: ProvisioningTaskRecord,
    source: RightChain,
    completedOn: BusinessDate,
  ): Promise<{
    lockedL: AssignmentRecord;
    lockedN: AssignmentRecord;
    subscriptionId: string;
    targetN: SeatTarget;
  }> {
    const sourceProbe = await this.assignments.find(source.assignmentId, tx);
    if (!sourceProbe) throw new AssignmentNotFoundError();
    const subscriptionId = task.assignment.subscriptionId;
    if (!subscriptionId || sourceProbe.subscriptionId !== subscriptionId) {
      throw new Error('In-place plan switch source and target subscriptions do not match');
    }
    const ctxL = await this.seatLedger.findLineWithPeriodByPlan(subscriptionId, sourceProbe.planId, tx);
    const ctxN = await this.seatLedger.findLineWithPeriodByPlan(subscriptionId, task.assignment.planId, tx);
    if (!ctxL || !ctxN) throw new Error('In-place plan switch subscription lines not found');
    await this.seatLedger.lockPeriodsAndLines(tx, [subscriptionId], [...new Set([ctxL.line.id, ctxN.line.id])]);

    const lockedByPlan = await this.lockPlansInOrder(
      tx,
      subscriptionId,
      [sourceProbe.planId, task.assignment.planId],
      completedOn,
    );
    const { lockedL, lockedN } = await this.lockAssignmentsInOrder(tx, sourceProbe.id, task.assignmentId);

    return { lockedL, lockedN, subscriptionId, targetN: lockedByPlan.get(task.assignment.planId)! };
  }

  private async lockPlansInOrder(
    tx: DbTx,
    subscriptionId: string,
    planIds: readonly string[],
    servingOn: BusinessDate,
  ): Promise<Map<string, SeatTarget>> {
    const lockedByPlan = new Map<string, SeatTarget>();
    for (const planId of [...new Set(planIds)].sort()) {
      const locked = await this.catalog.lockSeatTarget(tx, { subscriptionId, planId, servingOn });
      if (!locked || locked.planId !== planId) {
        throw new Error(`In-place plan switch seat target not found for plan ${planId}`);
      }
      lockedByPlan.set(planId, locked);
    }

    return lockedByPlan;
  }

  private async lockAssignmentsInOrder(
    tx: DbTx,
    sourceId: string,
    newId: string,
  ): Promise<{ lockedL: AssignmentRecord; lockedN: AssignmentRecord }> {
    const [firstId, secondId] = [sourceId, newId].sort();
    const first = await this.assignments.lock(tx, firstId);
    const second = secondId === firstId ? first : await this.assignments.lock(tx, secondId);
    const lockedL = firstId === sourceId ? first : second;
    const lockedN = firstId === newId ? first : second;
    if (!lockedL || !lockedN) throw new AssignmentNotFoundError();

    return { lockedL, lockedN };
  }

  private async assertSubscriptionAndSourceStillValid(
    tx: DbTx,
    input: { subscriptionId: string; targetN: SeatTarget; lockedL: AssignmentRecord },
  ): Promise<void> {
    const [period] = await this.periods.getPeriods([input.subscriptionId], tx);
    if (period?.renewedById) {
      throw new ProvisioningSwitchSourceChangedError(input.lockedL.id, 'NEXT_PERIOD_RECORDED');
    }
    if (!input.targetN.subscriptionLineId) {
      throw new ProvisioningSwitchSourceChangedError(input.lockedL.id, 'TARGET_NOT_SERVING');
    }
    if (input.lockedL.isMachineAccount) {
      throw new ProvisioningSwitchSourceChangedError(input.lockedL.id, 'MACHINE_ACCOUNT');
    }
  }

  private async completeInPlaceCase(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      task: ProvisioningTaskRecord;
      organizationId: string;
      source: RightChain;
      requestId: string;
      completedOn: BusinessDate;
      lockedL: AssignmentRecord;
      lockedN: AssignmentRecord;
    },
  ): Promise<{ completedOn: BusinessDate; inPlaceSwitch: InPlaceSwitchFacts }> {
    const revocationTaskId = await this.tasks.findLiveRevocationId(tx, input.lockedL.id);
    if (revocationTaskId !== null) {
      throw new ProvisioningSwitchSourceBusyError(input.lockedL.id, 'REVOCATION_OPEN', revocationTaskId);
    }
    await this.assignmentEnd.end(tx, actor, {
      organizationId: input.organizationId,
      assignment: input.lockedL,
      until: input.completedOn,
      cause: {
        kind: 'IN_PLACE_SWITCH',
        grantTaskId: input.task.id,
        requestId: input.requestId,
        newAssignmentId: input.lockedN.id,
      },
    });
    await this.assignments.recordInPlaceSwitch(tx, {
      grantTaskId: input.task.id,
      organizationId: input.organizationId,
      sourceAssignmentId: input.lockedL.id,
      newAssignmentId: input.lockedN.id,
      endedOn: input.completedOn,
    });

    return {
      completedOn: input.completedOn,
      inPlaceSwitch: { grantTaskId: input.task.id, source: input.source, endedOn: input.completedOn },
    };
  }
}
