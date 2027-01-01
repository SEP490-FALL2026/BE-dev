import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { SeatPurchaseNotInChargeError, type SeatPurchaseRefItem } from '../../../catalog/public/seat-ledger.api';
import { AssignmentService } from '../../assignment/assignment.service';
import {
  GrantRequestRefusedError,
  ProvisioningAccountIdentifierRequiredError,
  ProvisioningTypeNotSupportedError,
} from '../../public/licensing.errors';
import { GrantRequestGateHook } from '../../public/licensing.extension-points';
import type { GrantRequestAnswer } from '../../public/licensing.types';
import { OtherWorkspaceSeatsService } from '../../shared-pool/other-workspace-seats.service';
import { GrantBatchItemError, ProvisioningNotInChargeError } from '../provisioning.errors';
import { grantBatchItemKey, type GrantBatchItem, type GrantBatchTask } from '../provisioning-task.types';
import { RevocationViewService } from '../revocation-view.service';
import { ProvisioningGrantPlanner } from './provisioning-grant-planner.service';
import { claimMatchesAnswer, grantWarnings } from './provisioning-grant.policy';
import { ProvisioningGrantWriter, type PlannedGrant } from './provisioning-grant-writer.service';
import { ProvisioningHolderService } from './provisioning-holder.service';

export interface PlannedGrantEntry {
  item: GrantBatchItem;
  planned: PlannedGrant;
  subscriptionId: string;
}

export interface PlannedGrantBatch {
  entries: PlannedGrantEntry[];
}

export interface ClaimedGrantEntry extends PlannedGrantEntry {
  claimed: Extract<GrantRequestAnswer, { status: 'GRANTABLE' }>;
}

export interface ClaimedGrantBatch {
  entries: ClaimedGrantEntry[];
}

const isRefusedPlanError = (error: unknown): boolean =>
  error instanceof GrantRequestRefusedError ||
  error instanceof ProvisioningAccountIdentifierRequiredError ||
  error instanceof ProvisioningTypeNotSupportedError;

/**
 * Coordinates opening grant tasks for pending approved requests within a batch seat purchase (`SPEC M2`),
 * preserving standard lock order: employee (tier 1) -> request (tier 4) -> forward periods (tier 6) -> target/assignment (tier 7/8).
 */
@Injectable()
export class GrantBatchTasksService {
  constructor(
    private readonly planner: ProvisioningGrantPlanner,
    private readonly holders: ProvisioningHolderService,
    private readonly gate: GrantRequestGateHook,
    private readonly assignments: AssignmentService,
    private readonly writer: ProvisioningGrantWriter,
    private readonly workspaceSeats: OtherWorkspaceSeatsService,
    private readonly revocationView: RevocationViewService,
  ) {}

  /** Checks acting IT Admin authority on every item (both open-task and waiting); throws `SeatPurchaseNotInChargeError` listing all unauthorized items. */
  async authorize(
    tx: DbTx | undefined,
    actor: AuthenticatedPrincipal,
    items: readonly GrantBatchItem[],
    now: Date,
  ): Promise<ReadonlyMap<string, boolean>> {
    const unauthorized: SeatPurchaseRefItem[] = [];
    const substitutes = new Map<string, boolean>();
    for (const item of items) {
      try {
        const { bySubstitute } = await this.holders.requireActingItAdmin(tx, actor, {
          beneficiaryEmployeeId: item.beneficiaryEmployeeId,
          ...(item.taskId ? { taskId: item.taskId } : {}),
          now,
        });
        substitutes.set(grantBatchItemKey(item), bySubstitute);
      } catch (error) {
        if (error instanceof ProvisioningNotInChargeError) {
          unauthorized.push({ requestId: item.requestId, beneficiaryEmployeeId: item.beneficiaryEmployeeId });
        } else {
          throw error;
        }
      }
    }
    if (unauthorized.length > 0) throw new SeatPurchaseNotInChargeError(unauthorized);

    return substitutes;
  }

  /** Pre-transaction planning for waiting items only; collects non-pending items into `refused`. */
  async plan(
    actor: AuthenticatedPrincipal,
    items: readonly GrantBatchItem[],
    line: { planId: string; subscriptionId: string },
    today: BusinessDate,
  ): Promise<{ planned: PlannedGrantBatch; refused: GrantBatchItem[] }> {
    const entries: PlannedGrantEntry[] = [];
    const refused: GrantBatchItem[] = [];
    for (const item of items) {
      if (item.taskId !== undefined) {
        refused.push(item);
        continue;
      }
      const planned = await this.planOne(actor, item);
      if (planned === null) {
        refused.push(item);
        continue;
      }
      // Single-person requests ignore `beneficiaryEmployeeId` in `grant.policy`, so match explicitly (`VD-M2u`).
      if (planned.plan.planId !== line.planId || planned.answer.employeeId !== item.beneficiaryEmployeeId) {
        refused.push(item);
        continue;
      }
      entries.push({ item, planned: { ...planned, today }, subscriptionId: line.subscriptionId });
    }

    return { planned: { entries }, refused };
  }

