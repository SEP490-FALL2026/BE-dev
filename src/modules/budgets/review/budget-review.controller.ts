import { Body, Controller, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  fallbackExample,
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
  CONFIRMATION_ERROR_EXAMPLES,
  toConfirmationApiException,
} from '../../identity-access/public/confirmation.http-errors';
import { BudgetReviewQueryService } from './budget-review-query.service';
import { BudgetReviewSignatureService } from './budget-review-signature.service';
import { BudgetReviewSnapshotService } from './budget-review-snapshot.service';
import {
  CreateReviewPeriodBodyDto,
  ReviewPeriodDetailQueryDto,
  ReviewPeriodDetailResponseDto,
  ReviewPeriodIdParamDto,
  ReviewPeriodListResponseDto,
  ReviewPeriodQueryDto,
  ReviewPeriodResponseDto,
  ReviewSigningChallengeResponseDto,
  SignReviewPeriodBodyDto,
} from './budget-review.dto';
import { BUDGET_REVIEW_ERROR_EXAMPLES as EXAMPLES, toBudgetReviewApiException } from './budget-review.http-errors';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description:
    'The review period does not exist, or none of its Cost Centers is in the scope of the caller (BUDGET_REVIEW.NOT_FOUND).',
  examples: [EXAMPLES.NOT_FOUND],
} as const;

/**
 * The quarterly review (`RV-1`, `QĐ-111ae`, budget-review-v2 R1): Finance closes a quarter that has ended and the system keeps a picture of every Cost Center with a budget of the year
 * (what it spent, holds and has waiting, the forecast of the end of the year and the light); the picture is never changed and the data is never locked. Finance
 * and the spending approver read every period; a manager reads the line of the Cost Center of their own department.
 */
@ApiTags('budget-review-periods')
@Controller({ path: 'budget-review-periods', version: '1' })
export class BudgetReviewController {
  constructor(
    private readonly snapshots: BudgetReviewSnapshotService,
    private readonly queries: BudgetReviewQueryService,
    private readonly signatures: BudgetReviewSignatureService,
  ) {}

