import { Body, Controller, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  CloseFailedBodyDto,
  CompleteBodyDto,
  FailureBodyDto,
  GrantBodyDto,
  GrantResponseDto,
  HandOffBodyDto,
  ListTasksQueryDto,
  TaskIdParamDto,
  TaskPageResponseDto,
  TaskResponseDto,
} from '../provisioning.dto';
import {
  PROVISIONING_ERROR_EXAMPLES,
  PROVISIONING_GRANT_EXAMPLES,
  toProvisioningApiException,
} from '../provisioning.http-errors';
import { ProvisioningDecisionService } from './provisioning-decision.service';
import { ProvisioningGrantService } from './provisioning-grant.service';
import { ProvisioningService } from './provisioning.service';
import { toSummaryWire, toWire } from '../provisioning-task.mapper';

const COMPLETE_CONFLICT_EXAMPLES = [
  PROVISIONING_ERROR_EXAMPLES.NOT_MANUAL,
  PROVISIONING_ERROR_EXAMPLES.NOT_IN_PROGRESS,
  PROVISIONING_ERROR_EXAMPLES.IS_REVOCATION,
  PROVISIONING_ERROR_EXAMPLES.PLAN_BOUND_TO_DEVICE,
  PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
  PROVISIONING_ERROR_EXAMPLES.KEY_NOT_IN_STORE,
  PROVISIONING_ERROR_EXAMPLES.KEY_WITHDRAWN,
  PROVISIONING_ERROR_EXAMPLES.KEY_SUBSCRIPTION_MISMATCH,
  PROVISIONING_ERROR_EXAMPLES.SWITCH_SOURCE_BUSY,
  PROVISIONING_ERROR_EXAMPLES.SWITCH_SOURCE_CHANGED,
] as const;

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const IT_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only an IT Admin works the queue of provisioning tasks.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;
/** The task routes: only an acting IT Admin (in charge or appointed substitute) for the task department may act. */
const TASK_WORKER_FORBIDDEN = {
  status: HttpStatus.FORBIDDEN,
  description:
    'Only an acting IT Admin (in charge or appointed substitute) for the task department may perform this action (PROVISIONING.NOT_IN_CHARGE).',
  examples: [FORBIDDEN_EXAMPLE, PROVISIONING_ERROR_EXAMPLES.NOT_IN_CHARGE],
} as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The task does not exist or is outside the caller read scope (PROVISIONING_TASK.NOT_FOUND).',
  examples: [PROVISIONING_ERROR_EXAMPLES.TASK_NOT_FOUND],
} as const;

/**
 * The queue of the work that makes a seat real (`US-07-01`, `US-07-02`): the grant of a request, and the task a person
 * takes, completes with evidence, or reports as not done. Nothing here completes, fails or deletes a task by itself or by
 * time, and nothing takes or stores a password or a key: the account of the IT Admin who works is their own.
 */
@ApiTags('provisioning-tasks')
@Controller({ path: 'provisioning-tasks', version: '1' })
export class ProvisioningTasksController {
  constructor(
    private readonly provisioning: ProvisioningService,
    private readonly grants: ProvisioningGrantService,
    private readonly decisions: ProvisioningDecisionService,
  ) {}

