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
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { toDashboardApiException } from '../section/dashboard-section.http-errors';
import { RevocationSlaQueryDto, RevocationSlaResponseDto, type RevocationSlaWire } from './revocation-sla.dto';
import { RevocationSlaQueryService } from './revocation-sla-query.service';

/** How fast rights are revoked for departures, transfers, and standalone revocation tasks against their deadlines. */
@ApiTags('reports')
@Controller({ path: 'reports/revocation-sla', version: '1' })
export class RevocationSlaController {
  constructor(private readonly report: RevocationSlaQueryService) {}

  @Get()
  @RequireRoles('SUPER_ADMIN', 'IT_ADMIN')
  @ApiOperation({
    operationId: 'revocationSlaGet',
    summary: 'Read the SLA of revocations for departures, transfers, and tasks',
  })
  @ApiSuccessResponse(RevocationSlaResponseDto, {
    message: 'REPORT.REVOCATION_SLA_RETRIEVED',
    description:
      'The report of revocation SLA for departures, transfers, and standalone revocation tasks whose window opens from `from` to `to` (the day after the last working day for a departure, the effective day for a transfer, or the creation day for a standalone task). A unit is on time when its last revocation task completes on or before its deadline (`dueOn`: the case deadline for a departure, the earliest `TRANSFER` reason `due_on` or effective day for a transfer, or the task `due_on` for a standalone task). The figures are units completed, on time, open and overdue today, median working days taken, and on-time share; each row is one IT Admin or one department, most overdue first. It is an operational figure beside the overviews, not a KPI. The Super Admin reads the whole company, an IT Admin only the departments they are in charge of or stand in for.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'The caller is neither the Super Admin nor an IT Admin.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'A filter is invalid (VALIDATION_ERROR): a day that does not exist, a range that ends before it starts or lasts over 366 days, a source or a grouping that is not one of the values, a page size over 100.',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async get(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Query() query: RevocationSlaQueryDto,
  ): Promise<RevocationSlaWire> {
    try {
      return await this.report.report(actor, query);
    } catch (error) {
      throw toDashboardApiException(error);
    }
  }
}
