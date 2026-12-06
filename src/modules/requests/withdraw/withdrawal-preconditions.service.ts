import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  AccessRequestNotFoundError,
  AccessRequestWithdrawalRefusedError,
} from '../access-request/access-request.errors';
import { canViewRequest, hasAssessmentStep, hasSpendStep, viewFactsOf } from '../access-request/access-request.policy';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { checkWithdrawal } from '../access-request/withdrawal.policy';
import { SpendStatusService } from '../spend/spend-status.service';

/** A draft is not a request until it is sent: there is nothing to withdraw, and it is not found here. */
const isWithdrawableBy = (actor: AuthenticatedPrincipal, request: AccessRequestRecord, heads: boolean): boolean =>
  request.state !== 'DRAFT' && (heads || canViewRequest(actor, viewFactsOf(request)));

/**
 * What a withdrawal needs to hold before anything is written (`US-05-08`, `US-06-14` AC-14): the task of the grant locked before the
 * request, as the IT Admin who works the task locks them, the request found for the people who may see it and the head of its department,
 * and what the policy refuses. Throws AccessRequestNotFoundError and AccessRequestWithdrawalRefusedError.
 */
@Injectable()
export class WithdrawalPreconditions {
  constructor(
    private readonly repo: AccessRequestRepo,
    private readonly licensing: LicensingApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly spendStatus: SpendStatusService,
  ) {}

  async require(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    requestId: string,
    reason: string | null,
  ): Promise<{ request: AccessRequestRecord; now: Date }> {
    const { request, now, refusal } = await this.evaluate(tx, actor, requestId, reason);
    if (refusal) await this.throwRefusal(tx, request, refusal);
    return { request, now };
  }

  /**
   * Ticket-item variant of {@link require}: detects `ALREADY_WITHDRAWN` inside the item's locked transaction
   * when the locked row is already `WITHDRAWN` by the same requester, without relying on post-tx reads.
   */
  async requireForTicketItem(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    requestId: string,
    reason: string | null,
  ): Promise<{ status: 'ALREADY_WITHDRAWN' } | { status: 'PROCEED'; request: AccessRequestRecord; now: Date }> {
    const { request, now, refusal } = await this.evaluate(tx, actor, requestId, reason);
    if (
      refusal === 'ALREADY_ENDED' &&
      request.state === 'WITHDRAWN' &&
      request.withdrawal?.requestedByEmployeeId === actor.employeeId
    ) {
      return { status: 'ALREADY_WITHDRAWN' };
    }
    if (refusal) await this.throwRefusal(tx, request, refusal);
    return { status: 'PROCEED', request, now };
  }

  private async evaluate(tx: DbTx, actor: AuthenticatedPrincipal, requestId: string, reason: string | null) {
    // The task of the grant is locked before the request, as the IT Admin who works the task locks them.
    await this.licensing.lockGrantOfRequest(tx, requestId);
    const request = await this.repo.lockById(tx, requestId);
    const now = new Date();
    const today = await this.organizationReads.businessToday(now, tx);
    const headed = await this.organizationReads.getHeadedDepartment(actor.employeeId, today, tx);
    const heads = headed?.departmentId === request?.departmentId;
    if (!request || !isWithdrawableBy(actor, request, heads)) throw new AccessRequestNotFoundError();

    const refusal = checkWithdrawal({
      actorEmployeeId: actor.employeeId,
      requesterEmployeeId: request.requesterEmployeeId,
      actorHeadsDepartment: heads,
      state: request.state,
      needStep: request.needStep.state,
      hasSpendStep: hasSpendStep(request.policy),
      hasAssessmentStep: hasAssessmentStep(request.policy),
      spendStage: (await this.spendStatus.of(request))?.stage ?? null,
      reason,
    });
    return { request, now, refusal };
  }

  private async throwRefusal(
    tx: DbTx,
    request: AccessRequestRecord,
    refusal: NonNullable<ReturnType<typeof checkWithdrawal>>,
  ): Promise<never> {
    if (refusal === 'GRANT_COMPLETED') {
      // The seat is real: the way on is the return of the seat the grant made, which the person names by this id (`US-05-13`).
      const assignmentId = await this.licensing.completedGrantOfRequest(tx, request.id);
      throw new AccessRequestWithdrawalRefusedError('GRANT_COMPLETED', assignmentId ? { assignmentId } : null);
    }
    if (refusal === 'WITHDRAWAL_AFTER_DECISION') {
      throw new AccessRequestWithdrawalRefusedError(refusal, { scope: 'REQUEST', state: request.state });
    }
    throw new AccessRequestWithdrawalRefusedError(refusal);
  }
}
