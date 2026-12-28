import { Controller, Get, HttpStatus, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { RawResponse } from '../../../infrastructure/http/decorators/raw-response.decorator';
import { attachmentDisposition } from '../../../infrastructure/object-storage/content-disposition';
import { AuthenticatedOnly } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PERSONAL_DATA_RATE_LIMIT_EXAMPLE, toPersonalDataApiException } from './personal-data.http-errors';
import { PersonalDataService } from './personal-data.service';

@ApiTags('me')
@Controller({ path: 'me/personal-data', version: '1' })
export class PersonalDataController {
  constructor(private readonly personalData: PersonalDataService) {}

  @Get()
  @AuthenticatedOnly()
  @RawResponse()
  @ApiOperation({
    operationId: 'personalDataExport',
    summary: 'Download my personal data as a JSON file',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The caller personal data exported as a downloadable JSON file.',
    content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiErrorResponses(UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE, {
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'The account daily export limit (5 per 24 hours) or HTTP_TOO_MANY_REQUESTS.',
    examples: [PERSONAL_DATA_RATE_LIMIT_EXAMPLE],
  })
  async export(@CurrentPrincipal() actor: AuthenticatedPrincipal): Promise<StreamableFile> {
    try {
      const file = await this.personalData.export(actor);
      return new StreamableFile(Buffer.from(JSON.stringify(file.data, null, 2), 'utf8'), {
        type: 'application/json; charset=utf-8',
        disposition: attachmentDisposition(file.fileName),
      });
    } catch (error) {
      throw toPersonalDataApiException(error);
    }
  }
}
