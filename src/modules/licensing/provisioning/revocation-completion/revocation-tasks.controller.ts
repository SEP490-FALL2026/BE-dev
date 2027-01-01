import { Body, Controller, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../../infrastructure/http/decorators/api-success-response.decorator';
import type { ErrorExample } from '../../../../infrastructure/http/openapi-error-examples';
import { RequireRoles } from '../../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AccessCutBodyDto, TaskIdParamDto, TaskResponseDto } from '../provisioning.dto';
import { PROVISIONING_ERROR_EXAMPLES as EXAMPLES, toProvisioningApiException } from '../provisioning.http-errors';
import { toWire } from '../provisioning-task.mapper';
import { RevocationCompletionService } from './revocation-completion.service';
import {
  InternalRevocationBodyDto,
  KeyRevocationBodyDto,
  PersonalRevocationBodyDto,
  SeatRevocationBodyDto,
} from './revocation-completion.dto';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The task does not exist (PROVISIONING_TASK.NOT_FOUND).',
  examples: [EXAMPLES.TASK_NOT_FOUND],
} as const;
/** The role guard, and callers not acting in charge of the task department. */
const WORKER_EXAMPLES = [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_IN_CHARGE] as const;

const completionResponse = {
  message: 'PROVISIONING_TASK.REVOCATION_COMPLETED',
  description: 'Record the end of the right with 1 to 3 attached PROVISIONING_EVIDENCE files.',
};

function revocationErrors(...invalid: ErrorExample[]) {
  return ApiErrorResponses(
    ...AUTH_ERRORS,
    { status: HttpStatus.FORBIDDEN, examples: WORKER_EXAMPLES },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      examples: [
        EXAMPLES.NOT_REVOCATION,
        EXAMPLES.NOT_MANUAL,
        EXAMPLES.NOT_IN_PROGRESS,
        EXAMPLES.NOT_BEFORE,
        EXAMPLES.EMPLOYEE_NOT_STARTED,
        EXAMPLES.ASSIGNMENT_NOT_OPEN,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.EVIDENCE_FILE_INVALID,
        EXAMPLES.COMPLETION_FILES_REQUIRED,
        EXAMPLES.COMPLETION_ROUTE_MISMATCH,
        ...invalid,
      ],
    },
  );
}

/**
 * The work an IT Admin does on a revocation: completing it, which is what gives the seat back, and cutting the access of a K1
 * seat before the end of its paid period. There is no route that makes a revocation: each source that decides one (a return, a
 * departure, a transfer review, an expiry...) opens it through the licensing facade, in its own transaction.
 */
@ApiTags('provisioning-tasks')
@Controller({ path: 'provisioning-tasks', version: '1' })
export class RevocationTasksController {
  constructor(private readonly revocations: RevocationCompletionService) {}

  @Post(':id/personal-revocation')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskRevokePersonal', summary: 'Complete a personal account revocation' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @revocationErrors(
    EXAMPLES.ACCESS_STATE_REQUIRED,
    EXAMPLES.ACCESS_STATE_INVALID,
    EXAMPLES.K1_CHECKLIST_INCOMPLETE,
    EXAMPLES.K1_CHECKLIST_OUT_OF_ORDER,
    EXAMPLES.COMPLETION_NOT_ALLOWED,
  )
  personal(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: PersonalRevocationBodyDto,
  ) {
    return this.complete(actor, params.id, {
      ...body,
      expected: 'personal-revocation',
      completion: 'RENEWAL_CANCELLED',
    });
  }

  @Post(':id/seat-revocation')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskRevokeSeat', summary: 'Complete a workspace seat revocation' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @revocationErrors()
  seat(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: SeatRevocationBodyDto,
  ) {
    const { outcome, ...fields } = body;
    return this.complete(actor, params.id, { ...fields, expected: 'seat-revocation', completion: outcome });
  }

  @Post(':id/key-revocation')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskRevokeKey', summary: 'Complete a license key revocation' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @revocationErrors(
    EXAMPLES.KEY_DISPOSITION_REQUIRED,
    EXAMPLES.WITHDRAWAL_REASON_REQUIRED,
    EXAMPLES.COMPLETION_NOT_ALLOWED,
  )
  key(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: KeyRevocationBodyDto,
  ) {
    return this.complete(actor, params.id, { ...body, expected: 'key-revocation', completion: 'KEY_DEACTIVATED' });
  }

  @Post(':id/internal-revocation')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'provisioningTaskRevokeInternal', summary: 'Complete an internal software revocation' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @revocationErrors()
  internal(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: InternalRevocationBodyDto,
  ) {
    return this.complete(actor, params.id, {
      ...body,
      expected: 'internal-revocation',
      completion: 'OFF_SYSTEM_REVOKED',
    });
  }

  private async complete(
    actor: AuthenticatedPrincipal,
    id: string,
    input: Parameters<RevocationCompletionService['complete']>[2],
  ) {
    try {
      return { task: toWire(await this.revocations.complete(actor, id, input)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }

  @Post(':id/access-cut')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'provisioningTaskRecordAccessCut',
    summary: 'Cut the access of a terminating K1 seat before the paid period ends',
  })
  @ApiSuccessResponse(TaskResponseDto, {
    message: 'PROVISIONING_TASK.ACCESS_CUT',
    description:
      'For a K1 seat whose renewal is cancelled and whose access was left to run to the end of the paid period: records, once, the day the access was cut and its evidence. The seat then ends that day when that is sooner than the end it has; a cut on or after that end only records the fact. A later invoice of a new period is a mismatch for the cost reconciliation, not a reason to bring the seat back.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Not an IT Admin, or PROVISIONING.NOT_IN_CHARGE.',
      examples: WORKER_EXAMPLES,
    },
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The task is not a revocation (PROVISIONING_TASK.NOT_REVOCATION), its access is not running on to the end of the paid period, or was cut already (NOT_TERMINATING), or the beneficiary has not started working in a department yet (EMPLOYEE.NOT_STARTED): nothing changes.',
      examples: [EXAMPLES.NOT_REVOCATION, EXAMPLES.NOT_TERMINATING, EXAMPLES.EMPLOYEE_NOT_STARTED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The request is invalid (VALIDATION_ERROR), evidence files are invalid (PROVISIONING_TASK.EVIDENCE_FILE_INVALID, details.problem), the day is ahead (REVOCATION.ACCESS_STATE_INVALID) or there is missing evidence files (EVIDENCE_FILE_REQUIRED): nothing changes.',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.ACCESS_STATE_INVALID,
        EXAMPLES.ACCESS_CUT_FILES_REQUIRED,
        EXAMPLES.EVIDENCE_FILE_INVALID,
      ],
    },
  )
  async recordAccessCut(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: AccessCutBodyDto,
  ) {
    try {
      return { task: toWire(await this.revocations.recordAccessCut(actor, params.id, body)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }
}
