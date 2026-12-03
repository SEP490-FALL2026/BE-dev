import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { ReviewFiguresQueryDto, ReviewFiguresResponseDto } from './budget-review-live.dto';
import { BudgetReviewLiveService } from './budget-review-live.service';
import { toBudgetReviewApiException } from '../budget-review.http-errors';

/** The figures and the lights between two quarterly reviews (budget-review-v2 ST-1): read at any time, nothing written. */
@ApiTags('budget-review-figures')
@Controller({ path: 'budget-review-figures', version: '1' })
export class BudgetReviewFiguresController {
  constructor(private readonly live: BudgetReviewLiveService) {}

  @Get()
  @RequireRoles('FINANCE', 'SPENDING_APPROVER', 'MANAGER')
  @ApiOperation({ operationId: 'budgetReviewFiguresGet', summary: 'Read the figures and lights of a year as of now' })
  @ApiSuccessResponse(ReviewFiguresResponseDto, {
    message: 'BUDGET_REVIEW.FIGURES_RETRIEVED',
    description:
      'For every Cost Center with an effective budget of the year its budget, what it spent, holds and has waiting, what is left, the forecast of the end of the year, the pace and the light, worked out when this is called, as of the end of `asOfMonth`. It is not the picture of a review: nothing is kept, and a later call may answer other figures. The light only warns. Finance and the spending approver read every Cost Center; a manager reads those of the departments they head.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance, the spending approver and the manager of a department read the figures.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The query is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: ReviewFiguresQueryDto) {
    try {
      return await this.live.figures(actor, query);
    } catch (error) {
      throw toBudgetReviewApiException(error);
    }
  }
}
