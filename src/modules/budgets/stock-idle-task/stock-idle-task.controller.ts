import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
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
  StockIdleTaskIdParamDto,
  StockIdleTaskListResponseDto,
  StockIdleTaskOutcomeBodyDto,
  StockIdleTaskQueryDto,
  StockIdleTaskResponseDto,
} from './stock-idle-task.dto';
import { STOCK_IDLE_TASK_ERROR_EXAMPLES as EXAMPLES, toStockIdleTaskApiException } from './stock-idle-task.http-errors';
import { StockIdleTaskService } from './stock-idle-task.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const INVALID = (what: string) => ({
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: `${what} is invalid (VALIDATION_ERROR).`,
  examples: [VALIDATION_EXAMPLE] as const,
});

/**
 * The tasks a high idle cost of the shared pool or of a license lot gives the IT Admin who answers for it (budget-lite H5). The hourly pass
 * opens them; the assignee records an outcome. A task stops no purchase.
 */
@ApiTags('stock-idle-tasks')
@Controller({ path: 'stock-idle-tasks', version: '1' })
export class StockIdleTaskController {
  constructor(private readonly tasks: StockIdleTaskService) {}

  @Get()
  @RequireRoles('IT_ADMIN', 'FINANCE', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'stockIdleTaskList', summary: 'List the stock tasks of idle cost' })
  @ApiSuccessResponse(StockIdleTaskListResponseDto, {
    message: 'STOCK_IDLE_TASK.LISTED',
    description:
      'A page of the stock tasks, the open ones first and by due day, with the subject, the month, the idle share that opened it, who it is given to, whether it is overdue and what was recorded. A task is opened once for a subject and month, only when the subject has no open one, when the idle cost of an ended month is over 10 percent; it is due five working days later.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the IT Admins, Finance and the Super Admin read the stock tasks.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    INVALID('The query'),
  )
  list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: StockIdleTaskQueryDto) {
    return this.tasks.list(actor, query);
  }

  @Post(':id/outcome')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'stockIdleTaskOutcome', summary: 'Record the outcome of a stock task' })
  @ApiSuccessResponse(StockIdleTaskResponseDto, {
    message: 'STOCK_IDLE_TASK.OUTCOME_RECORDED',
    description:
      'The person the task is given to records REASSIGN or REDUCE_AT_NEXT_ADJUSTMENT with a note and the task is DONE. It is a record only: no seat is granted, taken back or reduced, and no purchase is stopped.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'The caller is not an IT Admin or the Super Admin (AUTHORIZATION.FORBIDDEN), or is not the person the task is given to (STOCK_IDLE_TASK.NOT_ASSIGNEE).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_ASSIGNEE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'No task has this id (STOCK_IDLE_TASK.NOT_FOUND).',
      examples: [EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The outcome is recorded already (STOCK_IDLE_TASK.ALREADY_DONE).',
      examples: [EXAMPLES.ALREADY_DONE],
    },
    INVALID('The id or the body'),
  )
  async outcome(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: StockIdleTaskIdParamDto,
    @Body() body: StockIdleTaskOutcomeBodyDto,
  ) {
    try {
      return await this.tasks.recordOutcome(actor, params.id, body);
    } catch (error) {
      throw toStockIdleTaskApiException(error);
    }
  }
}
