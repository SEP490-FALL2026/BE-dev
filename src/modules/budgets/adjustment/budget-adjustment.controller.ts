import { Body, Controller, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
  fallbackExample,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  CONFIRMATION_ERROR_EXAMPLES as CONFIRMATION,
  toConfirmationApiException,
} from '../../identity-access/public/confirmation.http-errors';
import {
  AdjustmentIdParamDto,
  AdjustmentListResponseDto,
  AdjustmentQueryDto,
  AdjustmentResponseDto,
  CreateAdjustmentBodyDto,
  DecideAdjustmentBodyDto,
  TransferChallengeBodyDto,
  TransferChallengeResponseDto,
} from './budget-adjustment.dto';
import {
  BUDGET_ADJUSTMENT_ERROR_EXAMPLES as EXAMPLES,
  toBudgetAdjustmentApiException,
} from './budget-adjustment.http-errors';
import { BudgetAdjustmentCreateService } from './budget-adjustment-create.service';
import { BudgetAdjustmentDecisionService } from './budget-adjustment-decision.service';
import { BudgetAdjustmentQueryService } from './budget-adjustment-query.service';
import { BudgetTransferConfirmationService } from './budget-transfer-confirmation.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const DECIDER_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only the spending approver reaches this route (AUTHORIZATION.FORBIDDEN).',
  examples: [FORBIDDEN_EXAMPLE],
} as const;

const FINANCE_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only Finance makes a transfer.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;

const TRANSFER_NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description:
    'A Cost Center the transfer names does not exist (BUDGET.COST_CENTER_NOT_FOUND) or the request it answers does not (BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND).',
  examples: [EXAMPLES.COST_CENTER_NOT_FOUND, EXAMPLES.REQUEST_NOT_FOUND],
} as const;

const TRANSFER_CONFLICT =
  'The budget cycle of the year is not open yet (BUDGET_CYCLE.NOT_OPEN) or still takes proposals, so no budget of the year is made to adjust (BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED: asked once the cycle is locked, the day after its submission deadline); the Cost Center that receives was retired (FINANCE.SETUP_INCOMPLETE), has a version of the year still being decided (BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT) or a proposal that waits for its version (BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION); or the request it answers was answered already (BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN, details.state)';

const TRANSFER_CONFLICT_EXAMPLES = [
  EXAMPLES.CYCLE_NOT_OPEN,
  EXAMPLES.CYCLE_NOT_LOCKED,
  EXAMPLES.FINANCE_SETUP_INCOMPLETE,
  EXAMPLES.VERSION_IN_FLIGHT,
  EXAMPLES.BUDGET_IN_PREPARATION,
  EXAMPLES.REQUEST_NOT_OPEN,
] as const;

const TRANSFER_REFUSED =
  'The body is invalid (VALIDATION_ERROR; also an amount that is not a plain number), the kind is retired (SUPPLEMENT, RETURN, CEILING_REDUCTION: BUDGET_ADJUSTMENT.KIND_RETIRED, details.kind), the amount has more decimals than the reporting currency allows (MONEY_SCALE_EXCEEDED) or is below nothing or too large (MONEY_OUT_OF_RANGE), the year has ended (BUDGET.YEAR_ENDED), the transfer has missing or stray department sides, a pool transfer has transferReason, or its amount is nothing (BUDGET_ADJUSTMENT.INVALID_SHAPE), it does not match the request it answers (BUDGET_ADJUSTMENT_REQUEST.MISMATCH, details.field), it would leave the Cost Center that gives below its forecast (BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR) or give more than its base (BUDGET_ADJUSTMENT.OVER_BASE), a transfer for COST_CENTER_CHANGE is more than what is left after what the Cost Center used (BUDGET_ADJUSTMENT.OVER_REMAINING), a pool withdrawal exceeds effective reserve minus ended-month pool spending (BUDGET_ADJUSTMENT.OVER_POOL_REMAINING, details.poolRemaining and details.poolSpent), or the Cost Center has no budget to give from (BUDGET_ADJUSTMENT.NO_BUDGET)';

