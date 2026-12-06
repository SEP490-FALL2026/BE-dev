import { RequestResubmissionService } from '../request-intake/request-resubmission.service';
import { ResubmitAccessRequestDto } from '../request-intake/request-resubmission.dto';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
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
import { AccessRequestResponseDto, RequestIdParamDto, SubmitBodyDto } from '../access-request/access-request.dto';
import { AccessRequestOrDraftResponseDto } from '../draft/request-draft.dto';
import { PreviewBodyDto, PreviewResponseDto } from './request-preview.dto';
import { RequestDraftService } from '../draft/request-draft.service';
import { RequestPreviewService } from './request-preview.service';
import { AccessRequestNotFoundError } from '../access-request/access-request.errors';
import {
  ACCESS_REQUEST_ERROR_EXAMPLES as EXAMPLES,
  TERM_ERROR_EXAMPLES,
  toAccessRequestApiException,
} from '../access-request/access-request.http-errors';
import { AccessRequestQueryService } from '../request-view/access-request-query.service';
import { toWire } from '../request-view/access-request.mapper';
import { AccessRequestService } from '../request-intake/access-request.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const PLAN_NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The plan does not exist (ACCESS_REQUEST.PLAN_NOT_FOUND).',
  examples: [EXAMPLES.PLAN_NOT_FOUND],
} as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The request does not exist, or the caller has no part in it (ACCESS_REQUEST.NOT_FOUND).',
  examples: [EXAMPLES.NOT_FOUND],
} as const;

/**
 * A request for access to software (`US-05-02`, `US-05-03`): any signed-in person sends one for themselves, and only the
 * people with a part in it read it. Nothing here chooses the branch, the Cost Center or who decides: the system fixes them
 * when the request is sent, and nobody changes them afterwards.
 */
@ApiTags('access-requests')
@Controller({ path: 'access-requests', version: '1' })
export class AccessRequestsController {
  constructor(
    private readonly requests: AccessRequestService,
    private readonly resubmissions: RequestResubmissionService,
    private readonly previews: RequestPreviewService,
    private readonly queries: AccessRequestQueryService,
    private readonly drafts: RequestDraftService,
  ) {}

