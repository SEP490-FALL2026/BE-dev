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
import { StockReviewListResponseDto, StockReviewQueryDto } from './stock-review.dto';
import { toStockReviewApiException } from './stock-review.http-errors';
import { StockReviewService } from './stock-review.service';

/** The review of the stock of a month that has ended (budget-lite H4): Finance and the IT Admins read it, nothing is written. */
@ApiTags('stock-reviews')
@Controller({ path: 'stock-reviews', version: '1' })
export class StockReviewController {
  constructor(private readonly reviews: StockReviewService) {}

  @Get()
  @RequireRoles('FINANCE', 'IT_ADMIN')
  @ApiOperation({ operationId: 'stockReviewList', summary: 'Review the unused stock of an ended month' })
  @ApiSuccessResponse(StockReviewListResponseDto, {
    message: 'STOCK_REVIEW.LISTED',
    description:
      'A page of the subscriptions of the shared pool with a line in the month and of the account lots with a free key on its last day, over the 10 percent threshold first and then by idle cost. Each row says how many seats are free, for how many days, what they cost, when the next point of adjustment is, which departments the free seats came from and the stock task of the subject. It is read when asked and writes nothing; it names no seat holder.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance and the IT Admins review the stock.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The query is invalid, or the month has not ended (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(@Query() query: StockReviewQueryDto) {
    try {
      return await this.reviews.list(query);
    } catch (error) {
      throw toStockReviewApiException(error);
    }
  }
}
