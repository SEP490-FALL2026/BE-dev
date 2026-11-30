import { Body, Controller, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { AuthenticatedOnly } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CHECKLIST_ERROR_EXAMPLES, toChecklistApiException } from '../../policies/public/policy-checklist.http-errors';
import {
  TicketDecideBodyDto,
  TicketIdParamDto,
  TicketNeedDecisionResponseDto,
} from '../request-ticket/request-ticket.dto';
import {
  REQUEST_TICKET_ERROR_EXAMPLES,
  toRequestTicketApiException,
} from '../request-ticket/request-ticket.http-errors';
import { TicketNeedDecisionService } from './ticket-need-decision.service';

@ApiTags('request-tickets')
@Controller({ path: 'request-tickets', version: '1' })
export class TicketNeedDecisionsController {
  constructor(private readonly decisions: TicketNeedDecisionService) {}

  @Post(':id/need-decisions')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'requestTicketNeedDecide', summary: 'Decide selected need steps of a request ticket' })
  @ApiSuccessResponse(TicketNeedDecisionResponseDto, {
    message: 'REQUEST_TICKET.NEED_DECIDED',
    // An unconfirmed preflight is the one case that prevents every item write before the transaction loop.
    description:
      'Judges one checklist before deciding selected items in position order, each in its own transaction. Only the assignee of each need step may decide it. Before an approval, unconfirmed conflicting holdings prevent every item write: conflicting eligible items report CROSS_CHECK_UNCONFIRMED with mismatches; other eligible items report CROSS_CHECK_PENDING. Resend with confirmations for those pairs. Items blocked by existing guards keep their reason and expose no holdings. Refusals and returns affect selected items only. Invisible members report NOT_IN_TICKET at their position; selected IDs outside the ticket report NOT_IN_TICKET after members in input order. A repeated matching decision by the same caller reports ALREADY_DECIDED without another write; temporary item failures report RETRYABLE. Each item rechecks holdings under its request lock; a new conflict skips that item, and prior item decisions remain saved if a later item fails.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The ticket does not exist or none of its items is visible (REQUEST_TICKET.NOT_FOUND).',
      examples: [REQUEST_TICKET_ERROR_EXAMPLES.NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The checklist policy changed (POLICY.VERSION_CHANGED) or none is in force (POLICY.NOT_IN_FORCE). No item is decided for these checklist failures. An item that cannot be priced stops the call; items already decided stay saved, resending is safe.',
      examples: [CHECKLIST_ERROR_EXAMPLES.VERSION_CHANGED, CHECKLIST_ERROR_EXAMPLES.NOT_IN_FORCE],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'Invalid id, duplicate or invalid requestIds, or missing decision reason (VALIDATION_ERROR); incomplete checklist (POLICY.CHECKLIST_INCOMPLETE); an approval has an answer No (POLICY.CHECKLIST_HAS_NO). No item is decided.',
      examples: [VALIDATION_EXAMPLE, CHECKLIST_ERROR_EXAMPLES.INCOMPLETE, CHECKLIST_ERROR_EXAMPLES.HAS_NO],
    },
  )
  async decide(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TicketIdParamDto,
    @Body() body: TicketDecideBodyDto,
  ) {
    try {
      return { results: await this.decisions.decide(actor, params.id, body) };
    } catch (error) {
      throw toChecklistApiException(error) ?? toRequestTicketApiException(error);
    }
  }
}
