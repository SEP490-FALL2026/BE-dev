import { Body, Controller, Delete, Get, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import {
  ApiSuccessResponse,
  SUCCESS_MESSAGE_OVERRIDE,
} from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { AuthenticatedOnly } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { GROUP_REQUEST_ERROR_EXAMPLES, toGroupRequestApiException } from '../group-request/group-request.http-errors';
import {
  ACCESS_REQUEST_ERROR_EXAMPLES as EXAMPLES,
  TERM_ERROR_EXAMPLES,
  toAccessRequestApiException,
} from '../access-request/access-request.http-errors';
import { AccessRequestQueryService } from '../request-view/access-request-query.service';
import { toWire } from '../request-view/access-request.mapper';
import {
  AccessRequestDraftPageResponseDto,
  AccessRequestDraftResponseDto,
  DraftListQueryDto,
  DraftParamDto,
  DraftSaveBodyDto,
  DraftSubmitBodyDto,
  DraftSubmitResponseDto,
} from './request-draft.dto';
import type { DraftKind } from '../request-draft/request-draft.policy';
import { RequestDraftSubmitService } from './request-draft-submit.service';
import { RequestDraftService } from './request-draft.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const SUPER_ADMIN = {
  status: HttpStatus.FORBIDDEN,
  description:
    'The Super Admin sends no request, so keeps no draft of one (ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST).',
  examples: [EXAMPLES.SUPER_ADMIN_CANNOT_REQUEST],
} as const;
const DRAFT_NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The request is not a draft of the caller, or does not exist (ACCESS_REQUEST.NOT_FOUND).',
  examples: [EXAMPLES.NOT_FOUND],
} as const;
const NOT_DRAFT = {
  status: HttpStatus.CONFLICT,
  description: 'The request is the caller’s and was sent already: it is no longer a draft (ACCESS_REQUEST.NOT_DRAFT).',
  examples: [EXAMPLES.NOT_DRAFT],
} as const;

/** The message of the operation that sends each kind of request: a draft that is sent answers as that operation does. */
const SUBMITTED_MESSAGE: Readonly<Record<DraftKind, string>> = {
  INDIVIDUAL: 'ACCESS_REQUEST.SUBMITTED',
  GROUP: 'GROUP_REQUEST.SUBMITTED',
};

/** GH-1 of the person a draft is sent for (`BR-MF1-01`): another request of the plan open. */
const GH_CONFLICT_EXAMPLES = [
  EXAMPLES.OPEN_REQUEST_EXISTS,
  EXAMPLES.HOLDS_OTHER_PLAN,
  EXAMPLES.OTHER_PLAN_REQUEST_OPEN,
  EXAMPLES.SWITCH_SOURCE_BUSY,
];
const DRAFT_SUBMIT_UNPROCESSABLE = [
  VALIDATION_EXAMPLE,
  EXAMPLES.PLAN_BOUND_TO_DEVICE,
  EXAMPLES.REQUEST_PARTY_INELIGIBLE,
  EXAMPLES.SWITCH_SOURCE_INVALID,
  ...TERM_ERROR_EXAMPLES,
  EXAMPLES.OPEN_LIMIT_REACHED,
  GROUP_REQUEST_ERROR_EXAMPLES.TOO_FEW_LINES,
] as const;

/**
 * The drafts of paid requests: what a person saves when their department has no Cost Center yet and a paid request
 * cannot be sent. A draft is the sender's alone: it is listed, sent and deleted only by them, and it is never a request until it is
 * sent (no queue, no `KPI-2`, no count of open work, no reader of a request sees it). Saving runs no gate; sending runs every gate of
 * the operation that sends that kind of request. There is no operation that changes a draft: delete it and save it again. The Super
 * Admin sends no request, and keeps no draft. This controller is declared before the one of `access-requests/:id`, so that the path
 * `drafts` is a route of its own and never an id.
 */
@ApiTags('access-requests')
@Controller({ path: 'access-requests/drafts', version: '1' })
export class RequestDraftsController {
  constructor(
    private readonly drafts: RequestDraftService,
    private readonly submissions: RequestDraftSubmitService,
    private readonly queries: AccessRequestQueryService,
  ) {}

