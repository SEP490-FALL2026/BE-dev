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
import { BUDGET_ERROR_EXAMPLES } from '../budget/budget.http-errors';
import {
  DepartmentCyclesParamDto,
  DepartmentCyclesQueryDto,
  DepartmentCyclesResponseDto,
} from './department-cycles.dto';
import { departmentCycleNotFoundExample, toDepartmentCyclesApiException } from './department-cycles.http-errors';
import { DepartmentCyclesService } from './department-cycles.service';

@ApiTags('budget-cycles')
@Controller({ path: 'departments/:id/budget-cycles', version: '1' })
export class DepartmentCyclesController {
  constructor(private readonly cycles: DepartmentCyclesService) {}

  @Get()
  @RequireRolesOrGrants(['FINANCE', 'SPENDING_APPROVER', 'MANAGER'], ['MANAGER'])
  @ApiOperation({ operationId: 'departmentBudgetCycleList', summary: 'List the budget cycles of a department' })
  @ApiSuccessResponse(DepartmentCyclesResponseDto, {
    message: 'BUDGET_CYCLE.LISTED',
    description: 'A page of non-draft years by Cost Center, with the visible proposal and budget version statuses.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'A department head can read the budget cycles of their own department.',
      examples: [FORBIDDEN_EXAMPLE, BUDGET_ERROR_EXAMPLES.NOT_YOUR_COST_CENTER],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The department does not exist (DEPARTMENT.NOT_FOUND).',
      examples: [departmentCycleNotFoundExample],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The department id or pagination is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: DepartmentCyclesParamDto,
    @Query() query: DepartmentCyclesQueryDto,
  ) {
    try {
      return await this.cycles.list(actor, params.id, query);
    } catch (error) {
      throw toDepartmentCyclesApiException(error);
    }
  }
}
