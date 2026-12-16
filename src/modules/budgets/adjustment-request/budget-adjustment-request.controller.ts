import { Body, Controller, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BUDGET_ADJUSTMENT_ERROR_EXAMPLES as ADJUSTMENT } from '../adjustment/budget-adjustment.http-errors';
import { BUDGET_ATTACHMENT_ERROR_EXAMPLES as ATTACHMENT } from '../attachment/budget-attachment.http-errors';
import { BUDGET_ERROR_EXAMPLES as BUDGET } from '../budget/budget.http-errors';
import {
  AdjustmentRequestIdParamDto,
  AdjustmentRequestListResponseDto,
  AdjustmentRequestQueryDto,
  AdjustmentRequestResponseDto,
  CreateAdjustmentRequestBodyDto,
  DeclineAdjustmentRequestBodyDto,
} from './budget-adjustment-request.dto';
import {
  BUDGET_ADJUSTMENT_REQUEST_ERROR_EXAMPLES as EXAMPLES,
  toBudgetAdjustmentRequestApiException,
} from './budget-adjustment-request.http-errors';
import { BudgetAdjustmentRequestService } from './budget-adjustment-request.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;

/** The requests of the heads for a transfer of the budget of their Cost Center, either way (budget-review-v2 R2). */
@ApiTags('budget-adjustment-requests')
@Controller({ path: 'budget-adjustment-requests', version: '1' })
export class BudgetAdjustmentRequestController {
  constructor(private readonly requests: BudgetAdjustmentRequestService) {}

  @Post()
  @RequireRoles('MANAGER')
  @ApiOperation({ operationId: 'budgetAdjustmentRequestCreate', summary: 'Propose a budget transfer to Finance' })
  @ApiSuccessResponse(AdjustmentRequestResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ADJUSTMENT_REQUEST.SUBMITTED',
    description:
      'A head proposes, with the reason, to move what is left of the Cost Center of a department they head to another Cost Center (GIVE, counterpartCostCenterId), or asks to receive (ASK, with no counterpart: Finance picks the source), for a year that has not ended and whose budget cycle is locked. A GIVE needs a current budget of the year. An ASK needs none, but a Cost Center without one must be ready to receive: no version of the year still being decided and no proposal waiting for its version. One request waits for each Cost Center and year. It changes no budget: Finance is told, and makes a transfer from it (budgetAdjustmentCreate with adjustmentRequestId) or declines it.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Only the manager of a department proposes (AUTHORIZATION.FORBIDDEN), and only for the Cost Center of a department they head (BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_HEAD],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The counterpart Cost Center does not exist (BUDGET.COST_CENTER_NOT_FOUND).',
      examples: [ADJUSTMENT.COST_CENTER_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The budget cycle of the year is not open (BUDGET_CYCLE.NOT_OPEN) or still takes proposals (BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED); the counterpart of a GIVE, or the Cost Center of an ASK, was retired (FINANCE.SETUP_INCOMPLETE); the Cost Center of an ASK has no budget of the year and a version of it is still being decided (BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT) or a proposal waits for its version (BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION); or a request of the Cost Center and year already waits (BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS, details.requestId).',
      examples: [
        ADJUSTMENT.CYCLE_NOT_OPEN,
        ADJUSTMENT.CYCLE_NOT_LOCKED,
        ADJUSTMENT.FINANCE_SETUP_INCOMPLETE,
        ADJUSTMENT.VERSION_IN_FLIGHT,
        ADJUSTMENT.BUDGET_IN_PREPARATION,
        EXAMPLES.OPEN_EXISTS,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR; a GIVE with no counterpart or its own Cost Center, an ASK with a counterpart or missing attachmentIds/formAttachmentId, or a GIVE with attachments), the amount has more decimals than the reporting currency allows (MONEY_SCALE_EXCEEDED), is too large (MONEY_OUT_OF_RANGE) or is not above nothing (BUDGET_ADJUSTMENT.INVALID_SHAPE), the reporting currency is not VND for BM-10 (BUDGET.CURRENCY_NOT_REPORTING), an ASK attachment cannot be attached (BUDGET_ATTACHMENT.NOT_ATTACHABLE), the BM-10 workbook is invalid or does not match the amount (BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID), the year has ended (BUDGET.YEAR_ENDED) or the Cost Center of a GIVE has no current budget of the year (BUDGET_ADJUSTMENT.NO_BUDGET).',
      examples: [
        VALIDATION_EXAMPLE,
        ADJUSTMENT.MONEY_SCALE_EXCEEDED,
        ADJUSTMENT.MONEY_OUT_OF_RANGE,
        ADJUSTMENT.INVALID_SHAPE,
        BUDGET.CURRENCY_NOT_REPORTING,
        ATTACHMENT.NOT_ATTACHABLE,
        EXAMPLES.FORM_INVALID,
        ADJUSTMENT.YEAR_ENDED,
        ADJUSTMENT.NO_BUDGET,
      ],
    },
  )
  async create(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: CreateAdjustmentRequestBodyDto) {
    try {
      return await this.requests.submit(actor, body);
    } catch (error) {
      throw toBudgetAdjustmentRequestApiException(error);
    }
  }

  @Get()
  @RequireRoles('FINANCE', 'MANAGER')
  @ApiOperation({ operationId: 'budgetAdjustmentRequestList', summary: 'List the proposals of budget transfers' })
  @ApiSuccessResponse(AdjustmentRequestListResponseDto, {
    message: 'BUDGET_ADJUSTMENT_REQUEST.LISTED',
    description:
      'A page of the requests, the latest first. Finance reads every request; a manager reads those of the Cost Centers of the departments they head, and a department with no Cost Center reads none.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance and the manager of a department read the requests.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The query is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: AdjustmentRequestQueryDto) {
    try {
      return await this.requests.list(actor, query);
    } catch (error) {
      throw toBudgetAdjustmentRequestApiException(error);
    }
  }

  @Post(':id/decline')
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetAdjustmentRequestDecline', summary: 'Decline a proposal of a budget transfer' })
  @ApiSuccessResponse(AdjustmentRequestResponseDto, {
    message: 'BUDGET_ADJUSTMENT_REQUEST.DECLINED',
    description:
      'Finance declines a request that waits, with the reason; the head who sent it is told. Nothing in the budget changes.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    { status: HttpStatus.FORBIDDEN, description: 'Only Finance declines.', examples: [FORBIDDEN_EXAMPLE] },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The request does not exist (BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND).',
      examples: [ADJUSTMENT.REQUEST_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The request was answered already (BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN, details.state).',
      examples: [ADJUSTMENT.REQUEST_NOT_OPEN],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The body or the id is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async decline(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: AdjustmentRequestIdParamDto,
    @Body() body: DeclineAdjustmentRequestBodyDto,
  ) {
    try {
      return await this.requests.decline(actor, params.id, body);
    } catch (error) {
      throw toBudgetAdjustmentRequestApiException(error);
    }
  }
}
