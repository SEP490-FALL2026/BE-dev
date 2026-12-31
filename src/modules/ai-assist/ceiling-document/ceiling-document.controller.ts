import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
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
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AiDisabledError, AiProviderUnavailableError } from '../invocation/invocation.errors';
import { toAiInvocationApiException } from '../invocation/invocation.http-errors';
import { CeilingCycleYearParamDto, CeilingDocumentAiCheckResponseDto } from './ceiling-document.dto';
import { CeilingDocumentReadingService, type CeilingCheckOutcome } from './ceiling-document-reading.service';

const NOT_FOUND_ERROR = new ApiException(HttpStatus.NOT_FOUND, {
  code: 'BUDGET.CYCLE_NOT_FOUND',
  message: 'The budget cycle of that year does not exist.',
});
const MISSING_ERROR = new ApiException(HttpStatus.CONFLICT, {
  code: 'BUDGET_CYCLE.CEILING_DOCUMENT_MISSING',
  message: 'The budget cycle has no attached PDF ceiling document.',
});
const YEAR_PAST_ERROR = (year: number) =>
  new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, {
    code: 'BUDGET.CYCLE_YEAR_PAST',
    message: `Budget cycle year ${year} has already ended.`,
    details: { year },
  });
const RATE_LIMIT_ERROR = (retryAfterSeconds: number) =>
  new ApiException(HttpStatus.TOO_MANY_REQUESTS, {
    code: 'AI.RATE_LIMITED',
    message: 'Ceiling document reading rate limit exceeded.',
    details: { retryAfterSeconds },
  });

function unwrapOutcome(outcome: CeilingCheckOutcome, year: number) {
  if (outcome.status === 'OK') return outcome.part;
  if (outcome.status === 'CYCLE_NOT_FOUND') throw NOT_FOUND_ERROR;
  if (outcome.status === 'YEAR_PAST') throw YEAR_PAST_ERROR(year);
  if (outcome.status === 'MISSING') throw MISSING_ERROR;
  if (outcome.status === 'RATE_LIMITED') throw RATE_LIMIT_ERROR(outcome.retryAfterSeconds);
  throw MISSING_ERROR;
}

const aiExample = (error: Error) =>
  errorExampleOf(toAiInvocationApiException(error, 'AI ceiling document reading is switched off.'));

@ApiTags('budget-cycles')
@Controller({ version: '1' })
export class CeilingDocumentController {
  constructor(private readonly reading: CeilingDocumentReadingService) {}

  @Post('budget-cycles/:year/ceiling-document-ai-check')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'budgetCycleCeilingDocumentAiCheck',
    summary: 'Read and verify the attached ceiling decision PDF via AI',
  })
  @ApiSuccessResponse(CeilingDocumentAiCheckResponseDto, {
    message: 'BUDGET_CYCLE.CEILING_DOCUMENT_AI_CHECKED',
    description: 'The verified PDF extraction result saved to the budget cycle.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance checks ceiling documents and AI must be enabled.',
      examples: [FORBIDDEN_EXAMPLE, aiExample(new AiDisabledError())],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The budget cycle does not exist.',
      examples: [errorExampleOf(NOT_FOUND_ERROR)],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'The budget cycle has no attached PDF ceiling document.',
      examples: [errorExampleOf(MISSING_ERROR)],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The year is invalid or has already ended.',
      examples: [VALIDATION_EXAMPLE, errorExampleOf(YEAR_PAST_ERROR(2025))],
    },
    {
      status: HttpStatus.TOO_MANY_REQUESTS,
      description: 'The account hourly reading limit or HTTP_TOO_MANY_REQUESTS.',
      examples: [errorExampleOf(RATE_LIMIT_ERROR(60))],
    },
    {
      ...GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
      examples: [...GUARDED_SERVICE_UNAVAILABLE_RESPONSE.examples, aiExample(new AiProviderUnavailableError())],
    },
  )
  async check(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: CeilingCycleYearParamDto) {
    try {
      return unwrapOutcome(await this.reading.check(actor, params.year), params.year);
    } catch (error) {
      const mapped = toAiInvocationApiException(error, 'AI ceiling document reading is switched off.');
      if (mapped) throw mapped;
      throw error;
    }
  }
}
