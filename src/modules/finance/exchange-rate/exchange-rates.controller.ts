import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { pageOf } from '../../../core/application/pagination';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { ExchangeRateListQueryDto, ExchangeRateListResponseDto } from './exchange-rate.dto';
import { ExchangeRateRepo } from './exchange-rate.repo';

/** Read-only exchange rate table (VCB daily sync and seed MANUAL rows). No write route (SPEC §3.6). */
@ApiTags('exchange-rates')
@Controller({ path: 'exchange-rates', version: '1' })
export class ExchangeRatesController {
  constructor(
    private readonly rates: ExchangeRateRepo,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  @Get()
  @RequireRoles('FINANCE', 'IT_ADMIN')
  @ApiOperation({ operationId: 'exchangeRateList', summary: 'List recorded daily exchange rates (read-only)' })
  @ApiSuccessResponse(ExchangeRateListResponseDto, {
    message: 'EXCHANGE_RATE.LISTED',
    description: 'Paginated daily exchange rates recorded for the organization.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance and IT Admin may read exchange rates.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'Invalid query parameters.',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(@Query() query: ExchangeRateListQueryDto) {
    const org = await this.organizationReads.getOrganization();
    if (!org) return pageOf([], 0, query.page, query.pageSize);
    const { rows, total } = await this.rates.list(
      org.id,
      { currency: query.currency, from: query.from, to: query.to },
      (query.page - 1) * query.pageSize,
      query.pageSize,
    );
    return pageOf(rows, total, query.page, query.pageSize);
  }
}