  @Post()
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestDraftSave', summary: 'Save a request as a draft' })
  @ApiSuccessResponse(AccessRequestDraftResponseDto, {
    status: HttpStatus.CREATED,
    message: 'ACCESS_REQUEST.DRAFT_SAVED',
    description:
      'Keeps what the sender filled for an individual request or a request for a group (the body is the one of the operation that sends it, with its kind), without any gate: no Cost Center, no check of the budget, no step, no commitment, and it counts for nothing. It is listed, sent and deleted only by the sender; to change it, delete it and save it again.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    SUPER_ADMIN,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The plan does not exist (ACCESS_REQUEST.PLAN_NOT_FOUND).',
      examples: [EXAMPLES.PLAN_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The sender or a person named in a group draft has not started working in a department yet (EMPLOYEE.NOT_STARTED), or the sender belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT).',
      examples: [EXAMPLES.EMPLOYEE_NOT_STARTED, EXAMPLES.NO_DEPARTMENT],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid for its kind (VALIDATION_ERROR), the plan is bound to a device (ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE), or the sender, or a person of a group draft, is the spending approver (REQUEST_PARTY.INELIGIBLE). Nothing is saved.',
      examples: [VALIDATION_EXAMPLE, EXAMPLES.PLAN_BOUND_TO_DEVICE, EXAMPLES.REQUEST_PARTY_INELIGIBLE],
    },
  )
  async save(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: DraftSaveBodyDto) {
    try {
      return { draft: await this.drafts.save(actor, body) };
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }

  @Get()
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestDraftList', summary: 'List the drafts of the caller' })
  @ApiSuccessResponse(AccessRequestDraftPageResponseDto, {
    message: 'ACCESS_REQUEST.DRAFTS_LISTED',
    description:
      'The drafts the caller saved and nobody else’s, the newest first and then by id, a page at a time (pageSize 1 to 100, 20 when left out): the kind, the department and the plan, and how many people it is for.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, SUPER_ADMIN, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The page or its size is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: DraftListQueryDto) {
    try {
      return await this.drafts.list(actor, query);
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }

  @Post(':id/submission')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestDraftSubmit', summary: 'Send a draft' })
  @ApiSuccessResponse(DraftSubmitResponseDto, {
    status: HttpStatus.CREATED,
    message: 'ACCESS_REQUEST.SUBMITTED',
    description:
      'Sends the draft by the operation that sends that kind of request, with every gate it has (the finance setup of the department of the sender on the day first), on what was saved: the draft becomes the request, sent now. It answers as that operation does, with its message (GROUP_REQUEST.SUBMITTED for a group). When a gate refuses, the answer is that operation’s own and the draft stays as it was.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    SUPER_ADMIN,
    {
      status: HttpStatus.NOT_FOUND,
      description:
        'The request is not a draft of the caller (ACCESS_REQUEST.NOT_FOUND), or the plan no longer exists (ACCESS_REQUEST.PLAN_NOT_FOUND).',
      examples: [EXAMPLES.NOT_FOUND, EXAMPLES.PLAN_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The request was sent already (ACCESS_REQUEST.NOT_DRAFT), the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE), the application of the plan is retired (ACCESS_REQUEST.APPLICATION_RETIRED), the sender or a group line has not started working in a department yet (EMPLOYEE.NOT_STARTED), the sender belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT) or already holds a seat of the plan (ACCESS_REQUEST.ALREADY_HOLDS_ACCESS). A request for new access is refused when the person already has one of the plan open (ACCESS_REQUEST.OPEN_REQUEST_EXISTS, details.requestId; GH-1, BR-MF1-01), holds another paid plan of the same application without switchFromAssignmentId (ACCESS_REQUEST.HOLDS_OTHER_PLAN, details.held; GH-4), has an open request for another paid plan of the same application (ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN, details.requestId and details.planId; GH-4), or names a busy switch source (ACCESS_REQUEST.SWITCH_SOURCE_BUSY, details.reason and details.requestId). The refusals particular to a group are those of its own operation.',
      examples: [
        EXAMPLES.NOT_DRAFT,
        EXAMPLES.FINANCE_SETUP_INCOMPLETE,
        EXAMPLES.APPLICATION_RETIRED,
        EXAMPLES.EMPLOYEE_NOT_STARTED,
        EXAMPLES.NO_DEPARTMENT,
        EXAMPLES.ALREADY_HOLDS_ACCESS,
        ...GH_CONFLICT_EXAMPLES,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The id is invalid (VALIDATION_ERROR), the sender is the spending approver (REQUEST_PARTY.INELIGIBLE), the saved switchFromAssignmentId is invalid (ACCESS_REQUEST.SWITCH_SOURCE_INVALID, details.reason), or the time of use the draft was saved with is refused: ACCESS_REQUEST.TERM_REQUIRED (a plan bought by the month, or a contractor, freelancer or intern, with no months), TERM_MONTHS_OUT_OF_RANGE (1 to 12 for a plan bought by the month, 1 to 12 for the others), TERM_NOT_ASKED (a plan bought once takes none) TERM_LONG_TERM_NOT_ALLOWED (no end for a contractor, freelancer or intern; for a group, that person is named on their own line) or TERM_CONTRACT_ENDED (the contract of a contractor, freelancer or intern ended before today, details.contractEndDate; for a group, on their own line). A group draft with fewer than two different people is refused as GROUP_REQUEST.TOO_FEW_LINES. A person who was already named in as many requests for new access this calendar week (Monday to Sunday, organization time zone; a request withdrawn or refused still counts) as the weekly limit allows is refused until the next Monday (ACCESS_REQUEST.OPEN_LIMIT_REACHED, details.limit and details.resetsOn; GH-2, BR-MF1-01f). Nothing changes: the draft stays, to be saved again with another time of use.',
      examples: DRAFT_SUBMIT_UNPROCESSABLE,
    },
  )
  async submit(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: DraftParamDto,
    @Body() _body: DraftSubmitBodyDto,
    @Req() request: Record<string, unknown>,
  ) {
    try {
      const sent = await this.submissions.submit(actor, params.id);
      request[SUCCESS_MESSAGE_OVERRIDE] = SUBMITTED_MESSAGE[sent.kind];

      return { request: toWire(await this.queries.view(sent.record)) };
    } catch (error) {
      // The answer is the one of the operation that sends this kind of request: its own refusals (a group) keep their own codes, and
      // every other error is mapped as the request routes map it.
      throw toGroupRequestApiException(error);
    }
  }

  @Delete(':id')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'accessRequestDraftDelete', summary: 'Delete a draft' })
  @ApiSuccessResponse(AccessRequestDraftResponseDto, {
    message: 'ACCESS_REQUEST.DRAFT_DELETED',
    description:
      'Deletes the draft and what hangs from it in one transaction, and answers with what it was. The Audit Trail keeps its kind, plan and department. A request the caller sent already is not a draft and is not deleted.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, SUPER_ADMIN, DRAFT_NOT_FOUND, NOT_DRAFT, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The id is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async delete(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: DraftParamDto) {
    try {
      return { draft: await this.drafts.delete(actor, params.id) };
    } catch (error) {
      throw toAccessRequestApiException(error);
    }
  }
}
