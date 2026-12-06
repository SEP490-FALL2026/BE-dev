import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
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
import { ACCESS_REQUEST_ERROR_EXAMPLES as ACCESS_EXAMPLES } from '../access-request/access-request.http-errors';
import { TicketResponseDto, TicketSubmitBodyDto } from '../request-ticket/request-ticket.dto';
import {
  REQUEST_TICKET_ERROR_EXAMPLES as TICKET_EXAMPLES,
  toRequestTicketApiException,
} from '../request-ticket/request-ticket.http-errors';
import { RequestTicketSubmissionService } from './request-ticket-submission.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;

/** Submitting a multi-item request ticket (1 to 6 paid catalog software items) for the signed-in requester. */
@ApiTags('request-tickets')
@Controller({ path: 'request-tickets', version: '1' })
export class RequestTicketsController {
  constructor(private readonly submission: RequestTicketSubmissionService) {}

  @Post()
  @AuthenticatedOnly()
  @ApiOperation({
    operationId: 'requestTicketSubmit',
    summary: 'Submit a request ticket of up to six software items',
  })
  @ApiSuccessResponse(TicketResponseDto, {
    status: HttpStatus.CREATED,
    message: 'REQUEST_TICKET.SUBMITTED',
    description:
      'Validates party eligibility and every item before writing anything. When all 1 to 6 paid catalog items pass, inserts the ticket and every access request in position order, then routes immediate head requests in position order.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'The Super Admin sends no request ticket (ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST).',
      examples: [ACCESS_EXAMPLES.SUPER_ADMIN_CANNOT_REQUEST],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The sender has not started working in a department yet (EMPLOYEE.NOT_STARTED), belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT), or the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE).',
      examples: [
        ACCESS_EXAMPLES.EMPLOYEE_NOT_STARTED,
        ACCESS_EXAMPLES.NO_DEPARTMENT,
        ACCESS_EXAMPLES.FINANCE_SETUP_INCOMPLETE,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'Invalid input shape (VALIDATION_ERROR), more than 6 items (REQUEST_TICKET.TOO_MANY_ITEMS), an ineligible party such as a spending approver (REQUEST_PARTY.INELIGIBLE), or at least one refused item (REQUEST_TICKET.ITEMS_REFUSED, including GH-4 item reasons HOLDS_OTHER_PLAN, OTHER_PLAN_REQUEST_OPEN, SWITCH_SOURCE_INVALID with details.reason, SWITCH_SOURCE_BUSY, and DUPLICATE_APPLICATION_IN_TICKET with duplicateOfPosition). Nothing is written.',
      examples: [
        VALIDATION_EXAMPLE,
        TICKET_EXAMPLES.TOO_MANY_ITEMS,
        TICKET_EXAMPLES.ITEMS_REFUSED,
        ACCESS_EXAMPLES.REQUEST_PARTY_INELIGIBLE,
      ],
    },
  )
  async submit(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: TicketSubmitBodyDto) {
    try {
      return { ticket: await this.submission.submit(actor, body) };
    } catch (error) {
      throw toRequestTicketApiException(error);
    }
  }
}
