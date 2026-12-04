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
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { InvoiceTaskQueryService } from './invoice-task-query.service';
import {
  InvoiceTaskIdParamDto,
  InvoiceTaskListQueryDto,
  InvoiceTaskListResponseDto,
  InvoiceTaskResponseDto,
} from './invoice-task.dto';
import { INVOICE_TASK_ERROR_EXAMPLES as EXAMPLES, toInvoiceTaskApiException } from './invoice-task.http-errors';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const INVALID = (what: string) => ({
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: `${what} is invalid (VALIDATION_ERROR).`,
  examples: [VALIDATION_EXAMPLE] as const,
});

/**
 * Read-only endpoints for periodic invoice submission tasks (SPEC S1.5).
 * Tasks are opened/closed automatically by the hourly sweep and invoice submission/return transactions.
 */
@ApiTags('invoice-tasks')
@Controller({ path: 'invoice-tasks', version: '1' })
export class InvoiceTaskController {
  constructor(private readonly query: InvoiceTaskQueryService) {}

  @Get()
  @RequireRoles('IT_ADMIN', 'FINANCE', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'invoiceTaskList', summary: 'List periodic invoice submission tasks' })
  @ApiSuccessResponse(InvoiceTaskListResponseDto, {
    message: 'INVOICE_TASK.LISTED',
    description:
      'A page of periodic invoice submission tasks ordered OPEN first, then by due date and id. IT Admins see only tasks they currently answer for; Finance and Super Admin see all tasks read-only.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only IT Admins, Finance, and Super Admin can read invoice tasks (AUTHORIZATION.FORBIDDEN).',
      examples: [FORBIDDEN_EXAMPLE],
    },
    INVALID('The query'),
  )
  list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: InvoiceTaskListQueryDto) {
    return this.query.list(actor, query);
  }

  @Get(':id')
  @RequireRoles('IT_ADMIN', 'FINANCE', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'invoiceTaskGet', summary: 'Get one periodic invoice submission task' })
  @ApiSuccessResponse(InvoiceTaskResponseDto, {
    message: 'INVOICE_TASK.FETCHED',
    description:
      'Details of one periodic invoice submission task including subject metadata, current assignee, and submitHint.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only IT Admins, Finance, and Super Admin can read invoice tasks (AUTHORIZATION.FORBIDDEN).',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'No visible invoice task has this id (INVOICE_TASK.NOT_FOUND).',
      examples: [EXAMPLES.NOT_FOUND],
    },
    INVALID('The id'),
  )
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: InvoiceTaskIdParamDto) {
    try {
      return await this.query.get(actor, params.id);
    } catch (error) {
      throw toInvoiceTaskApiException(error);
    }
  }
}
