import { SPEND_ERROR_EXAMPLES } from '../spend/spend.http-errors';
import { CHECKLIST_ERROR_EXAMPLES } from '../../policies/public/policy-checklist.http-errors';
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
import { AccessRequestQueryService } from '../request-view/access-request-query.service';
import { RequestIdParamDto } from '../access-request/access-request.dto';
import { toWire } from '../request-view/access-request.mapper';
import { ApprovalDetailResponseDto } from '../spend-approval-view/spend-approval.dto';
import { SpendApprovalViewService } from '../spend-approval-view/spend-approval-view.service';
import { toRecheckedApiException } from '../spend/spend.http-errors';
import {
  LineNeedDecisionBodyDto,
  LineParamsDto,
  LineSpendDecisionBodyDto,
  LineWithdrawBodyDto,
} from '../group-request/group-decision.dto';
import { GroupLineQueryService } from './group-line-query.service';
import { GroupNeedDecisionService } from './group-need-decision.service';
import { LinesQueryDto, LinesResponseDto, GroupResponseDto } from '../group-request/group-request.dto';
import { GROUP_REQUEST_ERROR_EXAMPLES, toGroupRequestApiException } from '../group-request/group-request.http-errors';
import { GroupSpendDecisionService } from './group-spend-decision.service';
import { GroupWithdrawalService } from '../group-request/group-withdrawal.service';

import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { PolicyCrossCheckUnconfirmedError } from '../policy-cross-check/policy-cross-check.errors';
import { toPolicyCrossCheckApiException } from '../policy-cross-check/policy-cross-check.http-errors';

function groupCrossCheckExample(stepCode: '1.2' | '1.7') {
  return errorExampleOf(
    toPolicyCrossCheckApiException(
      new PolicyCrossCheckUnconfirmedError([
        {
          requestId: 'request_example',
          lineEmployeeId: 'employee_example',
          questionCode: `${stepCode}-08`,
          systemResult: 'FAIL',
          factCode: 'SAME_GROUP_HELD',
          answer: 'YES',
          heldPlanName: 'Design Pro',
          groupName: 'Design',
        },
      ]),
    ),
  );
}

const INVALID_GROUP_NEED = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description:
    'The body is invalid (VALIDATION_ERROR: a refusal or a return with no reason and no answer No to take it from (issues[0].path = reason), a person twice, a group sent back in part); the decision leaves out people of the step or names others (GROUP_REQUEST.LINES_MISMATCH, with who); the checklist is not answered in full (POLICY.CHECKLIST_INCOMPLETE) or an answer is No and somebody is approved (POLICY.CHECKLIST_HAS_NO). Nothing is saved. Conflicting holdings of an approved person require confirmations for that employee and question (POLICY.CROSS_CHECK_UNCONFIRMED; details.mismatches[].employeeId). Nothing is saved until all approved conflicting people are confirmed. Refused or returned people are not cross-checked; budget and reserve rules still apply.',
  examples: [
    VALIDATION_EXAMPLE,
    GROUP_REQUEST_ERROR_EXAMPLES.LINES_MISMATCH,
    CHECKLIST_ERROR_EXAMPLES.INCOMPLETE,
    CHECKLIST_ERROR_EXAMPLES.HAS_NO,
    groupCrossCheckExample('1.2'),
  ],
} as const;

const INVALID_GROUP_SPEND = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description:
    'The body is invalid (VALIDATION_ERROR: a refusal or a return with no reason and no answer No to take it from (issues[0].path = reason), a group sent back in part); the decision leaves out people whose need is confirmed or names others (GROUP_REQUEST.LINES_MISMATCH, with who); the checklist is not answered in full (POLICY.CHECKLIST_INCOMPLETE) or an answer is No and somebody is approved (POLICY.CHECKLIST_HAS_NO). Conflicting holdings of an approved person require confirmations for that employee and question (POLICY.CROSS_CHECK_UNCONFIRMED; details.mismatches[].employeeId). Nothing is saved until all approved conflicting people are confirmed. Refused or returned people are not cross-checked; budget and reserve rules still apply.',
  examples: [
    VALIDATION_EXAMPLE,
    GROUP_REQUEST_ERROR_EXAMPLES.LINES_MISMATCH,
    CHECKLIST_ERROR_EXAMPLES.INCOMPLETE,
    CHECKLIST_ERROR_EXAMPLES.HAS_NO,
    groupCrossCheckExample('1.7'),
  ],
} as const;

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description:
    'The request does not exist, is not a request for a group, or the caller has no part in it (ACCESS_REQUEST.NOT_FOUND).',
  examples: [GROUP_REQUEST_ERROR_EXAMPLES.REQUEST_NOT_FOUND],
} as const;