  @Post()
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskGrant', summary: 'Grant a seat to the beneficiary of a request' })
  @ApiSuccessResponse(GrantResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PROVISIONING_TASK.CREATED',
    description:
      'The seat is taken from today by an assignment of source REQUEST, and a manual task is made that the acting IT Admin who pressed has already taken: it is in progress (IN_PROGRESS) under their account (claimedBy), recording the acting default responsible employee (appointed substitute or in-charge IT Admin) at creation time. Pressing again for the same request (for a request for a group, the same person), or another acting IT Admin pressing, makes nothing new: the answer is the task that exists, 201 with no warnings, still taken by whoever took it first. K5 takes no subscription and no seat. The seat is taken from the subscription of the plan, with no department filter: a subscription has no owning department. The task of a K1 grant carries k1Checklist (variant GRANT) to tick before it is completed. For the request of a service account the IT Admin enters the account identifier (not read from the request) and may name another active person of the owning department to answer for it (responsibleEmployeeId); the assignment is a service one, owned by that department and charged to its Unit Cost Center, with the purpose as its reason.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Only an acting IT Admin (in charge or appointed substitute) for the beneficiary department may grant this request (PROVISIONING.NOT_IN_CHARGE).',
      examples: [FORBIDDEN_EXAMPLE, PROVISIONING_ERROR_EXAMPLES.NOT_IN_CHARGE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description:
        'The request, the subscription, the plan or the beneficiary does not exist (REQUEST.NOT_FOUND, SUBSCRIPTION.NOT_FOUND, PLAN.NOT_FOUND, EMPLOYEE.NOT_FOUND).',
      // The plan and the beneficiary of a request always exist (plans and people are never deleted): not shown.
      examples: PROVISIONING_GRANT_EXAMPLES.NOT_FOUND,
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'PROVISIONING.REQUEST_NOT_APPROVED, REQUEST_ENDED (the request was refused, withdrawn, cancelled or closed as failed; a request that was granted answers with its task instead, 201), REQUEST_NOT_IN_CATALOG (the software is not registered in the catalog yet), REQUEST_BOUNDARY_NOT_CHECKED and RESPONSIBLE_NOT_IN_DEPARTMENT (only for a request for a service account kept from the earlier releases: its boundary was not accepted, or the person who answers for it left its department or the company), TYPE_NOT_SUPPORTED (K3), PLAN_BOUND_TO_DEVICE (the K4 plan moved from ACCOUNT to a device-bound mode after the Request was submitted), BENEFICIARY_DEPARTED (the person has left, or a departure has blocked their access from today though they are not marked left yet: details.cause LEFT or ACCESS_BLOCKED, details.nextStep CANCEL_REQUEST), BENEFICIARY_NOT_STARTED (details.startsOn: the person joins later), EMPLOYEE.NOT_STARTED (the beneficiary has not started working in a department yet), CONTRACT_ENDED (details.contractEndDate: the contract of a contractor, freelancer or intern ended before today, so no seat is granted), PURCHASE_NOT_ALLOWED (a `purchase` was sent while the plan still has a free seat in that workspace (K2) or a free key (K4): details.freeSeats and details.subscriptionIds), SWITCH_SAME_SUBSCRIPTION (an in-place plan switch within the same subscription is unavailable for this case: details.subscriptionId, details.switchFromAssignmentId and details.reason — NOT_K2, SOURCE_ON_OTHER_PERIOD, NEXT_PERIOD_RECORDED, SOURCE_NOT_STARTED, ROLE_RIGHT, MACHINE_ACCOUNT, MEMBERS_COUNTING or ACCOUNT_DIFFERS), SWITCH_SOURCE_BUSY (the old seat already has an open revocation or another pending in-place switch: details.sourceAssignmentId, details.reason REVOCATION_OPEN with details.revocationTaskId or SWITCH_PENDING with details.revocationTaskId null), SEAT_TARGET.APPLICATION_RETIRED, or LICENSE_ASSIGNMENT.SEAT_CAPACITY (the subscription has no free seat and no `purchase` was sent: details.freeSeatsInPool is how many seats the other subscriptions of the plan hold free). A refused purchase is kept in the audit trail with the free seats (PROVISIONING_TASK.PURCHASE_REFUSED).',
      examples: PROVISIONING_GRANT_EXAMPLES.CONFLICT,
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR) or refused: PROVISIONING.PERSONAL_ACCOUNT, ACCOUNT_IDENTIFIER_REQUIRED (a service account without the identifier the IT Admin enters), RESPONSIBLE_INVALID (the person named is not active in the owning department, or the request is not for a service account), REQUEST_PARTY.INELIGIBLE (the person named is the spending approver, who answers for no account of a request), WORKSPACE_CHOICE_REQUIRED (choose a subscription when a K2 plan serves multiple workspaces; details.workspaces lists the choices), SUBSCRIPTION_NOT_ALLOWED (a K5 plan names none), SUBSCRIPTION_PLAN_MISMATCH, SUBSCRIPTION_NOT_GRANTABLE (the subscription named is of the plan but no seat can be taken from it today: its period ended, a next period that runs took it over, or it was recorded as cancelled), SUBSCRIPTION_NEXT_PERIOD_SEATS (a next period a department owns, recorded ahead of its start, continues the subscription and buys no seat for this one, which goes on into it: raise the seats of that period first; nothing was written. A next period of the shared pool buys that seat itself and the IT Admin who answers for it is told), SUBSCRIPTION_QUANTITY_UNKNOWN, PURCHASE_NOT_APPLICABLE (a `purchase` for a plan that is not K2 or K4), PURCHASE_REASON_REQUIRED (the pool is empty but a seat is still being taken back: say why buying cannot wait), SEAT_TARGET.SUBSCRIPTION_DRAFT (details.missing lists what the subscription lacks), LICENSE_ASSIGNMENT.OVERLAP (when a live revocation task on the replaced right cannot be withdrawn automatically — for example it is in progress, failed, completed, or holds a non-transfer reason — details carries conflictingAssignmentId, revocationTaskId and revocationStatus), or IDENTIFIER_IN_USE. The IT Admin gives no end day: a body with `expectedEndDate` is a VALIDATION_ERROR, and the seat ends on the day of the request or, when it names none, when its term ends.',
      examples: [VALIDATION_EXAMPLE, ...PROVISIONING_GRANT_EXAMPLES.UNPROCESSABLE],
    },
  )
  async grant(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: GrantBodyDto) {
    try {
      const { task, warnings, otherWorkspaces } = await this.grants.grant(actor, body);

      return { task: toWire(task), warnings, otherWorkspaces };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Get()
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskList', summary: 'List the provisioning queue' })
  @ApiSuccessResponse(TaskPageResponseDto, {
    message: 'PROVISIONING_TASK.LISTED',
    description:
      'The tasks of both channels in one queue, the oldest first, each with the time it has taken. scope MINE lists tasks whose beneficiary belongs to a department the caller acts for (in charge or appointed substitute); scope ALL lists tasks within the caller IT Admin read scope. Each row shows actingItAdmins and awaitingItAdmin. A revocation says the day it may not be done before (notBefore), its due day (dueOn) and whether it may be taken today (claimableNow); claimableNow=true lists only what may be taken today, false only the revocations still in their grace. overdue=true lists only the tasks past their due day that are not over (completed, cancelled or closed as failed), the late revocations of a departure among them, false all the others.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, IT_ONLY, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The query is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: ListTasksQueryDto) {
    try {
      const page = await this.provisioning.list(actor, query);

      return { items: page.items.map(toSummaryWire), pagination: page.pagination };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Get(':id')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskGet', summary: 'Get the card of a provisioning task' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.FETCHED',
    description:
      'The task with the steps of its kind of provisioning and what ends it. A K1 task also carries k1Checklist: the steps the IT Admin ticks to complete it, each with its order and, once completed, the instant it was ticked. The grant of a K1 seat has the variant GRANT (register on the company email of the person themself; do not turn on multi-factor sign-in with a personal device); a K1 revocation has DEPARTURE or STILL_EMPLOYED as the server decides from why the seat is revoked.',
  })
  @ApiErrorResponses(...AUTH_ERRORS, IT_ONLY, NOT_FOUND, {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The id is invalid (VALIDATION_ERROR).',
    examples: [VALIDATION_EXAMPLE],
  })
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: TaskIdParamDto) {
    try {
      return { task: toWire(await this.provisioning.get(actor, params.id)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/claim')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskClaim', summary: 'Take a provisioning task to work on it' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.CLAIMED',
    description:
      'The task is in progress under the name of this acting IT Admin, and another acting IT Admin for the department may take it over. Taking it again is a no-op. A revocation is taken whoever its beneficiary is, a person who left included.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'PROVISIONING_TASK.NOT_MANUAL, NOT_CLAIMABLE (done or failed), NOT_BEFORE (a revocation still in its grace: details.notBefore is the first day it can be taken), EMPLOYEE.NOT_STARTED (the beneficiary has not started working in a department yet), or PROVISIONING.BENEFICIARY_DEPARTED (the person has left or is blocked by a departure, details.cause says which: close the request as cancelled; a task already being worked is not refused).',
      examples: [
        PROVISIONING_ERROR_EXAMPLES.NOT_MANUAL,
        PROVISIONING_ERROR_EXAMPLES.NOT_CLAIMABLE,
        PROVISIONING_ERROR_EXAMPLES.NOT_BEFORE,
        PROVISIONING_ERROR_EXAMPLES.BENEFICIARY_DEPARTED,
        PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The id is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async claim(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: TaskIdParamDto) {
    try {
      return { task: toWire(await this.provisioning.claim(actor, params.id)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/complete')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskComplete', summary: 'Complete a provisioning task with evidence' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.COMPLETED',
    description:
      'The task is completed under the name of this acting IT Admin for the task department. Attach 1 to 3 uploaded PROVISIONING_EVIDENCE files. The completion note is optional. A K4 grant names the free key of the store its seat is given (licenseKeyId; a key bought with the grant is imported into the store first): the key becomes ASSIGNED to the seat in the same transaction (LICENSE_KEY.ASSIGNED in the audit trail). A K2 or K4 grant taken from the pool with nothing bought records the cost it avoided; the request of a K4 grant taken from the pool gives back all of its commitment (GRANTED_FROM_POOL). A task of the kind EXTEND (the extension of a right whose renewal was approved) grants nothing: completing it writes the record that follows the renewed one and completes the renewal. The grant of a K1 seat is completed with k1Checklist: both steps of the card ticked (done true, each with the instant it was done, in the order of the card); an optional note may be written in k1Checklist.evidence or beside it; the steps are kept with the task and shown on its card. Another kind of grant, and an extension, take no k1Checklist.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    {
      status: HttpStatus.NOT_FOUND,
      description:
        'The task does not exist (PROVISIONING_TASK.NOT_FOUND) or the key named does not (LICENSE_KEY.NOT_FOUND).',
      examples: [PROVISIONING_ERROR_EXAMPLES.TASK_NOT_FOUND, PROVISIONING_ERROR_EXAMPLES.KEY_NOT_FOUND],
    },
    {
      status: HttpStatus.CONFLICT,
      description:
        'PROVISIONING_TASK.NOT_MANUAL or NOT_IN_PROGRESS, IS_REVOCATION (a revocation is completed by its own route), PROVISIONING.PLAN_BOUND_TO_DEVICE (the K4 plan moved from ACCOUNT to a device-bound mode), EMPLOYEE.NOT_STARTED (the beneficiary has not started working in a department yet), PROVISIONING.SWITCH_SOURCE_BUSY (the old seat of an in-place plan switch has a live revocation task: details.sourceAssignmentId, details.reason REVOCATION_OPEN and details.revocationTaskId), PROVISIONING.SWITCH_SOURCE_CHANGED (the old seat or target plan of an in-place plan switch changed after opening so the task must be closed: details.sourceAssignmentId and details.reason — NEXT_PERIOD_RECORDED, TARGET_NOT_SERVING, MACHINE_ACCOUNT, CARRIED, ENDS_LATER or SUPERSEDED); or the key named is not free in the store (LICENSE_KEY.NOT_IN_STORE: another grant took it), was withdrawn from it (LICENSE_KEY.WITHDRAWN) or belongs to another purchase than the seat (LICENSE_KEY.SUBSCRIPTION_MISMATCH). Nothing is written.',
      examples: COMPLETE_CONFLICT_EXAMPLES,
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR), has no evidence files (EVIDENCE_FILE_REQUIRED), a K4 grant names no key (PROVISIONING.KEY_REQUIRED) or a grant of another kind names one (PROVISIONING.KEY_NOT_APPLICABLE), or the checklist of a K1 grant is refused: a step missing, not ticked or with no time, or no checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE), a step timed before one that comes first (PROVISIONING.K1_CHECKLIST_OUT_OF_ORDER), a step the grant does not have or sent twice, or a checklist sent for a grant that takes none (PROVISIONING.K1_CHECKLIST_NOT_ALLOWED). A refused checklist of a K1 grant tells details.variant (GRANT) and details.codes, the steps expected in order. The task is unchanged. Invalid evidence files return PROVISIONING_TASK.EVIDENCE_FILE_INVALID with details.problem.',
      examples: [
        VALIDATION_EXAMPLE,
        PROVISIONING_ERROR_EXAMPLES.EVIDENCE_FILE_INVALID,
        PROVISIONING_ERROR_EXAMPLES.COMPLETION_FILES_REQUIRED,
        PROVISIONING_ERROR_EXAMPLES.KEY_REQUIRED,
        PROVISIONING_ERROR_EXAMPLES.KEY_NOT_APPLICABLE,
        PROVISIONING_ERROR_EXAMPLES.GRANT_K1_CHECKLIST_INCOMPLETE,
        PROVISIONING_ERROR_EXAMPLES.GRANT_K1_CHECKLIST_OUT_OF_ORDER,
        PROVISIONING_ERROR_EXAMPLES.GRANT_K1_CHECKLIST_NOT_ALLOWED,
      ],
    },
  )
  async complete(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: CompleteBodyDto,
  ) {
    try {
      return { task: toWire(await this.provisioning.complete(actor, params.id, body)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/report-failure')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskReportFailure', summary: 'Record that a task could not be done' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.FAILED',
    description:
      'The task fails with the reason and is not completed; the seat stays taken. What happens next is decided by the failure handling.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: 'PROVISIONING_TASK.NOT_MANUAL, NOT_IN_PROGRESS, or EMPLOYEE.NOT_STARTED.',
      examples: [
        PROVISIONING_ERROR_EXAMPLES.NOT_MANUAL,
        PROVISIONING_ERROR_EXAMPLES.NOT_IN_PROGRESS,
        PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR) or has no reason (PROVISIONING_TASK.REASON_REQUIRED): the task is unchanged.',
      examples: [VALIDATION_EXAMPLE, PROVISIONING_ERROR_EXAMPLES.REASON_REQUIRED],
    },
  )
  async reportFailure(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: FailureBodyDto,
  ) {
    try {
      return { task: toWire(await this.provisioning.reportFailure(actor, params.id, body)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/retry')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskRetry', summary: 'Try a failed task again on its channel' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.RETRY_REQUESTED',
    description:
      'The failed task is queued again on the same channel with its failure cleared and its tries counted from zero; the seat stays taken. The choice is recorded.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: 'The task is not failed (PROVISIONING_TASK.NOT_FAILED), or EMPLOYEE.NOT_STARTED.',
      examples: [
        PROVISIONING_ERROR_EXAMPLES.NOT_FAILED,
        PROVISIONING_ERROR_EXAMPLES.WITHDRAWAL_PENDING,
        PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The id is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async retry(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: TaskIdParamDto) {
    try {
      return { task: toWire(await this.decisions.retry(actor, params.id)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/hand-off')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskHandOff', summary: 'Hand a failed connector task to a person' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.HANDED_OFF',
    description:
      'The failed connector task is queued again as a task by hand, with who handed it over and when; the body is empty ({}) and the last error, the failure kind and reason and the tries made stay on the task until a person takes it. No evidence is given here: it is asked when the work by hand is completed. Nothing hands a task over by itself.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The task is not failed (NOT_FAILED), is by hand already (PROVISIONING_TASK.ALREADY_MANUAL), or EMPLOYEE.NOT_STARTED.',
      examples: [
        PROVISIONING_ERROR_EXAMPLES.NOT_FAILED,
        PROVISIONING_ERROR_EXAMPLES.ALREADY_MANUAL,
        PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR): the body is not an empty object, or the id is not a UUID.',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async handOff(
    // Validated only: the body is a strict empty object, so a client that still sends `evidence` is refused.
    @Body() _body: HandOffBodyDto,
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
  ) {
    try {
      return { task: toWire(await this.decisions.handOff(actor, params.id)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/close-failed')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskCloseFailed', summary: 'Close a failed task as failed, with a reason' })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.CLOSED_FAILED',
    description:
      'The only end of a failed task. A grant leaves a failed assignment and the seat is free again; a revocation leaves its assignment as it was. The request, its commitment and the notice to the requester belong to other modules, which read the audit event.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The task is not failed (PROVISIONING_TASK.NOT_FAILED), its assignment is no longer open, or EMPLOYEE.NOT_STARTED.',
      examples: [
        PROVISIONING_ERROR_EXAMPLES.NOT_FAILED,
        PROVISIONING_ERROR_EXAMPLES.WITHDRAWAL_PENDING,
        PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR) or has no reason (PROVISIONING_TASK.REASON_REQUIRED): nothing changes.',
      examples: [VALIDATION_EXAMPLE, PROVISIONING_ERROR_EXAMPLES.REASON_REQUIRED],
    },
  )
  async closeFailed(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: CloseFailedBodyDto,
  ) {
    try {
      return { task: toWire(await this.decisions.closeFailed(actor, params.id, body)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/cancel')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'provisioningTaskCancel',
    summary: 'Cancel the failed task of a withdrawn request, or a revocation',
  })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.CANCELLED',
    description:
      'The only decision left on the failed task of a request its requester withdrew: the task ends as cancelled and never as failed, its assignment becomes a cancelled one so the seat is free again, the request ends as withdrawn and what was held for it goes back to the budget. A revocation that is in progress or failed and that no reason asks for any more (the source took its reason back) ends as cancelled (NO_LONGER_APPLIES) and its seat stays as it was.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    TASK_WORKER_FORBIDDEN,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The task is not failed (PROVISIONING_TASK.NOT_FAILED; a revocation: not in progress or failed), nothing was withdrawn (PROVISIONING_TASK.NO_WITHDRAWAL: its request was not withdrawn, or a reason still asks for the revocation), or EMPLOYEE.NOT_STARTED: nothing changes.',
      examples: [
        PROVISIONING_ERROR_EXAMPLES.NOT_FAILED,
        PROVISIONING_ERROR_EXAMPLES.NO_WITHDRAWAL,
        PROVISIONING_ERROR_EXAMPLES.EMPLOYEE_NOT_STARTED,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The id is invalid (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async cancel(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: TaskIdParamDto) {
    try {
      return { task: toWire(await this.decisions.cancel(actor, params.id)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }
}
