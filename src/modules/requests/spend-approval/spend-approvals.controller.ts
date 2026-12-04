import { Body, Controller, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { AuthenticatedOnly } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  ApprovalDetailResponseDto,
  ApprovalListResponseDto,
  ApprovalQueryDto,
  BatchDecisionBodyDto,
  BatchDecisionResponseDto,
  SpendDecisionBodyDto,
} from '../spend-approval-view/spend-approval.dto';
import { SpendApprovalQueueService } from '../spend-approval-view/spend-approval-queue.service';
import { SpendApprovalViewService } from '../spend-approval-view/spend-approval-view.service';
import { SpendBatchDecisionService } from './spend-batch-decision.service';
import { SpendDecisionService } from './spend-decision.service';
import { IdParamDto } from '../spend/spend-submission.dto';
import { CHECKLIST_ERROR_EXAMPLES } from '../../policies/public/policy-checklist.http-errors';
import { SPEND_ERROR_EXAMPLES, toRecheckedApiException, toSpendApiException } from '../spend/spend.http-errors';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import { toPolicyCrossCheckApiException } from '../policy-cross-check/policy-cross-check.http-errors';

const SPEND_CROSS_CHECK_UNCONFIRMED_EXAMPLE = errorExampleOf(
  toPolicyCrossCheckApiException(
    new PolicyCrossCheckUnconfirmedError([
      {
        requestId: 'request_example',
        lineEmployeeId: null,
        questionCode: '1.7-08',
        answer: 'YES',
        systemResult: 'FAIL',
        factCode: 'SAME_GROUP_HELD',
        heldPlanName: 'Design Pro',
        groupName: 'Design',
      },
    ]),
  ),
);

const INVALID_SPEND_DECISION = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description:
    'The body is invalid (VALIDATION_ERROR: a refusal or a return with no reason and no answer No to take it from (issues[0].path = reason), or an unexpected field), the checklist is not answered in full (POLICY.CHECKLIST_INCOMPLETE), an answer is No and the decision approves (POLICY.CHECKLIST_HAS_NO), or conflicting holdings need confirmation (POLICY.CROSS_CHECK_UNCONFIRMED; details.mismatches). No decision or commitment is saved until the conflicting pair is confirmed. A budget recheck that fails still prevents approval. A zero current-year cost creates no commitment; a confirmed cross-check is recorded in the audit only.',
  examples: [
    VALIDATION_EXAMPLE,
    CHECKLIST_ERROR_EXAMPLES.INCOMPLETE,
    CHECKLIST_ERROR_EXAMPLES.HAS_NO,
    SPEND_CROSS_CHECK_UNCONFIRMED_EXAMPLE,
  ],
} as const;

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const INVALID = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: 'The request is invalid (VALIDATION_ERROR).',
  examples: [VALIDATION_EXAMPLE],
} as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The request has no spend step the caller holds (SPEND.REVIEW_NOT_FOUND).',
  examples: [SPEND_ERROR_EXAMPLES.REVIEW_NOT_FOUND],
} as const;

/**
 * The decision of the spending approver on the spend step (`US-06-01`, `US-06-08`): the queue of what waits for them, one
 * request with what surrounds it, the decision of one request, and the decision of the requests they hold in a batch. Only
 * the person the step is given to reads and decides it; the approver, or the substitute when the approver is a party. The
 * system never decides.
 */
@ApiTags('spend-approvals')
@Controller({ version: '1' })
export class SpendApprovalsController {
  constructor(
    private readonly queues: SpendApprovalQueueService,
    private readonly views: SpendApprovalViewService,
    private readonly decisions: SpendDecisionService,
    private readonly batchDecisions: SpendBatchDecisionService,
  ) {}

