import { Body, Controller, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import {
  RequestLocale,
  type RequestLocaleValue,
} from '../../../infrastructure/http/decorators/request-locale.decorator';
import { AuthenticatedOnly } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  DecisionAnalysisFeedbackBodyDto,
  DecisionAnalysisFeedbackResponseDto,
  DecisionAnalysisIdDto,
  DecisionAnalysisLineQueryDto,
  DecisionAnalysisListResponseDto,
  DecisionAnalysisQueryDto,
  DecisionAnalysisResponseDto,
  TicketDecisionAnalysisResponseDto,
} from './decision-analysis.dto';
import { decisionAnalysisErrorExample, toDecisionAnalysisApiException } from './decision-analysis.http-errors';
import { DecisionAnalysisFeedbackService } from './decision-analysis-feedback.service';
import { DecisionAnalysisService } from './decision-analysis.service';

const auth = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const missing = {
  status: HttpStatus.NOT_FOUND,
  description: 'The requested subject does not exist.',
  examples: [decisionAnalysisErrorExample('NOT_FOUND')],
} as const;
const forbidden = {
  status: HttpStatus.FORBIDDEN,
  description: 'The caller must hold an open decision step.',
  examples: [decisionAnalysisErrorExample('NOT_STEP_HOLDER')],
} as const;
const invalid = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: 'The request parameters are invalid.',
  examples: [VALIDATION_EXAMPLE],
} as const;

@ApiTags('ai-assist')
@Controller({ version: '1' })
export class DecisionAnalysisController {
  constructor(
    private readonly analyses: DecisionAnalysisService,
    private readonly feedback: DecisionAnalysisFeedbackService,
  ) {}

  @Get('access-requests/:id/decision-analysis')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestDecisionAnalysisGet', summary: 'Read the decision analysis of a request' })
  @ApiSuccessResponse(DecisionAnalysisResponseDto, {
    message: 'DECISION_ANALYSIS.FOUND',
    description: 'The decision analysis for the caller’s current step.',
  })
  @ApiErrorResponses(...auth, missing, forbidden, {
    ...invalid,
    examples: [VALIDATION_EXAMPLE, decisionAnalysisErrorExample('EMPLOYEE_REQUIRED')],
  })
  async forRequest(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: DecisionAnalysisIdDto,
    @Query() query: DecisionAnalysisLineQueryDto,
    @RequestLocale() locale: RequestLocaleValue,
  ) {
    try {
      return await this.analyses.forRequest(actor, params.id, query.employeeId, locale);
    } catch (error) {
      throw toDecisionAnalysisApiException(error);
    }
  }

  @Get('request-tickets/:id/decision-analysis')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'requestTicketDecisionAnalysisGet', summary: 'Read the decision analysis of a ticket' })
  @ApiSuccessResponse(TicketDecisionAnalysisResponseDto, {
    message: 'DECISION_ANALYSIS.FOUND',
    description: 'Decision analyses for the ticket items currently assigned to the caller.',
  })
  @ApiErrorResponses(...auth, missing, forbidden, invalid)
  async forTicket(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: DecisionAnalysisIdDto,
    @RequestLocale() locale: RequestLocaleValue,
  ) {
    try {
      return await this.analyses.forTicket(actor, params.id, locale);
    } catch (error) {
      throw toDecisionAnalysisApiException(error);
    }
  }

  @Get('decision-analyses')
  @AuthenticatedOnly()
  @ApiOperation({
    operationId: 'decisionAnalysisList',
    summary: 'List decision analyses for open steps assigned to me',
  })
  @ApiSuccessResponse(DecisionAnalysisListResponseDto, {
    message: 'DECISION_ANALYSIS.LISTED',
    description: 'One page of the caller’s analyses, filtered by level before pagination when requested.',
  })
  @ApiErrorResponses(...auth, invalid)
  list(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Query() query: DecisionAnalysisQueryDto,
    @RequestLocale() locale: RequestLocaleValue,
  ) {
    return this.analyses.list(actor, { page: query.page, pageSize: query.pageSize, levels: query.level }, locale);
  }

  @Post('access-requests/:id/decision-analysis/feedback')
  @AuthenticatedOnly()
  @ApiOperation({
    operationId: 'accessRequestDecisionAnalysisFeedback',
    summary: 'Record feedback on a decision analysis',
  })
  @ApiSuccessResponse(DecisionAnalysisFeedbackResponseDto, {
    status: HttpStatus.CREATED,
    message: 'DECISION_ANALYSIS.FEEDBACK_RECORDED',
    description: 'Feedback from the caller who holds the current decision step.',
  })
  @ApiErrorResponses(...auth, missing, forbidden, {
    ...invalid,
    examples: [VALIDATION_EXAMPLE, decisionAnalysisErrorExample('EMPLOYEE_REQUIRED')],
  })
  async recordFeedback(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: DecisionAnalysisIdDto,
    @Body() input: DecisionAnalysisFeedbackBodyDto,
    @Query() query: DecisionAnalysisLineQueryDto,
  ) {
    try {
      return await this.feedback.record(actor, params.id, input, query.employeeId);
    } catch (error) {
      throw toDecisionAnalysisApiException(error);
    }
  }
}
