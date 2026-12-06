import { Body, Controller, Get, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AiDisabledError, AiProviderUnavailableError } from '../invocation/invocation.errors';
import {
  InvoiceReadingAcceptedDto,
  InvoiceReadingBodyDto,
  InvoiceReadingParamDto,
  InvoiceReadingResponseDto,
} from './invoice-reading.dto';
import { InvoiceReadingError } from './invoice-reading.errors';
import { toInvoiceReadingApiException } from './invoice-reading.http-errors';
import { InvoiceReadingService } from './invoice-reading.service';

const example = (error: Error) => errorExampleOf(toInvoiceReadingApiException(error));
const itOnly = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only IT administrators can read invoice files.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;
const validation = {
  status: HttpStatus.UNPROCESSABLE_ENTITY,
  description: 'The input must match the documented fields.',
  examples: [VALIDATION_EXAMPLE],
} as const;

@ApiTags('purchase-invoice-readings')
@Controller({ path: 'purchase-invoice-readings', version: '1' })
export class InvoiceReadingController {
  constructor(private readonly readings: InvoiceReadingService) {}

  @Post()
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoiceReadingCreate',
    summary: 'Read a purchase invoice PDF or PNG/JPEG image',
  })
  @ApiSuccessResponse(InvoiceReadingAcceptedDto, {
    status: HttpStatus.ACCEPTED,
    message: 'INVOICE_READING.STARTED',
    description:
      'Queues the uploaded PDF or PNG/JPEG image for reading. An existing reading of the same file in the selected mode is returned.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    {
      ...itOnly,
      description: 'Only IT administrators may ask for reading and invoice reading must be enabled.',
      examples: [...itOnly.examples, example(new AiDisabledError())],
    },
    {
      ...GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
      examples: [...GUARDED_SERVICE_UNAVAILABLE_RESPONSE.examples, example(new AiProviderUnavailableError())],
    },
    { ...validation, examples: [...validation.examples, example(new InvoiceReadingError('FILE_TOO_LARGE'))] },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The uploaded invoice file is unavailable to the caller.',
      examples: [example(new InvoiceReadingError('DOCUMENT_NOT_FOUND'))],
    },
    {
      status: HttpStatus.TOO_MANY_REQUESTS,
      description: 'The account hourly reading limit or HTTP_TOO_MANY_REQUESTS.',
      examples: [example(new InvoiceReadingError('RATE_LIMITED'))],
    },
  )
  async create(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Body() body: InvoiceReadingBodyDto) {
    try {
      return await this.readings.create(actor, body);
    } catch (error) {
      throw toInvoiceReadingApiException(error);
    }
  }

  @Get(':id')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({ operationId: 'purchaseInvoiceReadingGet', summary: 'Read the extracted invoice fields' })
  @ApiSuccessResponse(InvoiceReadingResponseDto, {
    message: 'INVOICE_READING.FOUND',
    description: 'Returns the status and checked fields of a reading started by the caller.',
  })
  @ApiErrorResponses(UNAUTHENTICATED_RESPONSE, itOnly, GUARDED_SERVICE_UNAVAILABLE_RESPONSE, validation, {
    status: HttpStatus.NOT_FOUND,
    description: 'There is no reading accessible to the caller.',
    examples: [example(new InvoiceReadingError('NOT_FOUND'))],
  })
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Param() params: InvoiceReadingParamDto) {
    try {
      return await this.readings.get(actor, params.id);
    } catch (error) {
      throw toInvoiceReadingApiException(error);
    }
  }
}