const TRANSFER_REFUSED_EXAMPLES = [
  VALIDATION_EXAMPLE,
  EXAMPLES.KIND_RETIRED,
  EXAMPLES.MONEY_SCALE_EXCEEDED,
  EXAMPLES.MONEY_OUT_OF_RANGE,
  EXAMPLES.YEAR_ENDED,
  EXAMPLES.INVALID_SHAPE,
  EXAMPLES.REQUEST_MISMATCH,
  EXAMPLES.BELOW_FORECAST_FLOOR,
  EXAMPLES.OVER_BASE,
  EXAMPLES.OVER_REMAINING,
  EXAMPLES.OVER_POOL_REMAINING,
  EXAMPLES.NO_BUDGET,
] as const;

/** The errors of the adjustment routes that confirm with a code: the code's own first, then the adjustments'. */
const toTransferApiException = (error: unknown): unknown =>
  toConfirmationApiException(error) ?? toBudgetAdjustmentApiException(error);

/**
 * The adjustments of the budget in the year: Finance transfers money between two Cost Centers on any day with the reason, and what the budget of a Cost Center is from then on
 * is its approved version with what was adjusted (the effective budget). Finance and the spending approver read every adjustment; a manager reads the ones that give to or
 * take from the Cost Center of their own department.
 */
@ApiTags('budget-adjustments')
@Controller({ path: 'budget-adjustments', version: '1' })
export class BudgetAdjustmentController {
  constructor(
    private readonly creations: BudgetAdjustmentCreateService,
    private readonly decisions: BudgetAdjustmentDecisionService,
    private readonly queries: BudgetAdjustmentQueryService,
    private readonly transfers: BudgetTransferConfirmationService,
  ) {}