  /** Tier 1: locks personal beneficiaries `FOR SHARE` in ascending employee-id order. */
  async lockPeople(tx: DbTx, batch: PlannedGrantBatch): Promise<void> {
    const ids = [
      ...new Set(
        batch.entries.filter((e) => e.planned.answer.seat === 'PERSONAL').map((e) => e.planned.answer.employeeId),
      ),
    ].sort();
    for (const employeeId of ids) {
      await this.holders.lockPersonalEmployee(tx, employeeId);
    }
  }

  /**
   * Tier 4: locks the target request together with every request on the source assignment chain (`SPEC M6 §3`).
   * Returns null without locking extra requests if the request is not an in-place switch or its source is no longer live.
   */
  async lockSwitchScope(
    tx: DbTx,
    batch: PlannedGrantBatch,
  ): Promise<{ assignmentId: string; planId: string; subscriptionId: string | null } | null> {
    const entry = batch.entries[0];
    if (!entry) return null;
    const { answer } = entry.planned;
    if (answer.seat !== 'PERSONAL' || !answer.switchFromAssignmentId) return null;
    const liveId = await this.revocationView.liveSuccessorOf(tx, answer.switchFromAssignmentId, answer.employeeId);
    if (liveId === null) return null;
    const [chain] = await this.revocationView.rightChainsOf(tx, [liveId]);
    if (!chain) return null;
    await this.gate.get().lockForInPlaceCompletion(tx, { requestId: entry.item.requestId, source: chain });

    return this.revocationView.findSwitchSource(tx, chain.assignmentId);
  }

  /** Tier 4: claims each planned request in `(requestId, beneficiaryEmployeeId)` order. */
  async claimRequests(
    tx: DbTx,
    batch: PlannedGrantBatch,
  ): Promise<{ claimed: ClaimedGrantBatch; refused: GrantBatchItem[] }> {
    const ordered = [...batch.entries].sort((a, b) =>
      a.item.requestId !== b.item.requestId
        ? a.item.requestId.localeCompare(b.item.requestId)
        : a.item.beneficiaryEmployeeId.localeCompare(b.item.beneficiaryEmployeeId),
    );
    const entries: ClaimedGrantEntry[] = [];
    const refused: GrantBatchItem[] = [];
    for (const entry of ordered) {
      const answer = await this.gate.get().claimForGrant(tx, entry.item.requestId, entry.item.beneficiaryEmployeeId);
      if (answer.status !== 'GRANTABLE' || !claimMatchesAnswer(answer, entry.planned.answer)) {
        refused.push(entry.item);
        continue;
      }
      entries.push({ ...entry, claimed: answer });
    }

    return { claimed: { entries }, refused };
  }

  /** Tier 6: locks forward periods of the purchased subscription before recording the purchase (`VD-M2w`). */
  lockPeriods(tx: DbTx, subscriptionId: string): Promise<void> {
    return this.assignments.lockForwardPeriods(tx, subscriptionId);
  }

  /** Tier 7 -> 8: opens grant tasks for all claimed items after the purchase is recorded; wraps item failures with `GrantBatchItemError`. */
  async openTasks(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    claimed: ClaimedGrantBatch,
    options: { reason: string | null; substitutes: ReadonlyMap<string, boolean> },
  ): Promise<GrantBatchTask[]> {
    const tasks: GrantBatchTask[] = [];
    for (const entry of claimed.entries) {
      tasks.push(await this.openOne(tx, actor, entry, options));
    }

    return tasks;
  }

  private async planOne(actor: AuthenticatedPrincipal, item: GrantBatchItem): Promise<PlannedGrant | null> {
    try {
      // Omit `subscriptionId` so non-K2/K5 requests are checked against plan before subscription choice.
      return await this.planner.plan(actor, {
        requestId: item.requestId,
        beneficiaryEmployeeId: item.beneficiaryEmployeeId,
      });
    } catch (error) {
      if (isRefusedPlanError(error)) return null;
      throw new GrantBatchItemError(item, error);
    }
  }

  private async openOne(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    entry: ClaimedGrantEntry,
    options: { reason: string | null; substitutes: ReadonlyMap<string, boolean> },
  ): Promise<GrantBatchTask> {
    const { item, planned, claimed, subscriptionId } = entry;
    try {
      const record = await this.writer.openPurchased(tx, actor, {
        grant: {
          requestId: item.requestId,
          beneficiaryEmployeeId: item.beneficiaryEmployeeId,
          subscriptionId,
        },
        planned,
        claimed,
        purchase: { purchased: true, kind: 'POOL_TOP_UP', reason: options.reason },
        bySubstitute: options.substitutes.get(grantBatchItemKey(item)) ?? false,
      });
      const otherWorkspaces =
        planned.plan.provisioningType === 'K2' &&
        planned.answer.seat === 'PERSONAL' &&
        record.assignment.subscriptionId !== null
          ? await this.workspaceSeats.otherWorkspacesOf(
              {
                employeeId: record.assignment.employeeId,
                planId: record.assignment.planId,
                subscriptionId: record.assignment.subscriptionId,
                today: planned.today,
              },
              tx,
            )
          : [];

      return {
        requestId: item.requestId,
        beneficiaryEmployeeId: item.beneficiaryEmployeeId,
        taskId: record.id,
        warnings: grantWarnings(planned.inCharge, otherWorkspaces.length > 0),
        otherWorkspaces,
      };
    } catch (error) {
      throw new GrantBatchItemError(item, error);
    }
  }
}
