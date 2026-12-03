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
import {
  AdjustmentIdParamDto,
  AdjustmentListResponseDto,
  AdjustmentQueryDto,
  AdjustmentResponseDto,
  CreateAdjustmentBodyDto,
  DecideAdjustmentBodyDto,
} from './budget-adjustment.dto';
import {
  BUDGET_ADJUSTMENT_ERROR_EXAMPLES as EXAMPLES,
  toBudgetAdjustmentApiException,
} from './budget-adjustment.http-errors';
import { BudgetAdjustmentCreateService } from './budget-adjustment-create.service';
import { BudgetAdjustmentDecisionService } from './budget-adjustment-decision.service';
import { BudgetAdjustmentQueryService } from './budget-adjustment-query.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const DECIDER_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only the spending approver reaches this route (AUTHORIZATION.FORBIDDEN).',
  examples: [FORBIDDEN_EXAMPLE],
} as const;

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
  ) {}

  @Post()
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetAdjustmentCreate', summary: 'Ask for an adjustment of the budget of the year' })
  @ApiSuccessResponse(AdjustmentResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_ADJUSTMENT.CREATED',
    description:
      'Finance asks, with the reason, to move money between two Cost Centers (TRANSFER, with COST_CENTER_CHANGE when a department changed its Cost Center); the other kinds are retired (BUDGET_ADJUSTMENT.KIND_RETIRED). The Cost Center that gives is never left with less than the forecast of the end of its year and never gives more than its base; a transfer for COST_CENTER_CHANGE is not held to the forecast but moves only what is left of the budget of the old Cost Center after what it used (BUDGET_ADJUSTMENT.OVER_REMAINING). The spending approver is told; nothing in the budget changes until the adjustment is approved.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance asks for an adjustment.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'A Cost Center the adjustment names does not exist (BUDGET.COST_CENTER_NOT_FOUND).',
      examples: [EXAMPLES.COST_CENTER_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The budget cycle of the year is not open yet (BUDGET_CYCLE.NOT_OPEN) or still takes proposals, so no budget of the year is made to adjust (BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED: asked once the cycle is locked, the day after its submission deadline); the Cost Center that receives was retired (FINANCE.SETUP_INCOMPLETE), has a version of the year still being decided (BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT) or a proposal that waits for its version (BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION).',
      examples: [
        EXAMPLES.CYCLE_NOT_OPEN,
        EXAMPLES.CYCLE_NOT_LOCKED,
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
        EXAMPLES.VERSION_IN_FLIGHT,
        EXAMPLES.BUDGET_IN_PREPARATION,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR; also an amount that is not a plain number), the kind is not TRANSFER (BUDGET_ADJUSTMENT.KIND_RETIRED, details.kind), the amount has more decimals than the reporting currency allows (MONEY_SCALE_EXCEEDED) or is below nothing or too large (MONEY_OUT_OF_RANGE), the year has ended (BUDGET.YEAR_ENDED), the transfer does not name two different Cost Centers or its amount is nothing (BUDGET_ADJUSTMENT.INVALID_SHAPE), it would leave the Cost Center that gives below its forecast (BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR) or give more than its base (BUDGET_ADJUSTMENT.OVER_BASE), a transfer for COST_CENTER_CHANGE is more than what is left after what the Cost Center used (BUDGET_ADJUSTMENT.OVER_REMAINING), or the Cost Center has no budget to give from (BUDGET_ADJUSTMENT.NO_BUDGET).',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.KIND_RETIRED,
        EXAMPLES.MONEY_SCALE_EXCEEDED,
        EXAMPLES.MONEY_OUT_OF_RANGE,
        EXAMPLES.YEAR_ENDED,
        EXAMPLES.INVALID_SHAPE,
        EXAMPLES.BELOW_FORECAST_FLOOR,
        EXAMPLES.OVER_BASE,
        EXAMPLES.OVER_REMAINING,
        EXAMPLES.NO_BUDGET,
      ],
    },
  )
  async create(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: CreateAdjustmentBodyDto) {
    try {
      return await this.creations.create(actor, body);
    } catch (error) {
      throw toBudgetAdjustmentApiException(error);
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