  @Get('spend-approvals')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'spendApprovalList', summary: 'List the requests waiting for my decision as spend' })
  @ApiSuccessResponse(ApprovalListResponseDto, {
    message: 'SPEND_APPROVAL.LISTED',
    description:
      'The spend steps given to the caller that are open, the oldest first: what each request is, what it costs, the first code of its check and what that check said (within the base, or uses the reserve the head confirmed), and the batch it was sent in.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, INVALID)
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: ApprovalQueryDto) {
    try {
      return await this.queues.queue(actor, query);
    } catch (error) {
      throw toSpendApiException(error);
    }
  }

  @Get('access-requests/:id/spend-approval')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'spendApprovalGet', summary: 'Get the spend step of a request' })
  @ApiSuccessResponse(ApprovalDetailResponseDto, {
    message: 'SPEND_APPROVAL.FETCHED',
    description:
      'The step and the request around it for the person it is given to: what the head confirmed, what it costs with the tax that is deducted and the part that is not, what the IT Admin concluded of software that was not in the catalog, the budget snapshot as it is now (base, reserve, spent, committed, waiting to be decided, what is left of the base and with the reserve, and the outcome a check made now gives), and, once decided, what was decided. The check and its year are read from their own routes.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, NOT_FOUND, INVALID)
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: IdParamDto) {
    try {
      return { spendApproval: await this.views.detail(actor, params.id) };
    } catch (error) {
      throw toSpendApiException(error);
    }
  }

  @Post('access-requests/:id/spend-approval')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'spendApprovalDecide', summary: 'Approve or refuse a request as spend' })
  @ApiSuccessResponse(ApprovalDetailResponseDto, {
    message: 'SPEND_APPROVAL.DECIDED',
    description:
      'The person the step is given to answers the checklist of the policy in force and approves it, refuses it with a reason, or sends it back to the head of the department (RETURN; a request of one step goes back to its sender): an answer No locks the approval and gives the reason of a refusal or a return. The request is checked again for the day of the decision and the decision is made on that check, which is kept with it. There is no override: a request that is blocked now (over the reserve, no approved budget in the current Cost Center, a quote that is no longer valid), or that uses the reserve with no confirmation of the head on this step, goes back to its head and is not decided; the requester and the head are told.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'The caller does not hold the step (SPEND.NOT_THE_ASSIGNEE) or asked for or is given the access (SPEND.OWN_REQUEST).',
      examples: [SPEND_ERROR_EXAMPLES.NOT_THE_ASSIGNEE, SPEND_ERROR_EXAMPLES.OWN_REQUEST],
    },
    // The decision reads the request itself first: a request that does not exist is ACCESS_REQUEST.NOT_FOUND here.
    {
      ...NOT_FOUND,
      description: 'The request does not exist (ACCESS_REQUEST.NOT_FOUND).',
      examples: [SPEND_ERROR_EXAMPLES.REQUEST_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The request has no spend step open (SPEND.NO_SPEND_STEP), the step is decided (SPEND.STEP_NOT_PENDING), the request cannot be checked now (SPEND.NOT_CHECKABLE), or it was checked again and went back to its head (SPEND.RECHECKED_RETURNED_TO_HEAD or SPEND.RECHECKED_RETURNED_TO_REQUESTER for a one-step request, with the reasons: OVER_RESERVE, NO_APPROVED_BUDGET, PRICE_EXPIRED, RESERVE_UNCONFIRMED; never RESERVE_DRAW_OVER_CAP, the cap of the reserve is judged on a first check only), or the commitment of the approval could not be held (BUDGET.COMMITMENT_NOT_HOLDABLE, BUDGET.COMMITMENT_EXISTS: a safety net after the check of the budget; nothing was decided).',
      examples: [
        SPEND_ERROR_EXAMPLES.NO_SPEND_STEP,
        SPEND_ERROR_EXAMPLES.STEP_NOT_PENDING,
        SPEND_ERROR_EXAMPLES.NOT_CHECKABLE,
        SPEND_ERROR_EXAMPLES.RECHECKED_RETURNED_TO_HEAD,
        SPEND_ERROR_EXAMPLES.RECHECKED_RETURNED_TO_REQUESTER,
        SPEND_ERROR_EXAMPLES.COMMITMENT_NOT_HOLDABLE,
        SPEND_ERROR_EXAMPLES.COMMITMENT_EXISTS,
        SPEND_ERROR_EXAMPLES.GROUP_USES_LINES,
        CHECKLIST_ERROR_EXAMPLES.VERSION_CHANGED,
        CHECKLIST_ERROR_EXAMPLES.NOT_IN_FORCE,
      ],
    },
    INVALID_SPEND_DECISION,
  )
  async decide(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: IdParamDto,
    @Body() body: SpendDecisionBodyDto,
  ) {
    try {
      const result = await this.decisions.decide(actor, params.id, body, undefined, {
        mode: body.decision === 'APPROVE' ? 'ENFORCE' : 'SKIP',
        confirmations: body.confirmations ?? [],
      });
      if (result.status === 'BOUNCED') throw toRecheckedApiException(result.reasons, result.to, result.overBy);

      return { spendApproval: await this.views.detail(actor, params.id) };
    } catch (error) {
      throw toPolicyCrossCheckApiException(toSpendApiException(error));
    }
  }

  @Post('spend-batches/:id/decisions')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'spendBatchDecide', summary: 'Approve or refuse the requests of a batch together' })
  @ApiSuccessResponse(BatchDecisionResponseDto, {
    message: 'SPEND_BATCH.DECIDED',
    description:
      'Before approval, unconfirmed holdings conflicts prevent every item write: affected eligible members report CROSS_CHECK_UNCONFIRMED with mismatches, other eligible members report CROSS_CHECK_PENDING. Existing guard reasons take priority and expose no holdings. Resend with confirmations; each request checks holdings again under its own lock and a new conflict skips that request. Answers one checklist for the whole batch and approves or refuses the requests chosen of a batch the caller holds, one by one in the order given, or sends the whole batch back to the head (RETURN: every request the caller holds of it, with the reason of the answers No; the head drops the request at fault and sends a new batch). Each is checked and decided on its own, with its own record and the same answers. One that is not in the batch or is not the caller one, has no spend step, went back to its head when checked again (the requester and the head are told), or could not hold its commitment (COMMITMENT_NOT_HOLDABLE) is skipped with its reason and the others go on. A request the database could not complete for a moment answers RETRYABLE (TRANSIENT_FAILURE): it may not have been written (a connection lost while the change was being saved leaves that open), so send the batch again; the others of the batch were decided. When a batch is sent again, a request the caller already decided with the same decision answers the outcome it was given with the reason ALREADY_DECIDED and nothing more is written; one decided otherwise stays skipped (NO_SPEND_STEP). A refusal gives one reason for all.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The batch does not exist, or the caller holds nothing of it (SPEND.BATCH_NOT_FOUND).',
      examples: [SPEND_ERROR_EXAMPLES.BATCH_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The policy has a newer version in force than the checklist the caller answered (POLICY.VERSION_CHANGED), or has no version in force at the step (POLICY.NOT_IN_FORCE): nothing is decided.',
      examples: [CHECKLIST_ERROR_EXAMPLES.VERSION_CHANGED, CHECKLIST_ERROR_EXAMPLES.NOT_IN_FORCE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR; a refusal or a return with no reason and no answer No to take it from has issues[0].path = reason), the checklist is not answered in full (POLICY.CHECKLIST_INCOMPLETE), or an answer is No and the decision approves (POLICY.CHECKLIST_HAS_NO): nothing is decided.',
      examples: [VALIDATION_EXAMPLE, CHECKLIST_ERROR_EXAMPLES.INCOMPLETE, CHECKLIST_ERROR_EXAMPLES.HAS_NO],
    },
  )
  async decideBatch(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: IdParamDto,
    @Body() body: BatchDecisionBodyDto,
  ) {
    try {
      return { results: await this.batchDecisions.decide(actor, params.id, body) };
    } catch (error) {
      throw toSpendApiException(error);
    }
  }
}
