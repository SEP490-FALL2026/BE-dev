import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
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
import { AccessRequestQueryService } from '../request-view/access-request-query.service';
import { toWire } from '../request-view/access-request.mapper';
import { PricingViewService } from '../request-view/pricing-view.service';
import { GroupCandidateService } from './group-candidate.service';
import {
  GroupBodyDto,
  GroupCandidatesQueryDto,
  GroupCandidatesResponseDto,
  GroupCheckResponseDto,
  GroupResponseDto,
} from '../group-request/group-request.dto';
import { ACCESS_REQUEST_ERROR_EXAMPLES } from '../access-request/access-request.http-errors';
import { GROUP_REQUEST_ERROR_EXAMPLES, toGroupRequestApiException } from '../group-request/group-request.http-errors';
import { GroupRequestService } from './group-request.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;

/**
 * A request for a group of people of one department (`US-05-17`): an Employee names up to ten people, a head as many as the
 * department has, and the check says what is wrong with each at the moment it is added, without writing anything. The
 * people go to the step that holds them and are decided one by one afterwards.
 */
@ApiTags('group-requests')
@Controller({ version: '1' })
export class GroupRequestsController {
  constructor(
    private readonly groups: GroupRequestService,
    private readonly candidates: GroupCandidateService,
    private readonly queries: AccessRequestQueryService,
    private readonly money: PricingViewService,
  ) {}

