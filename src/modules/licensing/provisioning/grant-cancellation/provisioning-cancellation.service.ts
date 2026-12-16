import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { OrganizationApi } from '../../../organization/public/organization.api';
import { AssignmentService } from '../../assignment/assignment.service';
import {
  isSystemActor,
  type GrantCancellation,
  type ProvisioningTaskStatus,
  type SystemActor,
} from '../../public/licensing.types';
import type { GrantCancelCause, GrantTaskRef } from '../../public/licensing-open-grants.types';
import { licensingAuditEvent } from '../../licensing-audit-event.mapper';
import { cancelReasonOf, grantCancelAction } from './grant-cancellation.policy';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';

const DIRECT_STATUS = {
  RUNNING: 'RUNNING',
  EVIDENCE_REQUIRED: 'EVIDENCE_REQUIRED',
  ENDED: 'ENDED',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;

/** What cancels the grant of a request: why, and for a beneficiary who left the evidence that the work was undone. */
export interface GrantCancelInput {
  organizationId: string;
  requestId: string;
  employeeId?: string;
  now: Date;
  /** Why the request ends; the requester's withdrawal when not given. */
  cause?: GrantCancelCause;
  /** What the IT Admin did to undo a grant being worked (took the invitation back, stopped the work): kept in the audit event. */
  evidence?: string;
  evidenceDocumentIds?: readonly string[];
}

/**
 * What becomes of the grant of a request that ends before it is done: its requester withdrew it (`US-05-08` AC-3, AC-5, AC-9), the
 * person it was for left (`US-03-04` AC-25) or was transferred to another department (the part not yet granted is closed; a
 * grant that is done is never undone by closing the request). A task nobody has worked (queued, or waiting for its retry) is cancelled with its
 * assignment at once: the seat is free again and the task ends as cancelled, never as failed (`FR-2.5`). A task being worked is not
 * cancelled by a withdrawal: the withdrawal waits for its result; for a beneficiary who left or was transferred it is cancelled, only with
 * the evidence that the work was undone. A task that is done cannot be undone by closing the request: the way back is a revocation or a return,
 * which names the assignment the grant made. A task that failed is left for the IT Admin when the requester withdrew, who closes it as
 * cancelled (`ProvisioningDecisionService.cancel`), and cancelled with the request when the beneficiary left or was transferred. Everything runs in the
 * transaction of the request, which holds the lock of the request; the lock of the task is taken first (`lockGrantOf`) so the order
 * of locks is the one of the decisions of the IT Admin.
 */
@Injectable()
export class ProvisioningCancellationService {
  constructor(
    private readonly tasks: ProvisioningTaskRepo,
    private readonly assignments: AssignmentService,
    private readonly organization: OrganizationApi,
    private readonly audit: AuditApi,
  ) {}

  /**
   * Locks the grant task of the request, if it has one, before the lock of the request itself; the task of one person of a
   * request for a group when `employeeId` names them.
   */
  async lockGrantOf(tx: DbTx, requestId: string, employeeId?: string): Promise<boolean> {
    const task = await this.tasks.lockGrantOfRequest(tx, requestId, employeeId);
    return task !== null && grantCancelAction(task.status, 'BENEFICIARY_LEFT', true) === 'CANCEL';
  }

  /** Locks the latest `GRANT`/`EXTEND` task of a request (or group line) and returns its reference, or null. */
  async lockGrantTaskStatusOf(tx: DbTx, requestId: string, employeeId?: string): Promise<GrantTaskRef | null> {
    const task = await this.tasks.lockGrantOfRequest(tx, requestId, employeeId);
    if (!task) return null;

    return {
      taskId: task.id,
      kind: task.kind === 'EXTEND' ? 'EXTEND' : 'GRANT',
      status: task.status,
      assignmentId: task.assignmentId,
      subscriptionId: task.assignment.subscriptionId,
    };
  }

  /** Locks the latest `GRANT`/`EXTEND` tasks for multiple requests in `t.id ASC` order (`FOR UPDATE OF t`). */
  lockGrantTasksOf(
    tx: DbTx,
    refs: readonly { requestId: string; employeeId?: string }[],
  ): Promise<Map<string, GrantTaskRef>> {
    return this.tasks.lockGrantsOfRequests(tx, refs);
  }

  /** Reads the latest `GRANT`/`EXTEND` task reference of a request (or group line) without locking. */
  grantTaskStatusOfRequest(tx: DbTx, requestId: string, employeeId?: string): Promise<GrantTaskRef | null> {
    return this.tasks.findGrantRefOfRequest(tx, requestId, employeeId);
  }

  /** Reads the latest `GRANT` task status of an assignment without locking (§14.1). */
  grantTaskStatusOfAssignment(tx: DbTx, assignmentId: string): Promise<ProvisioningTaskStatus | null> {
    return this.tasks.latestGrantOfAssignment(tx, assignmentId);
  }

  /** The seat the grant of the request made, when that grant is done; null for a request that has no grant or whose grant is not done. */
  async completedGrantOf(tx: DbTx, requestId: string, employeeId?: string): Promise<string | null> {
    const task = await this.tasks.lockGrantOfRequest(tx, requestId, employeeId);

    return task?.status === 'COMPLETED' ? task.assignmentId : null;
  }

  /** Throws AssignmentNotFoundError and AssignmentNotOpenError. */
  async cancelForWithdrawal(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    input: GrantCancelInput,
  ): Promise<GrantCancellation> {
    const task = await this.tasks.lockGrantOfRequest(tx, input.requestId, input.employeeId);
    if (!task) return { status: 'NO_TASK' };

    return this.decide(tx, actor, task, input);
  }

  private async decide(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    task: ProvisioningTaskRecord,
    input: GrantCancelInput,
  ): Promise<GrantCancellation> {
    const cause = input.cause ?? 'REQUESTER_WITHDREW';
    const raw = grantCancelAction(task.status, cause, (input.evidenceDocumentIds?.length ?? 0) > 0);
    // An extension (`EXTEND`) that failed has nothing for the IT Admin to undo, so it is cancelled with the request.
    const action = task.kind === 'EXTEND' && raw === 'WAIT_FOR_IT_ADMIN' ? 'CANCEL' : raw;
    if (action in DIRECT_STATUS) return { status: DIRECT_STATUS[action as keyof typeof DIRECT_STATUS] };
    if (action === 'COMPLETED') return { status: 'COMPLETED', assignmentId: task.assignmentId };
    if (action === 'WAIT_FOR_IT_ADMIN') return { status: 'FAILED', taskId: task.id };

    await this.cancelTask(tx, actor, task, input, cause);
    return { status: 'CANCELLED', taskId: task.id, taskStatus: task.status };
  }

  private async cancelTask(
    tx: DbTx,
    actor: AuthenticatedPrincipal | SystemActor,
    task: ProvisioningTaskRecord,
    input: GrantCancelInput,
    cause: GrantCancelCause,
  ): Promise<void> {
    const reason = cancelReasonOf(cause);
    const closedBy = isSystemActor(actor) ? null : actor.appUserId;
    // An extension keeps its existing assignment and end date.
    if (task.kind !== 'EXTEND') {
      await this.assignments.cancel(tx, actor, {
        organizationId: input.organizationId,
        assignmentId: task.assignmentId,
        requestId: input.requestId,
        now: input.now,
      });
    }
    await this.tasks.markCancelled(tx, task.id, closedBy, reason, input.now);
    await this.organization.endUnplacedWorkDesignations(tx, {
      workKind: 'PROVISIONING_TASK',
      workId: task.id,
      endedByAppUserId: closedBy,
      endedAt: input.now,
    });
    await this.audit.record(
      tx,
      licensingAuditEvent(
        actor,
        input.organizationId,
        'PROVISIONING_TASK.CANCELLED',
        'ProvisioningTask',
        task.id,
        { status: task.status, attempts: task.attempts },
        {
          status: 'CANCELLED',
          taskKind: task.kind,
          requestId: input.requestId,
          beneficiaryEmployeeId: task.assignment.employeeId,
          closeReason: reason,
          ...(input.evidence === undefined ? {} : { evidence: input.evidence }),
          ...(input.evidenceDocumentIds?.length ? { evidenceDocumentIds: [...input.evidenceDocumentIds] } : {}),
        },
      ),
    );
  }
}
