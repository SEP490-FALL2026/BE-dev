import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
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
import { DeviceIdParamDto } from '../ai-usage.dto';
import { UsageCorrectionBodyDto, UsageCorrectionResponseDto } from './usage-correction.dto';
import {
  USAGE_CORRECTION_ERROR_EXAMPLES as EXAMPLES,
  toUsageCorrectionApiException,
} from './usage-correction.http-errors';
import { UsageCorrectionService } from './usage-correction.service';

/** IT Admin deletion of erroneous collector AI usage days on a company device (`SPEC-D6-I` I4). */
@ApiTags('ai-usage')
@Controller({ path: 'devices', version: '1' })
@RequireRoles('IT_ADMIN')
export class UsageCorrectionController {
  constructor(private readonly corrections: UsageCorrectionService) {}

  @Post(':id/usage-corrections')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'deviceUsageCorrectionCreate',
    summary: 'Delete erroneous collector AI usage days for a device',
  })
  @ApiSuccessResponse(UsageCorrectionResponseDto, {
    message: 'USAGE_CORRECTION.APPLIED',
    description:
      'Deletes the device collector usage days (and cascaded per-account rows) for the given tool in [from, to] (maximum 366 days inclusive, from <= to) within acting IT Admin authority. Deleted days usually remain empty; they may reappear only if the collector resends them under SPEC-5A §3.4 / SPEC-DOT-5 §6.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description:
        'Caller lacks acting IT Admin scope for any holder of this device (AUTHORIZATION.FORBIDDEN), or the selected range covers a holding of the caller with usage rows for that tool (USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN).',
      examples: [FORBIDDEN_EXAMPLE, EXAMPLES.SELF_CHANGE_FORBIDDEN],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The device is not in the register (DEVICE.NOT_FOUND).',
      examples: [EXAMPLES.DEVICE_NOT_FOUND],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'The device id or correction request body is invalid, including from > to or a range exceeding 366 days inclusive (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async apply(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: DeviceIdParamDto,
    @Body() body: UsageCorrectionBodyDto,
  ) {
    try {
      return await this.corrections.apply(actor, params.id, body);
    } catch (error) {
      throw toUsageCorrectionApiException(error);
    }
  }
}
