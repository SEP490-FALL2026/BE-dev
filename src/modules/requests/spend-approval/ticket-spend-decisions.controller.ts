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
  TicketSpendDecisionResponseDto,
} from '../request-ticket/request-ticket.dto';
import {
  REQUEST_TICKET_ERROR_EXAMPLES,
  toRequestTicketApiException,
} from '../request-ticket/request-ticket.http-errors';
import { TicketSpendDecisionService } from './ticket-spend-decision.service';

@ApiTags('request-tickets')
@Controller({ path: 'request-tickets', version: '1' })
export class TicketSpendDecisionsController {
  constructor(private readonly decisions: TicketSpendDecisionService) {}

  @Post(':id/spend-decisions')
  @AuthenticatedOnly()
  @ApiOperation({
    operationId: 'requestTicketSpendDecide',
    summary: 'Decide selected one-step spend items of a ticket',
  })
  @ApiSuccessResponse(TicketSpendDecisionResponseDto, {
    message: 'REQUEST_TICKET.SPEND_DECIDED',
    description:
      'Judges one checklist before processing selected items in position order, each in its own transaction. Before approval, an unconfirmed holdings conflict prevents every item write: affected eligible items report CROSS_CHECK_UNCONFIRMED with mismatches, other eligible items report CROSS_CHECK_PENDING. Blocked items keep their existing reason and expose no holdings. Resend with confirmations for the conflicting pairs; each item checks holdings again under its request lock, so a newly found conflict skips that item. Only the spending approver holding each step may decide it. Two-step requests report USE_BATCH before any decision. Returns affect selected items only and send one-step requests back to their requester. A failed budget recheck reports RECHECKED_RETURNED_TO_REQUESTER. Invisible members report NOT_IN_TICKET at their position; selected IDs outside the ticket report NOT_IN_TICKET after members in input order. Matching retries by the same caller report ALREADY_DECIDED without another write; temporary failures report RETRYABLE. Previously decided items remain saved if a later item fails.',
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
