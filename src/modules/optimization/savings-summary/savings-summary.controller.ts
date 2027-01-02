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
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { SavingsSummaryQueryDto, SavingsSummaryResponseDto } from './savings-summary.dto';
import { SavingsYearOutOfRangeError } from './savings-summary.errors';
import { SavingsSummaryService } from './savings-summary.service';

/**
 * Annual savings summary report (`GET /api/v1/savings-summary`, SPEC R1).
 * Readable by Finance, Spending Approver, and IT Admin; refuses Department Head, Super Admin, and Employee (403).
 */
@ApiTags('ghost-seats')
@Controller({ path: 'savings-summary', version: '1' })
export class SavingsSummaryController {
  constructor(private readonly service: SavingsSummaryService) {}

  @Get()
  @RequireRoles('FINANCE', 'SPENDING_APPROVER', 'IT_ADMIN')
  @ApiOperation({
    operationId: 'savingsSummaryGet',
    summary: 'Read the annual savings summary',
  })
  @ApiSuccessResponse(SavingsSummaryResponseDto, {
    message: 'SAVINGS_SUMMARY.READ',
    description:
      'Returns three strictly separate savings figures—potential (today, open G3/G4 REVIEW/ACTION recommendations; excludes G1, G2, MONITOR, and K4 NEVER), avoided (shared-pool grants with recorded avoided cost in the year), and realised (confirmed renewal seat reductions plus ended full subscription cancellations in the year)—plus reclaimed K2 seats, cancelled K1 personal plans (count only, not converted to money), latest KPI-3 usage ratio (null when no plan has usage data), and per-application breakdown. Only realised represents actual spend reduction; no field ever sums two or three savings figures together.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Only Finance, the Spending Approver, and IT Admin may read the savings summary (AUTHORIZATION.FORBIDDEN).',
      examples: [FORBIDDEN_EXAMPLE],
    },
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The year query parameter is invalid or outside 2020..currentYear (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async get(@Query() query: SavingsSummaryQueryDto) {
    try {
      return await this.service.read(query);
    } catch (error) {
      if (error instanceof SavingsYearOutOfRangeError) {
        throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
          code: 'VALIDATION_ERROR',
          message: error.message,
        });
      }
      throw error;
    }
  }
}
