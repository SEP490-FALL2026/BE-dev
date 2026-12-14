import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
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
  CONFIRMATION_ERROR_EXAMPLES as CONFIRMATION,
  toConfirmationApiException,
} from '../../identity-access/public/confirmation.http-errors';
import { BUDGET_ERROR_EXAMPLES as EXAMPLES, toBudgetApiException } from '../budget/budget.http-errors';
import { VersionIssuanceService } from './issuance/version-issuance.service';
import {
  VersionIssueBodyDto,
  VersionIssueChallengeBodyDto,
  VersionIssueChallengeResponseDto,
  VersionIssueResponseDto,
} from './version-issuance.dto';

const COMMON_ERRORS = [
  UNAUTHENTICATED_RESPONSE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  { status: HttpStatus.FORBIDDEN, description: 'Only Finance issues versions.', examples: [FORBIDDEN_EXAMPLE] },
  {
    status: HttpStatus.NOT_FOUND,
    description: 'One of the versions does not exist (BUDGET.VERSION_NOT_FOUND).',
    examples: [EXAMPLES.VERSION_NOT_FOUND],
  },
] as const;
const NOT_AWAITING_DESCRIPTION =
  'One of the versions is not APPROVED_AWAITING_ISSUE (BUDGET_VERSION.NOT_AWAITING_ISSUE, details.versionId and details.state)';

/**
 * Finance issues the versions the spending approver approved (budget-review-v2 R5): one code by email for a list of versions, and all
 * of them or none become the current budget of their Cost Center and year.
 */
@ApiTags('budget-versions')
@Controller({ path: 'budget-version-issuances', version: '1' })
export class VersionIssuanceController {
  constructor(private readonly issuances: VersionIssuanceService) {}

  @Post('confirmation-challenges')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'budgetVersionIssueChallengeCreate',
    summary: 'Send the code that confirms the issuing of approved versions',
  })
  @ApiSuccessResponse(VersionIssueChallengeResponseDto, {
    status: HttpStatus.CREATED,
    message: 'BUDGET_VERSION.ISSUE_CODE_SENT',
    description:
      'A 6-digit code is mailed to the login email of Finance, with the statement to accept (BV-ISSUE-1) and a line for each version. It confirms exactly this list of versions, once, with budgetVersionIssue; it expires after 10 minutes and replaces any open code of the same kind. Nothing is changed.',
  })
  @ApiErrorResponses(
    ...COMMON_ERRORS,
    {
      status: HttpStatus.CONFLICT,
      description: `${NOT_AWAITING_DESCRIPTION}, or the account has no login email (CONFIRMATION.NO_LOGIN_EMAIL).`,
      examples: [EXAMPLES.VERSION_NOT_AWAITING_ISSUE, CONFIRMATION.NO_LOGIN_EMAIL],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR, a version named twice included) or the year of a version has ended (BUDGET.YEAR_ENDED).',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.YEAR_ENDED],
    },
    {
      status: HttpStatus.TOO_MANY_REQUESTS,
      description:
        'A code was asked less than 60 seconds ago, 5 codes in the hour for this list or 20 for the account (CONFIRMATION.RATE_LIMITED, details.retryAfterSeconds). Too many requests to this route from this address also answer 429 (HTTP_TOO_MANY_REQUESTS).',
      examples: [CONFIRMATION.RATE_LIMITED, fallbackExample(HttpStatus.TOO_MANY_REQUESTS)],
    },
  )
  async challenge(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: VersionIssueChallengeBodyDto) {
    try {
      return await this.issuances.issueCode(actor, body.versionIds);
    } catch (error) {
      throw toConfirmationApiException(error) ?? toBudgetApiException(error);
    }
  }

  @Post()
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'budgetVersionIssue',
    summary: 'Issue approved versions: they become the current budgets',
  })
  @ApiSuccessResponse(VersionIssueResponseDto, {
    message: 'BUDGET_VERSION.ISSUED',
    description:
      'Finance accepts the statement with the code of budgetVersionIssueChallengeCreate for the same list of versions. Every version becomes APPROVED, the current budget of its Cost Center and year, takes the commitments that waited for a budget (the 80 and 100 percent alerts are told against it), and the head of the department is told. The response lists versions below the carried-over floor including pending requests as warnings. All of them or none: when one of them is refused nothing changes and the code is not used up.',
  })
  @ApiErrorResponses(
    ...COMMON_ERRORS,
    {
      status: HttpStatus.CONFLICT,
      description: `${NOT_AWAITING_DESCRIPTION}; or the confirmation code is already being processed (CONFIRMATION.CODE_IN_PROGRESS).`,
      examples: [EXAMPLES.VERSION_NOT_AWAITING_ISSUE, CONFIRMATION.CODE_IN_PROGRESS],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR), the year of a version has ended (BUDGET.YEAR_ENDED), or the confirmation is refused: the statement is not accepted (CONFIRMATION.STATEMENT_NOT_ACCEPTED) or has changed (CONFIRMATION.STATEMENT_OUTDATED), the code is wrong (CONFIRMATION.CODE_INVALID, details.attemptsLeft; the attempt is kept), locked after 5 wrong attempts (CONFIRMATION.CODE_LOCKED), no longer usable (CONFIRMATION.CODE_EXPIRED) or was asked for another list (CONFIRMATION.SUBJECT_MISMATCH).',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.YEAR_ENDED,
        CONFIRMATION.STATEMENT_NOT_ACCEPTED,
        CONFIRMATION.STATEMENT_OUTDATED,
        CONFIRMATION.CODE_INVALID,
        CONFIRMATION.CODE_LOCKED,
        CONFIRMATION.CODE_EXPIRED,
        CONFIRMATION.SUBJECT_MISMATCH,
      ],
    },
  )
  async issue(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: VersionIssueBodyDto) {
    try {
      const { issued, warnings } = await this.issuances.issue(actor, body);
      return { versions: issued, warnings };
    } catch (error) {
      throw toConfirmationApiException(error) ?? toBudgetApiException(error);
    }
  }
}
