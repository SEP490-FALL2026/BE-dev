import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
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
import { AuditActionPageResponseDto, ListAuditActionsQueryDto } from './audit-action-catalog.dto';
import { auditActionPage } from './audit-action-catalog.policy';

const AUTH_ERRORS = [
  UNAUTHENTICATED_RESPONSE,
  {
    status: HttpStatus.FORBIDDEN,
    description: 'Only the Super Admin reads the audit action catalog.',
    examples: [FORBIDDEN_EXAMPLE],
  },
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
] as const;

const VALIDATION_ERROR = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: 'Invalid query parameters.',
  examples: [VALIDATION_EXAMPLE],
} as const;

/** Static catalog of registered audit actions paired with Vietnamese UI labels. */
@ApiTags('audit')
@Controller({ path: 'audit-actions', version: '1' })
export class AuditActionsController {
  @Get()
  @RequireRoles('SUPER_ADMIN')
  @ApiOperation({
    operationId: 'auditActionList',
    summary: 'List registered audit actions and their Vietnamese labels',
  })
  @ApiSuccessResponse(AuditActionPageResponseDto, {
    message: 'AUDIT.ACTIONS_LISTED',
    description: 'Paginated catalog of registered audit actions, sorted by module and action.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, VALIDATION_ERROR)
  list(@Query() query: ListAuditActionsQueryDto) {
    return auditActionPage(query);
  }
}