  @Post()
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetReviewPeriodClose', summary: 'Close a quarter that has ended' })
  @ApiSuccessResponse(ReviewPeriodResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_REVIEW.CLOSED',
    description:
      'Only a quarter is reviewed: `month` is its last month, 3, 6 or 9 (December is not closed here: the year is closed on 01/01). The seat-months of the three months of the quarter are worked out again and the picture is kept as of the end of that month: for every Cost Center with an effective budget of the year its budget, what it spent, holds and has waiting, what is left, the difference k of its invoices, the price increase already known, the forecast of the end of the year, the pace and the light, and the figures of the company with the line of the shared pool against its reserve. The period is of kind QUARTER and waits for the explanations of the departments. The picture is never changed; an invoice that comes later is read in the next quarter. Between two quarters, GET /budget-review-figures reads the figures and the lights at any time.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance closes a month.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The month was closed already (BUDGET_REVIEW.PERIOD_EXISTS), or the seat-months of the three months could not all be worked out and nothing was closed (BUDGET_REVIEW.SEAT_MONTHS_NOT_READY, `details.subscriptionIds` when they are known).',
      examples: [EXAMPLES.PERIOD_EXISTS, EXAMPLES.SEAT_MONTHS_NOT_READY],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR), the month closes no quarter (BUDGET_REVIEW.NOT_A_QUARTER_MONTH, `details.month` and `details.quarterMonths`; checked first), the month has not ended (BUDGET_REVIEW.MONTH_NOT_ENDED), or the year has no effective budget to review (BUDGET_REVIEW.NO_BUDGET_FOR_YEAR).',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.NOT_A_QUARTER_MONTH,
        EXAMPLES.MONTH_NOT_ENDED,
        EXAMPLES.NO_BUDGET_FOR_YEAR,
      ],
    },
  )
  async close(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: CreateReviewPeriodBodyDto) {
    try {
      return await this.snapshots.close(actor, body);
    } catch (error) {
      throw toBudgetReviewApiException(error);
    }
  }

  @Get()
  @RequireRoles('FINANCE', 'SPENDING_APPROVER', 'MANAGER')
  @ApiOperation({ operationId: 'budgetReviewPeriodList', summary: 'List the months that were closed' })
  @ApiSuccessResponse(ReviewPeriodListResponseDto, {
    message: 'BUDGET_REVIEW.LISTED',
    description:
      'A page of the review periods, the latest month first, each with its state, who closed and who signed it, how many Cost Centers have each light and, for Finance and the spending approver, the figures of the company. A manager reads the counts of the Cost Center of their own department only.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance, the spending approver and the manager of a department read the review periods.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The query is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: ReviewPeriodQueryDto) {
    try {
      return await this.queries.list(actor, query);
    } catch (error) {
      throw toBudgetReviewApiException(error);
    }
  }

  @Get(':id')
  @RequireRoles('FINANCE', 'SPENDING_APPROVER', 'MANAGER')
  @ApiOperation({ operationId: 'budgetReviewPeriodGet', summary: 'Read one closed month with its lines' })
  @ApiSuccessResponse(ReviewPeriodDetailResponseDto, {
    message: 'BUDGET_REVIEW.RETRIEVED',
    description:
      'The period and a page of its lines, the Cost Centers that need the eye first (red, yellow, under, then green). Finance and the spending approver read every line; a manager reads the line of the Cost Center of their own department.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance, the spending approver and the manager of a department read the review periods.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    NOT_FOUND,
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The id or the query is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async get(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: ReviewPeriodIdParamDto,
    @Query() query: ReviewPeriodDetailQueryDto,
  ) {
    try {
      return await this.queries.detail(actor, params.id, query);
    } catch (error) {
      throw toBudgetReviewApiException(error);
    }
  }

  @Post(':id/confirmation-challenges')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'budgetReviewPeriodSignChallengeCreate',
    summary: 'Send the code that signs a review period',
  })
  @ApiSuccessResponse(ReviewSigningChallengeResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_REVIEW.SIGNING_CODE_SENT',
    description:
      'First step of signing, with no body: a 6-digit code is sent to the login email of the Finance who asks, for this period only. Show `statement.text` with a box to accept it and the field for the code, then call POST /budget-review-periods/{id}/signature with `challengeId`, `code`, `statementVersion` (`statement.version`) and `statementAccepted: true`. The code is good until `expiresAt` (10 minutes) and for 5 attempts; another one can be asked from `resendAvailableAt` (60 seconds, at most 5 an hour for the period and 20 an hour for the account), and it replaces the one before.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance signs a review period.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The period was signed already (BUDGET_REVIEW.ALREADY_SIGNED), or the account has no login email to send a code to (CONFIRMATION.NO_LOGIN_EMAIL).',
      examples: [EXAMPLES.ALREADY_SIGNED, CONFIRMATION_ERROR_EXAMPLES.NO_LOGIN_EMAIL],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The id is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
    {
      status: HttpStatus.TOO_MANY_REQUESTS,
      description:
        'Too many codes were asked: the 60 seconds between two codes, 5 an hour for the period or 20 an hour for the account (CONFIRMATION.RATE_LIMITED, `details.retryAfterSeconds`). ' +
        'Too many requests to this route from this address also answer 429 (HTTP_TOO_MANY_REQUESTS).',
      examples: [CONFIRMATION_ERROR_EXAMPLES.RATE_LIMITED, fallbackExample(HttpStatus.TOO_MANY_REQUESTS)],
    },
  )
  async issueSigningCode(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: ReviewPeriodIdParamDto) {
    try {
      return await this.signatures.issueSigningCode(actor, params.id);
    } catch (error) {
      throw toConfirmationApiException(error) ?? toBudgetReviewApiException(error);
    }
  }

  @Post(':id/signature')
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'budgetReviewPeriodSign', summary: 'Sign a period that was closed with the code' })
  @ApiSuccessResponse(ReviewPeriodResponseDto, {
    message: 'BUDGET_REVIEW.SIGNED',
    description:
      'Finance signs the period with the code of POST /budget-review-periods/{id}/confirmation-challenges and the statement accepted: who and when are kept and the period never changes again. Only Finance signs, not the spending approver. Signing locks no data: an invoice that comes later is read in the next quarter. The spending approver is told the summary of the period with how many Cost Centers have each light. A refused signature signs nothing; a wrong code counts as one of its 5 attempts.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance signs a review period.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The period was signed already (BUDGET_REVIEW.ALREADY_SIGNED), or the confirmation code is already being processed (CONFIRMATION.CODE_IN_PROGRESS).',
      examples: [EXAMPLES.ALREADY_SIGNED, CONFIRMATION_ERROR_EXAMPLES.CODE_IN_PROGRESS],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The id or the body is invalid, a field of the confirmation missing too (VALIDATION_ERROR); or the code does not sign: the statement is not accepted (CONFIRMATION.STATEMENT_NOT_ACCEPTED) or has changed (CONFIRMATION.STATEMENT_OUTDATED, `details.currentVersion`), the code is wrong (CONFIRMATION.CODE_INVALID, `details.attemptsLeft`), can no longer be used (CONFIRMATION.CODE_EXPIRED), is locked after 5 wrong attempts (CONFIRMATION.CODE_LOCKED) or was asked for another period (CONFIRMATION.SUBJECT_MISMATCH).',
      examples: [
        VALIDATION_EXAMPLE,
        CONFIRMATION_ERROR_EXAMPLES.STATEMENT_NOT_ACCEPTED,
        CONFIRMATION_ERROR_EXAMPLES.STATEMENT_OUTDATED,
        CONFIRMATION_ERROR_EXAMPLES.CODE_INVALID,
        CONFIRMATION_ERROR_EXAMPLES.CODE_EXPIRED,
        CONFIRMATION_ERROR_EXAMPLES.CODE_LOCKED,
        CONFIRMATION_ERROR_EXAMPLES.SUBJECT_MISMATCH,
      ],
    },
  )
  async sign(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: ReviewPeriodIdParamDto,
    @Body() body: SignReviewPeriodBodyDto,
  ) {
    try {
      return await this.signatures.sign(actor, params.id, body);
    } catch (error) {
      throw toConfirmationApiException(error) ?? toBudgetReviewApiException(error);
    }
  }
}