  @Post()
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestSubmit', summary: 'Send a request for access to software' })
  @ApiSuccessResponse(AccessRequestResponseDto, {
    status: HttpStatus.CREATED,
    message: 'ACCESS_REQUEST.SUBMITTED',
    description:
      'The request is fixed to its branch and chain of steps, charged to the Unit Cost Center of the department of the sender on the day, and its need step is given to the one person the routing table names. A requester who is the current head skips the need step, and so does a request for free internal software from a department with no effective head (it goes straight to the IT Admin and carries the audit flag NO_NEED_APPROVER); a paid request from a department with no effective head waits at the need step for a head (waitingReason NO_DEPARTMENT_HEAD) and keeps its deadline when one is named. Paid requests that skip the need step are checked immediately and a blocked request stays saved for revision.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'The Super Admin sends no request (ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST).',
      examples: [EXAMPLES.SUPER_ADMIN_CANNOT_REQUEST],
    },
    PLAN_NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The application of the plan is retired (ACCESS_REQUEST.APPLICATION_RETIRED), the sender has not started working in a department yet (EMPLOYEE.NOT_STARTED), the sender belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT), the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE) or the sender already holds a seat of the plan (ACCESS_REQUEST.ALREADY_HOLDS_ACCESS, with the seat in details). A request for new access is refused when the person already has one of the plan open (ACCESS_REQUEST.OPEN_REQUEST_EXISTS, details.requestId; GH-1, BR-MF1-01e), holds another paid plan of the same application without naming it as switchFromAssignmentId (ACCESS_REQUEST.HOLDS_OTHER_PLAN, details.held; GH-4), already has an open request for another paid plan of the same application (ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN, details.requestId and details.planId; GH-4), or names a switch source already tied to an open renewal or plan-switch request (ACCESS_REQUEST.SWITCH_SOURCE_BUSY, details.reason and details.requestId).',
      examples: [
        EXAMPLES.APPLICATION_RETIRED,
        EXAMPLES.EMPLOYEE_NOT_STARTED,
        EXAMPLES.NO_DEPARTMENT,
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
        EXAMPLES.ALREADY_HOLDS_ACCESS,
        EXAMPLES.OPEN_REQUEST_EXISTS,
        EXAMPLES.HOLDS_OTHER_PLAN,
        EXAMPLES.OTHER_PLAN_REQUEST_OPEN,
        EXAMPLES.SWITCH_SOURCE_BUSY,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The form is incomplete or invalid (VALIDATION_ERROR): the reason and the term are required. The sender is the spending approver (REQUEST_PARTY.INELIGIBLE, with the sender in details.employeeIds). A device-bound plan cannot be requested through an access request (ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE). A switchFromAssignmentId that does not point to a switchable paid right held by the sender for another plan of the same application is refused (ACCESS_REQUEST.SWITCH_SOURCE_INVALID, details.reason: NOT_HELD, NOT_SAME_APPLICATION, SAME_PLAN, TYPE_NOT_SWITCHABLE, NOT_GRANTED, or ROLE_RIGHT). A person who was already named in as many requests for new access this calendar week (Monday to Sunday, organization time zone; a request withdrawn or refused still counts) as the weekly limit allows is refused until the next Monday (ACCESS_REQUEST.OPEN_LIMIT_REACHED, details.limit and details.resetsOn; GH-2, BR-MF1-01f). The time of use follows the kind of the plan: 1 to 12 months for a plan bought by the month (ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE, TERM_REQUIRED when none is given), 1 to 12 for the others, none for a plan bought once (ACCESS_REQUEST.TERM_NOT_ASKED); a contractor, a freelancer or an intern gives the months and never a right with no end (ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED), and one whose contract ended before today gets no access (ACCESS_REQUEST.TERM_CONTRACT_ENDED, details.contractEndDate). Nothing is written.',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.PLAN_BOUND_TO_DEVICE,
        EXAMPLES.REQUEST_PARTY_INELIGIBLE,
        EXAMPLES.OPEN_LIMIT_REACHED,
        EXAMPLES.SWITCH_SOURCE_INVALID,
        ...TERM_ERROR_EXAMPLES,
      ],
    },
  )
  async submit(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: SubmitBodyDto) {
    try {
      const record = await this.requests.submit(actor, body);

      return { request: toWire(await this.queries.view(record)) };
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }

  @Post('preview')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestPreview', summary: 'Preview a request before sending it' })
  @ApiSuccessResponse(PreviewResponseDto, {
    message: 'ACCESS_REQUEST.PREVIEWED',
    description:
      'What sending the request would fix, without writing anything: the cost with its estimated tax (labelled as an estimate), the chain of people who decide it with the time each step may take, the seat the sender already holds of it, and whether the request can go on to be decided as spend. There is no budget figure and no field to give an amount.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    PLAN_NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The application of the plan is retired (ACCESS_REQUEST.APPLICATION_RETIRED), the caller has not started working in a department yet (EMPLOYEE.NOT_STARTED), the caller belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT) or the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE).',
      examples: [
        EXAMPLES.APPLICATION_RETIRED,
        EXAMPLES.EMPLOYEE_NOT_STARTED,
        EXAMPLES.NO_DEPARTMENT,
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR), the plan is bound to a device (ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE), or the caller is placed in no department (REQUEST_PARTY.INELIGIBLE, details.reason UNPLACED). A spending approver is not refused here: the answer is 200 with blockedBy and canSubmit false.',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.PLAN_BOUND_TO_DEVICE, EXAMPLES.PREVIEW_REQUEST_PARTY_UNPLACED],
    },
  )
  async preview(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: PreviewBodyDto) {
    try {
      return { preview: await this.previews.preview(actor, body) };
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }

  @Post(':id/resubmission')
  @HttpCode(HttpStatus.OK)
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestResubmit', summary: 'Send a revised request again' })
  @ApiBody({ type: ResubmitAccessRequestDto, required: false })
  @ApiSuccessResponse(AccessRequestResponseDto, {
    message: 'ACCESS_REQUEST.RESUBMITTED',
    description:
      'The request is checked again or reopened at the step that returned it. When the request is waiting after a human return that has not been answered yet, a plain-text replyNote (1 to 1000 characters) is required.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    NOT_FOUND,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only the requester sends the request again (ACCESS_REQUEST.NOT_REQUESTER).',
      examples: [EXAMPLES.NOT_REQUESTER],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The request is not waiting for revision (ACCESS_REQUEST.NOT_AWAITING_REVISION), or GH-4 now refuses resubmission because the requester holds another paid plan of the same application (ACCESS_REQUEST.HOLDS_OTHER_PLAN, details.held), has another open request for another paid plan of the same application (ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN, details.requestId and details.planId), or the switch source is busy (ACCESS_REQUEST.SWITCH_SOURCE_BUSY, details.reason and details.requestId).',
      examples: [
        EXAMPLES.NOT_AWAITING_REVISION,
        EXAMPLES.HOLDS_OTHER_PLAN,
        EXAMPLES.OTHER_PLAN_REQUEST_OPEN,
        EXAMPLES.SWITCH_SOURCE_BUSY,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The id or body is invalid (VALIDATION_ERROR), a reply note is required because the request was returned by a person and has not been answered yet (ACCESS_REQUEST.REPLY_NOTE_REQUIRED, details.returnedStepId), or the stored switchFromAssignmentId is no longer valid (ACCESS_REQUEST.SWITCH_SOURCE_INVALID, details.reason).',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.REPLY_NOTE_REQUIRED, EXAMPLES.SWITCH_SOURCE_INVALID],
    },
  )
  async resubmit(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: RequestIdParamDto,
    @Body() body: ResubmitAccessRequestDto = {},
  ) {
    try {
      return {
        request: toWire(await this.queries.view(await this.resubmissions.resubmit(actor, params.id, body))),
      };
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }

  @Get(':id')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestGet', summary: 'Get a request for access to software' })
  @ApiSuccessResponse(AccessRequestOrDraftResponseDto, {
    message: 'ACCESS_REQUEST.FETCHED',
    description:
      'The request with the person who holds its need step, the row of the routing table that named them (or why nobody holds it) and its fixed one-step or via-head routing. It is read by the people who read it in their history: the sender, the person it is for, whoever holds or held a need step, the head today of the department it was sent from, an IT Admin, a spending approver once a spend step was opened on it and Finance once its spend was approved; nobody else, the Super Admin included, learns that it exists. The person who saved a draft reads it here too, as `draft` instead of `request`: a draft is not a request yet, so it has no price, step or Cost Center, and nobody else reads it (the id of a draft that is owned by somebody else answers as one that does not exist).',
  })
  @ApiErrorResponses(...AUTH_ERRORS, NOT_FOUND, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The id is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: RequestIdParamDto) {
    try {
      return await this.requestOrOwnDraft(actor, params.id);
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }

  /**
   * The request when the caller may see it; else their own draft with that id; else the answer of a request that does
   * not exist. Only the miss reaches for the draft, so reading a request that was sent costs what it always did.
   */
  private async requestOrOwnDraft(actor: AuthenticatedPrincipal, id: string) {
    try {
      return { request: toWire(await this.queries.get(actor, id)) };
    } catch (error) {
      if (!(error instanceof AccessRequestNotFoundError)) throw error;
      const draft = await this.drafts.readOwn(actor, id);
      if (draft === null) throw error;

      return { draft };
    }
  }
}
