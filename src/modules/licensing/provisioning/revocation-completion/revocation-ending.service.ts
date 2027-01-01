import { Injectable } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import type { BusinessDate } from '../../../../core/business-date';
import { TransientDatabaseError, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { SeatLedgerApi } from '../../../catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import { AssignmentCarryRepo } from '../../assignment/assignment-carry.repo';
import { AssignmentEndService } from '../../assignment/assignment-end.service';
import { AssignmentRepo } from '../../assignment/assignment.repo';
import { licensingAuditEvent } from '../../licensing-audit-event.mapper';
import { AssignmentNotFoundError } from '../../public/licensing.errors';
import type { AssignmentRecord } from '../../public/licensing.types';
import { AssignmentChainRepo, type RenewalChainRow } from '../../seat-history/assignment-chain.repo';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { endingPlanOf, type EndingPlan } from './revocation-ending.policy';

export interface LockedEnding {
  assignment: AssignmentRecord;
  plan: EndingPlan;
  chain: readonly RenewalChainRow[];
  moneyChain: string[];
}

interface RevokeInput {
  organizationId: string;
  taskId: string;
  locked: LockedEnding;
  endOn: BusinessDate;
  now: Date;
}

function chainChanged(): TransientDatabaseError {
  return new TransientDatabaseError(undefined, new Error('The renewal chain changed during revocation'));
}

@Injectable()
export class RevocationEndingService {
  constructor(
    private readonly assignments: AssignmentRepo,
    private readonly chains: AssignmentChainRepo,
    private readonly carrying: AssignmentCarryRepo,
    private readonly ending: AssignmentEndService,
    private readonly ledger: SeatLedgerApi,
    private readonly catalog: CatalogApi,
    private readonly audit: AuditApi,
    private readonly periods: SubscriptionPeriodApi,
  ) {}

  async lockForCompletion(tx: DbTx, task: ProvisioningTaskRecord, today: BusinessDate): Promise<LockedEnding> {
    const chain = await this.chains.renewalChainBackOf(tx, task.assignmentId);
    const before = endingPlanOf(chain, today);
    const assignment =
      before.kind === 'CARRIED' ? await this.lockCarried(tx, task.assignmentId, chain) : await this.lockPlain(tx, task);
    const plan = before.kind === 'PLAIN' ? await this.endedPlan(tx, assignment, today) : before;
    const moneyChain = await this.chains.chainOf(tx, task.assignmentId);
    return { assignment, chain, plan, moneyChain };
  }

  private async endedPlan(tx: DbTx, assignment: AssignmentRecord, today: BusinessDate): Promise<EndingPlan> {
    const { validUntil, subscriptionId, id } = assignment;
    if (validUntil === null || subscriptionId === null || validUntil > today) return { kind: 'PLAIN' };
    const [period] = await this.periods.getPeriods([subscriptionId], tx);
    if (!period?.renewedById) return { kind: 'PLAIN' };
    const [next] = await this.periods.getPeriods([period.renewedById], tx);
    return endingPlanOf([], today, {
      validUntil,
      failed: assignment.failedAt !== null,
      cancelled: assignment.cancelledAt !== null,
      nextPeriodStart: next?.startDate ?? null,
      hasSuccessor: await this.chains.hasLiveSuccessor(tx, id),
    });
  }

  lockForAccessCut(tx: DbTx, assignmentId: string): Promise<AssignmentRecord> {
    return this.ending.lock(tx, assignmentId);
  }

  shorten(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: Parameters<AssignmentEndService['shorten']>[2],
  ): Promise<void> {
    return this.ending.shorten(tx, actor, input);
  }

  async end(tx: DbTx, actor: AuthenticatedPrincipal, input: RevokeInput): Promise<{ endedOn: BusinessDate }> {
    const { organizationId, taskId, locked, endOn } = input;
    if (locked.plan.kind === 'PLAIN') {
      await this.ending.end(tx, actor, { organizationId, assignment: locked.assignment, until: endOn, taskId });
      return { endedOn: endOn };
    }
    if (locked.plan.kind === 'CARRIED') await this.endCarried(tx, actor, input, locked.plan);
    return { endedOn: locked.plan.endedOn };
  }

  private async lockPlain(tx: DbTx, task: ProvisioningTaskRecord): Promise<AssignmentRecord> {
    const { subscriptionId, planId } = task.assignment;
    if (subscriptionId) {
      const context = await this.ledger.findLineWithPeriodByPlan(subscriptionId, planId, tx);
      if (context) await this.ledger.lockPeriodsAndLines(tx, [subscriptionId], [context.line.id]);
    }
    return this.ending.lock(tx, task.assignmentId);
  }

  private async lockCarried(
    tx: DbTx,
    assignmentId: string,
    chain: readonly RenewalChainRow[],
  ): Promise<AssignmentRecord> {
    const periodIds: string[] = [];
    const lineIds: string[] = [];
    for (const { subscriptionId, planId } of chain) {
      if (!subscriptionId) continue;
      periodIds.push(subscriptionId);
      const context = await this.ledger.findLineWithPeriodByPlan(subscriptionId, planId, tx);
      if (context) lineIds.push(context.line.id);
    }
    await this.ledger.lockPeriodsAndLines(tx, periodIds, lineIds);
    const head = chain[0];
    await this.catalog.lockSeatTarget(
      tx,
      head.subscriptionId ? { subscriptionId: head.subscriptionId, planId: head.planId } : { planId: head.planId },
    );
    let assignment: AssignmentRecord | null = null;
    for (const id of chain.map((row) => row.assignmentId).sort()) {
      const locked = await this.assignments.lock(tx, id);
      if (id === assignmentId) assignment = locked;
    }
    const current = await this.chains.renewalChainBackOf(tx, assignmentId);
    if (!isDeepStrictEqual(chain, current)) throw chainChanged();
    if (!assignment) throw new AssignmentNotFoundError();
    return assignment;
  }

  private async endCarried(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: RevokeInput,
    plan: Extract<EndingPlan, { kind: 'CARRIED' }>,
  ): Promise<void> {
    let restored: AssignmentRecord | null = null;
    for (const [index, id] of plan.cancel.entries()) {
      const predecessor = plan.cancel[index + 1] ?? plan.held;
      restored = await this.cancelCarry(tx, id, predecessor, input.now);
      const cancelled = await this.assignments.find(id, tx);
      if (!cancelled || cancelled.cancelledAt === null || cancelled.validUntil !== cancelled.effectiveFrom) {
        throw chainChanged();
      }
      await this.audit.record(
        tx,
        licensingAuditEvent(
          actor,
          input.organizationId,
          'LICENSE_ASSIGNMENT.CANCELLED',
          'LicenseAssignment',
          id,
          { validUntil: null },
          {
            cancelledAt: cancelled.cancelledAt.toISOString(),
            validUntil: cancelled.validUntil,
            revocationTaskId: input.taskId,
          },
        ),
      );
    }

    if (plan.held) {
      if (restored?.id !== plan.held) throw chainChanged();
      await this.ending.end(tx, actor, {
        organizationId: input.organizationId,
        taskId: input.taskId,
        assignment: restored,
        until: plan.endedOn,
      });
    }
  }

  private async cancelCarry(
    tx: DbTx,
    assignmentId: string,
    predecessorId: string | null,
    now: Date,
  ): Promise<AssignmentRecord | null> {
    if (!predecessorId) {
      await this.assignments.markCancelled(tx, assignmentId, now);
      return null;
    }
    if (!(await this.carrying.takeBack(tx, predecessorId, 'CANCELLED', now))) throw chainChanged();
    const restored = await this.assignments.find(predecessorId, tx);
    if (!restored || restored.validUntil !== null || restored.cancelledAt !== null || restored.failedAt !== null) {
      throw chainChanged();
    }
    return restored;
  }
}