/**
 * The people of a request for a group, one by one (`US-05-17`): what became of each and why, the decisions of the need and of the
 * spend on them, and the withdrawal of one of them. Each person is decided and ends apart from the others, in one decision that
 * covers every person of a step.
 */
@ApiTags('group-requests')
@Controller({ path: 'access-requests', version: '1' })
export class GroupLinesController {
  constructor(
    private readonly lines: GroupLineQueryService,
    private readonly needs: GroupNeedDecisionService,
    private readonly spends: GroupSpendDecisionService,
    private readonly withdrawals: GroupWithdrawalService,
    private readonly queries: AccessRequestQueryService,
    private readonly approvals: SpendApprovalViewService,
  ) {}

  @Get(':id/lines')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestLineList', summary: 'List the people of a request for a group' })
  @ApiSuccessResponse(LinesResponseDto, {
    message: 'GROUP_REQUEST.LINES_LISTED',
    description:
      'The people of a request for a group in the order they were named, each with the state of their own, the step that holds them, what each costs, what was decided for them at the need and the spend, the share of the commitment they stand for once approved, and how and why they ended. The sender, whoever holds a step, the head today of its department, an IT Admin, a spending approver once a spend step was opened on it and Finance once its spend was approved see every person; a person the request is for sees only their own line, and the Super Admin none.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, NOT_FOUND, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The id or the query is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async list(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: RequestIdParamDto,
    @Query() query: LinesQueryDto,
  ) {
    try {
      return await this.lines.page(actor, params.id, query);
    } catch (error) {
      throw toGroupRequestApiException(error);
    }
  }

  @Post(':id/line-need-decisions')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestLineNeedDecide', summary: 'Decide the need of the people of a step' })
  @ApiSuccessResponse(GroupResponseDto, {
    message: 'GROUP_REQUEST.NEED_DECIDED',
    description:
      'The person who holds a need step answers one checklist of the policy in force for the whole group and decides all the people of that step at once, approving some and refusing others, each refusal with its reason (or the reason taken from the answers No); with an answer No nobody can be approved, and the group can be sent back to its sender as a whole (RETURN for every person), who adds what is missing and sends it again. A person who holds a seat of the plan since the request was sent is not approved. The step gets its electronic approval record and each person a decision of their own. When no person waits for a need any more the request is priced again for those who remain and goes on to be sent as spend, or ends when every person was refused.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'The caller asked for the request or is one of the people of the step (ACCESS_REQUEST.OWN_REQUEST), or does not hold the step (ACCESS_REQUEST.NOT_THE_ASSIGNEE).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.NEED_OWN_REQUEST, GROUP_REQUEST_ERROR_EXAMPLES.NEED_NOT_THE_ASSIGNEE],
    },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The step is not pending (ACCESS_REQUEST.STEP_NOT_PENDING), a person approved holds a seat of the plan now (GROUP_REQUEST.LINE_HOLDS_ACCESS, with the people): the person who decides refuses that line and the others are not touched; or the policy has a newer version in force than the checklist answered (POLICY.VERSION_CHANGED), or has no version in force at the step (POLICY.NOT_IN_FORCE).',
      examples: [
        GROUP_REQUEST_ERROR_EXAMPLES.NEED_STEP_NOT_PENDING,
        GROUP_REQUEST_ERROR_EXAMPLES.LINE_HOLDS_ACCESS,
        CHECKLIST_ERROR_EXAMPLES.VERSION_CHANGED,
        CHECKLIST_ERROR_EXAMPLES.NOT_IN_FORCE,
      ],
    },
    INVALID_GROUP_NEED,
  )
  async decideNeed(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: RequestIdParamDto,
    @Body() body: LineNeedDecisionBodyDto,
  ) {
    try {
      const record = await this.needs.decide(actor, params.id, body);

      return { request: toWire(await this.queries.view(record)) };
    } catch (error) {
      throw toPolicyCrossCheckApiException(toGroupRequestApiException(error));
    }
  }

  @Post(':id/line-spend-decisions')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'spendApprovalLineDecide', summary: 'Decide the spend of the people of a request' })
  @ApiSuccessResponse(ApprovalDetailResponseDto, {
    message: 'SPEND_APPROVAL.LINES_DECIDED',
    description:
      'The person the spend step is given to answers one checklist for the group and decides all the people whose need is confirmed at once (or sends the whole group back to its head, RETURN), approving some and refusing others, each refusal with its reason. The request is checked again on the people approved and the decision is made on that check, which is kept with it; a request that has less money than it costs in a year of the budget, or none, cannot be approved. One commitment is held for each year, the sum of the part of the people approved, and each person stands for a share of it. A request that does not pass the check again, or whose data is at fault, goes back to its head; nobody is decided then.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'The caller does not hold the step (SPEND.NOT_THE_ASSIGNEE) or asked for the request or is one of its people (SPEND.OWN_REQUEST).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.SPEND_NOT_THE_ASSIGNEE, GROUP_REQUEST_ERROR_EXAMPLES.SPEND_OWN_REQUEST],
    },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The request has no spend step open (SPEND.NO_SPEND_STEP), the step is decided (SPEND.STEP_NOT_PENDING), the request cannot be checked now (SPEND.NOT_CHECKABLE), or it was checked again on the people approved and went back to its head (SPEND.RECHECKED_RETURNED_TO_HEAD or SPEND.RECHECKED_RETURNED_TO_REQUESTER for a one-step request, with the reasons: OVER_RESERVE, NO_APPROVED_BUDGET, PRICE_EXPIRED, RESERVE_UNCONFIRMED; never RESERVE_DRAW_OVER_CAP, the cap of the reserve is judged on a first check only), or the commitment of the approval could not be held (BUDGET.COMMITMENT_NOT_HOLDABLE, BUDGET.COMMITMENT_EXISTS: a safety net after the check of the budget; nothing was decided).',
      examples: [
        GROUP_REQUEST_ERROR_EXAMPLES.NO_SPEND_STEP,
        GROUP_REQUEST_ERROR_EXAMPLES.NOT_CHECKABLE,
        GROUP_REQUEST_ERROR_EXAMPLES.RECHECKED_RETURNED_TO_HEAD,
        SPEND_ERROR_EXAMPLES.RECHECKED_RETURNED_TO_REQUESTER,
        SPEND_ERROR_EXAMPLES.COMMITMENT_NOT_HOLDABLE,
        SPEND_ERROR_EXAMPLES.COMMITMENT_EXISTS,
        CHECKLIST_ERROR_EXAMPLES.VERSION_CHANGED,
        CHECKLIST_ERROR_EXAMPLES.NOT_IN_FORCE,
      ],
    },
    INVALID_GROUP_SPEND,
  )
  async decideSpend(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: RequestIdParamDto,
    @Body() body: LineSpendDecisionBodyDto,
  ) {
    try {
      const result = await this.spends.decide(actor, params.id, body);
      if (result.status === 'BOUNCED') throw toRecheckedApiException(result.reasons, result.to, result.overBy);

      return { spendApproval: await this.approvals.detail(actor, params.id) };
    } catch (error) {
      throw toPolicyCrossCheckApiException(toGroupRequestApiException(error));
    }
  }

  @Post(':id/lines/:employeeId/withdraw')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestLineWithdraw', summary: 'Withdraw one person of a request for a group' })
  @ApiSuccessResponse(GroupResponseDto, {
    message: 'GROUP_REQUEST.LINE_WITHDRAWN',
    description:
      'The sender withdraws one person only while their line still awaits the need, or while the request is sent back to add what is missing; after any decision the way back is a return once granted. The head of the department does too, with a reason, in the stages the head acts on. Before the spend nothing is held, and the request is priced again for those who remain. Once the spend is approved the share of that person goes back to the budget and nobody else’s does; a task nobody has worked is cancelled with its assignment (never failed), and when the grant had failed the person waits until the IT Admin cancels the task. The other people are not touched.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'The caller is not the sender, the person withdrawn included, and not the head in a stage the head acts on (ACCESS_REQUEST.NOT_REQUESTER).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.NOT_REQUESTER],
    },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'A decision was already taken on the person (ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION), nothing is left to withdraw (ACCESS_REQUEST.ALREADY_ENDED), the withdrawal waits for the IT Admin (ACCESS_REQUEST.WITHDRAWAL_PENDING), the task of the grant is being worked (ACCESS_REQUEST.GRANT_RUNNING), or the seat is real and the way back is a return (ACCESS_REQUEST.GRANT_COMPLETED). Nothing changes.',
      examples: [
        GROUP_REQUEST_ERROR_EXAMPLES.WITHDRAWAL_AFTER_DECISION,
        GROUP_REQUEST_ERROR_EXAMPLES.WITHDRAWAL_ALREADY_ENDED,
        GROUP_REQUEST_ERROR_EXAMPLES.WITHDRAWAL_PENDING,
        GROUP_REQUEST_ERROR_EXAMPLES.GRANT_RUNNING,
        GROUP_REQUEST_ERROR_EXAMPLES.GRANT_COMPLETED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR: a blank reason), or the head gives no reason (ACCESS_REQUEST.REASON_REQUIRED). Nothing is saved.',
      examples: [VALIDATION_EXAMPLE, GROUP_REQUEST_ERROR_EXAMPLES.REASON_REQUIRED],
    },
  )
  async withdrawLine(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: LineParamsDto,
    @Body() body: LineWithdrawBodyDto,
  ) {
    try {
      const record = await this.withdrawals.withdrawLine(actor, params.id, params.employeeId, body);

      return { request: toWire(await this.queries.view(record)) };
    } catch (error) {
      throw toGroupRequestApiException(error);
    }
  }
}
