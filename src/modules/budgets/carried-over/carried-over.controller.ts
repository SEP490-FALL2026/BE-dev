import { Controller, Get, HttpStatus, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRolesOrGrants } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { BUDGET_ERROR_EXAMPLES as EXAMPLES, toBudgetApiException } from '../budget/budget.http-errors';
import { CycleYearParamDto } from '../cycle/cycle.dto';
import { CarriedOverQueryDto, CarriedOverResponseDto } from './carried-over.dto';
import { CarriedOverService } from './carried-over.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;

/** Reconciliation route for requests carrying amounts into a budget cycle year (`SPEC §4.2.4`). */
@ApiTags('budget-cycles')
@Controller({ path: 'budget-cycles', version: '1' })
export class CarriedOverController {
  constructor(private readonly carriedOver: CarriedOverService) {}

  @Get(':year/carried-over')
  @RequireRolesOrGrants(['FINANCE', 'SPENDING_APPROVER', 'MANAGER'], ['MANAGER'])
  @ApiOperation({
    operationId: 'budgetCycleCarriedOverList',
    summary: 'List requests carrying amounts into a budget cycle for a Cost Center',
  })
  @ApiSuccessResponse(CarriedOverResponseDto, {
    message: 'BUDGET_CYCLE.CARRIED_OVER_LISTED',
    description:
      'Paginated APPROVED and PENDING_SPEND requests carrying into the year for the named Cost Center, sorted by group then requestId, with totals matching carriedOverNextYear and pendingCarriedOver.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Caller is not Finance, the spending approver, or a head, or a head asks for a Cost Center that is not theirs (BUDGET.NOT_YOUR_COST_CENTER).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The budget cycle of the year does not exist (BUDGET.CYCLE_NOT_FOUND).',
      examples: [EXAMPLES.CYCLE_NOT_FOUND],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The year or the query is invalid (VALIDATION_ERROR, including missing costCenterId).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: CycleYearParamDto,
    @Query() query: CarriedOverQueryDto,
  ) {
    try {
      return await this.carriedOver.list(actor, params.year, query);
    } catch (error) {
      throw toBudgetApiException(error);
    }
  }
}
