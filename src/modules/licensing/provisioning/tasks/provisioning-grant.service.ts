import { retryOnceOnDeadlock } from '../../../../infrastructure/database/retry-once-on-deadlock';
import { Injectable } from '@nestjs/common';
import { TransactionRunner, TransientDatabaseError } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { ForwardPeriodsMovedError, GrantRequestRefusedError } from '../../public/licensing.errors';
import { ProvisioningTaskFrame } from '../provisioning-task-frame.service';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import { ProvisioningTaskViewService, type TaskView } from '../provisioning-task-view.service';
import { ProvisioningGrantPlanner, type GrantInput } from './provisioning-grant-planner.service';
import { grantWarnings } from './provisioning-grant.policy';
import { ProvisioningGrantWriter } from './provisioning-grant-writer.service';
import { ProvisioningPurchaseRefusal } from './provisioning-purchase-refusal.service';
import { OtherWorkspaceSeatsService, type OtherWorkspaceSeat } from '../../shared-pool/other-workspace-seats.service';
import { PurchaseNotAllowedError } from '../../shared-pool/shared-pool.errors';

/**
 * Grants the seat of a request: the assignment (source REQUEST, from today) and a manual task in the queue of the IT Admin in charge of
 * the department of whoever holds it. A personal seat is the beneficiary's, under a company account; a service account (`US-05-21`) is
 * answered for by a person of the department that owns it, under the identifier the IT Admin enters. The seat goes only on a subscription of
 * the plan: the one the IT Admin names or, when none is named, the one the shared pool of the plan gives (`BR-MF1-09`), whoever owns it. Throws ProvisioningItAdminRequiredError,
 * GrantRequestRefusedError, SeatTargetNotFoundError, ProvisioningTypeNotSupportedError, ProvisioningSubscriptionError,
 * SeatQuantityUnknownError, EmployeeNotFoundError, ProvisioningBeneficiaryDepartedError, ProvisioningBeneficiaryNotStartedError,
 * ProvisioningPersonalAccountError, ProvisioningAccountIdentifierRequiredError, ProvisioningResponsibleNotInDepartmentError,
 * ProvisioningResponsibleInvalidError, ProvisioningAnotherItAdminNeededError and AssignmentConflictError.
 *
 * The task is the IT Admin's from the moment it exists: whoever presses "Grant" takes the work (`QĐ-111m`). Pressing it again for the same
 * request and person, or another IT Admin pressing it, makes nothing new: the answer is the task that exists, whoever took it, so that a double
 * click or two IT Admins at once leave one seat and one task. A task that was cancelled or closed as failed is not an answer: the request
 * ended with it.
 */
@Injectable()
export class ProvisioningGrantService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly planner: ProvisioningGrantPlanner,
    private readonly writer: ProvisioningGrantWriter,
    private readonly views: ProvisioningTaskViewService,
    private readonly refusals: ProvisioningPurchaseRefusal,
    private readonly tasks: ProvisioningTaskRepo,
    private readonly frame: ProvisioningTaskFrame,
    private readonly workspaceSeats: OtherWorkspaceSeatsService,
  ) {}

  async grant(
    actor: AuthenticatedPrincipal,
    input: GrantInput,
  ): Promise<{
    task: TaskView;
    warnings: ('DEPARTMENT_WITHOUT_IT_ADMIN' | 'SAME_PLAN_OTHER_WORKSPACE')[];
    otherWorkspaces: OtherWorkspaceSeat[];
  }> {
    const { record, warnings, otherWorkspaces } = await retryOnceOnDeadlock(() => this.grantRecord(actor, input));
    return { task: (await this.views.views([record]))[0], warnings, otherWorkspaces };
  }

  private async grantRecord(actor: AuthenticatedPrincipal, input: GrantInput) {
    let planned;
    try {
      planned = await this.planner.plan(actor, input);
    } catch (error) {
      const taken = await this.takenBy(error, actor, input);
      if (taken) return taken;
      throw error;
    }
    try {
      return await this.writeWithRetry(actor, input, planned);
    } catch (error) {
      // Another press took the request between the read above and the lock of the write: its task is the answer.
      const taken = await this.takenBy(error, actor, input);
      if (taken) return taken;
      // The grant rolled back with nothing kept; the refusal of the purchase is the one thing that is (`US-07-13` AC-2).
      if (error instanceof PurchaseNotAllowedError) {
        await this.refusals.record(actor, {
          organizationId: planned.organization.id,
          requestId: input.requestId,
          planId: planned.plan.planId,
          refusal: error,
        });
      }
      throw error;
    }
  }

  private async writeWithRetry(
    actor: AuthenticatedPrincipal,
    input: GrantInput,
    planned: Awaited<ReturnType<ProvisioningGrantPlanner['plan']>>,
  ) {
    for (let retries = 0; ; retries += 1) {
      try {
        return await this.runner.run(async (tx) => {
          const record = await this.writer.write(tx, actor, input, planned);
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
          return { record, warnings: grantWarnings(planned.inCharge, otherWorkspaces.length > 0), otherWorkspaces };
        });
      } catch (error) {
        if (!(error instanceof ForwardPeriodsMovedError)) throw error;
        if (retries === 3) throw new TransientDatabaseError(undefined, error);
      }
    }
  }
  /** The task that already answers for the request and the person, when the request is refused because it has been carried out; else null. */
  private async takenBy(error: unknown, actor: AuthenticatedPrincipal, input: GrantInput) {
    if (!(error instanceof GrantRequestRefusedError) || error.reason !== 'ENDED') return null;
    const task = await this.tasks.findGrantOf(input.requestId, input.beneficiaryEmployeeId);
    if (!task) return null;
    await this.frame.requireActingItAdmin(undefined, actor, {
      beneficiaryEmployeeId: task.assignment.employeeId,
      taskId: task.id,
    });

    return { record: task, warnings: [], otherWorkspaces: [] };
  }
}