  @Post()
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetAdjustmentCreate', summary: 'Transfer budget between two Cost Centers' })
  @ApiSuccessResponse(AdjustmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ADJUSTMENT.CREATED',
    description:
      'Finance makes the transfer at once, with the reason and the code sent by budgetAdjustmentTransferChallengeCreate for exactly this content: it is APPROVED as it is made, decided by Finance. TRANSFER moves between two departments, TO_SHARED_POOL names only the giving department, FROM_SHARED_POOL names only the receiving department. Pool withdrawals leave the effective reserve at least equal to pool spending from ended months; the running month is not included. Pool transfers cannot name transferReason or adjustmentRequestId (VALIDATION_ERROR for the request id). TRANSFER may use COST_CENTER_CHANGE when a department changed its Cost Center. The Cost Center that gives is never left with less than the forecast of the end of its year and never gives more than its base; a transfer for COST_CENTER_CHANGE is not held to the forecast but moves only what is left of the budget of the old Cost Center after what it used. A Cost Center that receives and has no budget of the year is given the approved version of origin ADJUSTMENT. With adjustmentRequestId the request of the head becomes TRANSFERRED. The spending approver and the heads of the department sides are told; the pool has no recipient.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    FINANCE_ONLY,
    TRANSFER_NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: `${TRANSFER_CONFLICT}; or the confirmation code is already being processed (CONFIRMATION.CODE_IN_PROGRESS).`,
      examples: [...TRANSFER_CONFLICT_EXAMPLES, CONFIRMATION.CODE_IN_PROGRESS],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: `${TRANSFER_REFUSED}. Or the code does not confirm the transfer: the statement is not accepted (CONFIRMATION.STATEMENT_NOT_ACCEPTED) or has changed (CONFIRMATION.STATEMENT_OUTDATED), the code is wrong (CONFIRMATION.CODE_INVALID, details.attemptsLeft), locked after 5 wrong attempts (CONFIRMATION.CODE_LOCKED), no longer usable (CONFIRMATION.CODE_EXPIRED) or sent for another content (CONFIRMATION.SUBJECT_MISMATCH).`,
      examples: [
        ...TRANSFER_REFUSED_EXAMPLES,
        CONFIRMATION.STATEMENT_NOT_ACCEPTED,
        CONFIRMATION.STATEMENT_OUTDATED,
        CONFIRMATION.CODE_INVALID,
        CONFIRMATION.CODE_LOCKED,
        CONFIRMATION.CODE_EXPIRED,
        CONFIRMATION.SUBJECT_MISMATCH,
      ],
    },
  )
  async create(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: CreateAdjustmentBodyDto) {
    try {
      return await this.creations.create(actor, body);
    } catch (error) {
      throw toTransferApiException(error);
    }
  }

  @Post('confirmation-challenges')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'budgetAdjustmentTransferChallengeCreate',
    summary: 'Send the email code of a transfer',
  })
  @ApiSuccessResponse(TransferChallengeResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT',
    description:
      'The body is the transfer without the code fields. Everything budgetAdjustmentCreate checks is checked, and no adjustment is written; then a 6-digit code bound to this exact content is sent to the login email of Finance, with the statement to accept. A new code closes the one sent before.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    FINANCE_ONLY,
    TRANSFER_NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: `${TRANSFER_CONFLICT}; or Finance has no login email (CONFIRMATION.NO_LOGIN_EMAIL).`,
      examples: [...TRANSFER_CONFLICT_EXAMPLES, CONFIRMATION.NO_LOGIN_EMAIL],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: `${TRANSFER_REFUSED}.`,
      examples: [...TRANSFER_REFUSED_EXAMPLES],
    },
    {
      status: HttpStatus.TOO_MANY_REQUESTS,
      description:
        'Resend cooldown (60 s), the hourly limit of codes of one transfer (5) or of the account (20) (CONFIRMATION.RATE_LIMITED, details.retryAfterSeconds). Too many requests to this route from this address also answer 429 (HTTP_TOO_MANY_REQUESTS).',
      examples: [CONFIRMATION.RATE_LIMITED, fallbackExample(HttpStatus.TOO_MANY_REQUESTS)],
    },
  )
  async sendCode(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: TransferChallengeBodyDto) {
    try {
      return await this.transfers.issue(actor, body);
    } catch (error) {
      throw toTransferApiException(error);
    }
  }

  @Get()
  @RequireRoles('FINANCE', 'SPENDING_APPROVER', 'MANAGER')
  @ApiOperation({ operationId: 'budgetAdjustmentList', summary: 'List the adjustments of the budget' })
  @ApiSuccessResponse(AdjustmentListResponseDto, {
    message: 'BUDGET_ADJUSTMENT.LISTED',
    description:
      'A page of the adjustments, the latest first, with who asked, who decided and why. Finance and the spending approver read every adjustment; a manager reads the ones that give to or take from the Cost Center of their own department, and a department with no Cost Center reads none.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance, the spending approver and the manager of a department read the adjustments.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The query is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: AdjustmentQueryDto) {
    try {
      return await this.queries.list(actor, query);
    } catch (error) {
      throw toBudgetAdjustmentApiException(error);
    }
  }

  @Post(':id/decision')
  @RequireRoles('SPENDING_APPROVER')
  @ApiOperation({
    operationId: 'budgetAdjustmentDecide',
    summary: 'Retired: adjustments are no longer decided',
    deprecated: true,
  })
  @ApiSuccessResponse(AdjustmentResponseDto, {
    message: 'BUDGET_ADJUSTMENT.DECIDED',
    description:
      'Never answered: Finance makes a transfer at once and the spending approver is only told of it, so every call is refused (BUDGET_ADJUSTMENT.DECISION_RETIRED). The route is kept so that a client that still calls it is told why.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    DECIDER_ONLY,
    {
      status: HttpStatus.CONFLICT,
      description: 'Adjustments are no longer decided (BUDGET_ADJUSTMENT.DECISION_RETIRED).',
      examples: [EXAMPLES.DECISION_RETIRED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The body or the id is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  // The id and the body are still declared, so that the pipe validates them and the contract of the retired route reads as before; nothing reads them.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async decide(@Param() _params: AdjustmentIdParamDto, @Body() _body: DecideAdjustmentBodyDto) {
    try {
      return await this.decisions.decide();
    } catch (error) {
      throw toBudgetAdjustmentApiException(error);
    }
  }
}
