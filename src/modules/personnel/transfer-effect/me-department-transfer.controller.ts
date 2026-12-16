import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { toUnavailableApiException } from '../../../infrastructure/http/errors/service-unavailable';
import { AuthenticatedOnly } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { MyTransferService } from './my-transfer.service';
import { MyTransferResponseDto, type MyTransferWire } from './transfer-effect.dto';

/**
 * The active (`REVOKING`) department transfer of the signed-in person: departments, effective date, and old-department rights.
 * Open to every signed-in account and only ever about the caller.
 */
@ApiTags('me')
@Controller({ path: 'me/department-transfer', version: '1' })
export class MeDepartmentTransferController {
  constructor(private readonly mine: MyTransferService) {}

  @Get()
  @AuthenticatedOnly()
  @ApiOperation({ operationId: 'meDepartmentTransferGet', summary: 'Read my own active department transfer' })
  @ApiSuccessResponse(MyTransferResponseDto, {
    message: 'ME.DEPARTMENT_TRANSFER_RETRIEVED',
    description:
      'The effective, unclosed (REVOKING) transfer of the signed-in person, or null when there is none: the old and new departments, the effective date, and the old-department rights not yet ended. Never returns another employee.',
  })
  @ApiErrorResponses(UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE)
  async get(@CurrentPrincipal() principal: AuthenticatedPrincipal): Promise<MyTransferWire> {
    try {
      return await this.mine.of(principal);
    } catch (error) {
      throw toUnavailableApiException(error) ?? error;
    }
  }
}