  @Post('group-requests/check')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'groupRequestCheck', summary: 'Check a request for a group before sending it' })
  @ApiSuccessResponse(GroupCheckResponseDto, {
    message: 'GROUP_REQUEST.CHECKED',
    description:
      'What sending the request for the group would do, without writing anything: whether the plan takes a group, whether too many people were named, and, for every person, whether they can be in it and why not; the cost for one person and for all of them, and whether it has a spend step. This is where a person who cannot be named is refused as they are added.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The plan does not exist (ACCESS_REQUEST.PLAN_NOT_FOUND).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.PLAN_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The application of the plan is retired (ACCESS_REQUEST.APPLICATION_RETIRED), the caller or a person named has not started working in a department yet (EMPLOYEE.NOT_STARTED), the caller belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT) or the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE).',
      examples: [
        GROUP_REQUEST_ERROR_EXAMPLES.APPLICATION_RETIRED,
        GROUP_REQUEST_ERROR_EXAMPLES.PLAN_NOT_OFFERED,
        GROUP_REQUEST_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
        GROUP_REQUEST_ERROR_EXAMPLES.NO_DEPARTMENT,
        GROUP_REQUEST_ERROR_EXAMPLES.FINANCE_SETUP_INCOMPLETE,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR), the plan is bound to a device (ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE), or the sender is the spending approver (REQUEST_PARTY.INELIGIBLE).',
      examples: [
        VALIDATION_EXAMPLE,
        GROUP_REQUEST_ERROR_EXAMPLES.PLAN_BOUND_TO_DEVICE,
        GROUP_REQUEST_ERROR_EXAMPLES.REQUEST_PARTY_INELIGIBLE,
      ],
    },
  )
  async check(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: GroupBodyDto) {
    try {
      const checked = await this.groups.check(actor, body);
      const { pricing } = checked;
      const perPerson =
        pricing.amount !== null && checked.lineCount > 0
          ? await this.money.moneyView({
              amountMinor: pricing.amount.amountMinor / BigInt(checked.lineCount),
              currency: pricing.amount.currency,
            })
          : null;

      return {
        ...checked,
        hasSpendStep: true,
        pricing: await this.money.view(pricing),
        amountPerPerson: perPerson,
      };
    } catch (error) {
      throw toGroupRequestApiException(error);
    }
  }

  @Post('group-requests')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'groupRequestSubmit', summary: 'Send a request for a group of people' })
  @ApiSuccessResponse(GroupResponseDto, {
    status: HttpStatus.CREATED,
    message: 'GROUP_REQUEST.SUBMITTED',
    description:
      'One request for the people named, each a line with a state of its own, charged to the Unit Cost Center of the department of the sender on the day with one amount for all of them. A head who sends confirms the need of the others by sending; an Employee who sends has the people decided by the head of the department. The head of a department cannot be one of the people: that line is refused with the reason HEAD_IN_GROUP. Everything is written or nothing is.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'The Super Admin sends no request (ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.SUPER_ADMIN_CANNOT_REQUEST],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The plan does not exist (ACCESS_REQUEST.PLAN_NOT_FOUND).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.PLAN_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'The application of the plan is retired (ACCESS_REQUEST.APPLICATION_RETIRED), the sender or a person named has not started working in a department yet (EMPLOYEE.NOT_STARTED), the sender belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT) or the department has no Cost Center in use yet (FINANCE.SETUP_INCOMPLETE).',
      examples: [
        GROUP_REQUEST_ERROR_EXAMPLES.APPLICATION_RETIRED,
        GROUP_REQUEST_ERROR_EXAMPLES.PLAN_NOT_OFFERED,
        GROUP_REQUEST_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
        GROUP_REQUEST_ERROR_EXAMPLES.NO_DEPARTMENT,
        GROUP_REQUEST_ERROR_EXAMPLES.FINANCE_SETUP_INCOMPLETE,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The body is invalid (VALIDATION_ERROR); the plan does not take a group (GROUP_REQUEST.PLAN_NOT_ELIGIBLE, with details.reason KIND_NOT_MULTI_SEAT for a plan that gives no account of its own to each person, NOT_PAID_SOFTWARE for internal software); too many people are named (GROUP_REQUEST.TOO_MANY_LINES), fewer than two different people (GROUP_REQUEST.TOO_FEW_LINES, with min), a time of use the plan refuses (ACCESS_REQUEST.TERM_REQUIRED, TERM_MONTHS_OUT_OF_RANGE or TERM_NOT_ASKED) or a person twice (GROUP_REQUEST.DUPLICATE_LINE); a person cannot be in it (GROUP_REQUEST.LINES_REFUSED, with each person and the reason); the sender is the spending approver (REQUEST_PARTY.INELIGIBLE), and a line that is the spending approver is refused as a line with the reason SPENDING_APPROVER, one that is a head of a department with the reason HEAD_IN_GROUP. Nothing is written.',
      examples: [
        VALIDATION_EXAMPLE,
        GROUP_REQUEST_ERROR_EXAMPLES.PLAN_BOUND_TO_DEVICE,
        GROUP_REQUEST_ERROR_EXAMPLES.PLAN_NOT_ELIGIBLE,
        GROUP_REQUEST_ERROR_EXAMPLES.TOO_MANY_LINES,
        GROUP_REQUEST_ERROR_EXAMPLES.TOO_FEW_LINES,
        ACCESS_REQUEST_ERROR_EXAMPLES.TERM_REQUIRED,
        ACCESS_REQUEST_ERROR_EXAMPLES.TERM_MONTHS_OUT_OF_RANGE,
        ACCESS_REQUEST_ERROR_EXAMPLES.TERM_NOT_ASKED,
        GROUP_REQUEST_ERROR_EXAMPLES.DUPLICATE_LINE,
        GROUP_REQUEST_ERROR_EXAMPLES.LINES_REFUSED,
        GROUP_REQUEST_ERROR_EXAMPLES.REQUEST_PARTY_INELIGIBLE,
      ],
    },
  )
  async submit(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: GroupBodyDto) {
    try {
      const record = await this.groups.submit(actor, body);

      return { request: toWire(await this.queries.view(record)) };
    } catch (error) {
      throw toGroupRequestApiException(error);
    }
  }

  @Get('group-request-candidates')
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'groupRequestCandidateList', summary: 'List the people who may be named in a group' })
  @ApiSuccessResponse(GroupCandidatesResponseDto, {
    message: 'GROUP_REQUEST.CANDIDATES_LISTED',
    description:
      'The people of the department of the caller who still work here and have a work email, by name, to pick from when naming the people of a request for a group. Only the name and the work email of each: no job title, no tools they hold. Searched by name or email.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The caller has not started working in a department yet (EMPLOYEE.NOT_STARTED) or belongs to no department (ACCESS_REQUEST.NO_DEPARTMENT).',
      examples: [GROUP_REQUEST_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED, GROUP_REQUEST_ERROR_EXAMPLES.NO_DEPARTMENT],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The query is invalid (VALIDATION_ERROR), or the caller is the spending approver and so sends no group (REQUEST_PARTY.INELIGIBLE).',
      examples: [VALIDATION_EXAMPLE, GROUP_REQUEST_ERROR_EXAMPLES.REQUEST_PARTY_INELIGIBLE],
    },
  )
  async candidateList(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: GroupCandidatesQueryDto) {
    try {
      return await this.candidates.page(actor, query);
    } catch (error) {
      throw toGroupRequestApiException(error);
    }
  }
}
