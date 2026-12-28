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
import { TaskIdParamDto, TaskResponseDto } from '../provisioning.dto';
import { PROVISIONING_ERROR_EXAMPLES as EXAMPLES, toProvisioningApiException } from '../provisioning.http-errors';
import { toWire } from '../provisioning-task.mapper';
import { ProvisioningService } from '../tasks/provisioning-tasks.service';
import {
  ExtensionCompletionBodyDto,
  InternalGrantCompletionBodyDto,
  KeyGrantCompletionBodyDto,
  PersonalGrantCompletionBodyDto,
  SeatGrantCompletionBodyDto,
} from './grant-completion.dto';

const completionResponse = {
  message: 'PROVISIONING_TASK.COMPLETED',
  description: 'The task is completed by the acting IT Admin with 1 to 3 attached PROVISIONING_EVIDENCE files.',
};

function grantErrors(extra: { missing?: ErrorExample[]; conflict?: ErrorExample[]; invalid?: ErrorExample[] } = {}) {
  return ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    { status: HttpStatus.FORBIDDEN, examples: [FORBIDDEN_EXAMPLE, EXAMPLES.NOT_IN_CHARGE] },
    { status: HttpStatus.NOT_FOUND, examples: [EXAMPLES.TASK_NOT_FOUND, ...(extra.missing ?? [])] },
    {
      status: HttpStatus.CONFLICT,
      examples: [
        EXAMPLES.NOT_MANUAL,
        EXAMPLES.NOT_IN_PROGRESS,
        EXAMPLES.IS_REVOCATION,
        EXAMPLES.EMPLOYEE_NOT_STARTED,
        ...(extra.conflict ?? []),
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.COMPLETION_FILES_REQUIRED,
        EXAMPLES.EVIDENCE_FILE_INVALID,
        EXAMPLES.COMPLETION_ROUTE_MISMATCH,
        ...(extra.invalid ?? []),
      ],
    },
  );
}

@ApiTags('provisioning-tasks')
@Controller({ path: 'provisioning-tasks', version: '1' })
@RequireRoles('IT_ADMIN')
export class GrantCompletionTasksController {
  constructor(private readonly provisioning: ProvisioningService) {}

  @Post(':id/personal-completion')
  @ApiOperation({ operationId: 'provisioningTaskCompletePersonal', summary: 'Complete a personal account grant' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @grantErrors({
    invalid: [
      EXAMPLES.GRANT_K1_CHECKLIST_INCOMPLETE,
      EXAMPLES.GRANT_K1_CHECKLIST_OUT_OF_ORDER,
      EXAMPLES.GRANT_K1_CHECKLIST_NOT_ALLOWED,
    ],
  })
  personal(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: PersonalGrantCompletionBodyDto,
  ) {
    return this.complete(actor, params.id, { ...body, expected: 'personal-completion' });
  }

  @Post(':id/seat-completion')
  @ApiOperation({
    operationId: 'provisioningTaskCompleteSeat',
    summary: 'Complete a workspace seat grant or plan switch',
  })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @grantErrors({ conflict: [EXAMPLES.SWITCH_SOURCE_BUSY, EXAMPLES.SWITCH_SOURCE_CHANGED] })
  seat(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: SeatGrantCompletionBodyDto,
  ) {
    return this.complete(actor, params.id, { ...body, expected: 'seat-completion' });
  }

  @Post(':id/key-completion')
  @ApiOperation({ operationId: 'provisioningTaskCompleteKey', summary: 'Complete a license key grant' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @grantErrors({
    missing: [EXAMPLES.KEY_NOT_FOUND],
    conflict: [
      EXAMPLES.KEY_NOT_IN_STORE,
      EXAMPLES.KEY_WITHDRAWN,
      EXAMPLES.KEY_SUBSCRIPTION_MISMATCH,
      EXAMPLES.PLAN_BOUND_TO_DEVICE,
      EXAMPLES.LOT_RESERVED_FOR_REQUEST,
    ],
  })
  key(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: KeyGrantCompletionBodyDto,
  ) {
    return this.complete(actor, params.id, { ...body, expected: 'key-completion' });
  }

  @Post(':id/internal-completion')
  @ApiOperation({ operationId: 'provisioningTaskCompleteInternal', summary: 'Complete an internal software grant' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @grantErrors()
  internal(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: InternalGrantCompletionBodyDto,
  ) {
    return this.complete(actor, params.id, { ...body, expected: 'internal-completion' });
  }

  @Post(':id/extension-completion')
  @ApiOperation({ operationId: 'provisioningTaskCompleteExtension', summary: 'Complete a right extension' })
  @ApiSuccessResponse(TaskResponseDto, completionResponse)
  @grantErrors()
  extension(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: TaskIdParamDto,
    @Body() body: ExtensionCompletionBodyDto,
  ) {
    return this.complete(actor, params.id, { ...body, expected: 'extension-completion' });
  }

  private async complete(
    actor: AuthenticatedPrincipal,
    id: string,
    input: Parameters<ProvisioningService['complete']>[2],
  ) {
    try {
      return { task: toWire(await this.provisioning.complete(actor, id, input)) };
    } catch (error) {
      throw toProvisioningApiException(error);
    }
  }
}
