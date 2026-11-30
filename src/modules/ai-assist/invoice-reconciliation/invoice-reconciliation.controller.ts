import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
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
import { InvoiceReconciliationParamDto, InvoiceReconciliationResponseDto } from './invoice-reconciliation.dto';
import { InvoiceReconciliationNotFoundError } from './invoice-reconciliation.errors';
import { toInvoiceReconciliationApiException } from './invoice-reconciliation.http-errors';
import { InvoiceReconciliationService } from './invoice-reconciliation.service';

@ApiTags('purchase-invoices')
@Controller({ path: 'purchase-invoices', version: '1' })
export class InvoiceReconciliationController {
  constructor(private readonly reconciliation: InvoiceReconciliationService) {}

  @Get(':id/reconciliation')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'purchaseInvoiceReconciliationGet',
    summary: 'Read the reconciliation of a purchase invoice',
  })
  @ApiSuccessResponse(InvoiceReconciliationResponseDto, {
    message: 'PURCHASE_INVOICE.RECONCILIATION_FOUND',
    description: 'A comparison of the figures entered by IT with approved quantities, prices and commitments.',
  })
  @ApiErrorResponses(
    UNAUTHENTICATED_RESPONSE,
    {
      status: HttpStatus.FORBIDDEN,
      description: 'Only Finance can read the reconciliation.',
      examples: [FORBIDDEN_EXAMPLE],
    },
    GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The invoice id must be a UUID.',
      examples: [VALIDATION_EXAMPLE],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'The invoice does not exist.',
      examples: [errorExampleOf(toInvoiceReconciliationApiException(new InvoiceReconciliationNotFoundError()))],
    },
  )
  async get(@Param() params: InvoiceReconciliationParamDto) {
    try {
      return await this.reconciliation.get(params.id);
    } catch (error) {
      throw toInvoiceReconciliationApiException(error);
    }
  }
}
