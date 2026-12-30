import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrorResponses } from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { InvoiceSellerNameHook } from '../../public/requests.extension-points';
import {
  PurchaseInvoicePreviewResponseDto,
  PurchaseInvoiceResponseDto,
  type PurchaseInvoiceFormInput,
  type PurchaseInvoiceLinkInput,
} from '../purchase-invoice.dto';
import { toPurchaseInvoiceApiException } from '../purchase-invoice.http-errors';
import { toPreview } from '../purchase-invoice.mapper';
import { PurchaseInvoiceQueryService } from '../purchase-invoice-query.service';
import { PurchaseInvoiceSubmissionService } from '../purchase-invoice-submission.service';
import {
  PurchaseInvoiceForLicenseLotPreviewBodyDto,
  PurchaseInvoiceForLicenseLotSubmitBodyDto,
  PurchaseInvoiceForRequestPreviewBodyDto,
  PurchaseInvoiceForRequestSubmitBodyDto,
  PurchaseInvoiceForSeatPurchasePreviewBodyDto,
  PurchaseInvoiceForSeatPurchaseSubmitBodyDto,
  PurchaseInvoiceForSubscriptionPreviewBodyDto,
  PurchaseInvoiceForSubscriptionSubmitBodyDto,
} from './purchase-invoice-submission.dto';
import {
  LICENSE_LOT_PREVIEW_ERRORS,
  LICENSE_LOT_SUBMIT_ERRORS,
  REQUEST_PREVIEW_ERRORS,
  REQUEST_SUBMIT_ERRORS,
  SEAT_PURCHASE_PREVIEW_ERRORS,
  SEAT_PURCHASE_SUBMIT_ERRORS,
  SUBSCRIPTION_PREVIEW_ERRORS,
  SUBSCRIPTION_SUBMIT_ERRORS,
} from './purchase-invoice-submission.http-errors';

@ApiTags('purchase-invoices')
@Controller({ path: 'purchase-invoices', version: '1' })
export class PurchaseInvoiceSubmissionsController {
  constructor(
    private readonly submissions: PurchaseInvoiceSubmissionService,
    private readonly queries: PurchaseInvoiceQueryService,
    private readonly sellerNames: InvoiceSellerNameHook,
  ) {}

  private async runPreview(
    actor: AuthenticatedPrincipal,
    fields: Omit<PurchaseInvoiceFormInput, 'link'>,
    link: PurchaseInvoiceLinkInput,
  ) {
    try {
      return toPreview(await this.submissions.preview(actor, { ...fields, link }, this.sellerNames));
    } catch (error) {
      throw toPurchaseInvoiceApiException(error);
    }
  }

  private async runSubmit(
    actor: AuthenticatedPrincipal,
    fields: Omit<PurchaseInvoiceFormInput, 'link'> & { documentIds: string[] },
    link: PurchaseInvoiceLinkInput,
  ) {
    try {
      return await this.queries.detailOf(await this.submissions.submit(actor, { ...fields, link }, this.sellerNames));
    } catch (error) {
      throw toPurchaseInvoiceApiException(error);
    }
  }

  @Post('request/preview')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoicePreviewForRequest',
    summary: 'Preview a purchase invoice linked to a request',
  })
  @ApiSuccessResponse(PurchaseInvoicePreviewResponseDto, {
    message: 'PURCHASE_INVOICE.PREVIEWED',
    description: 'Preview a request-linked invoice without saving.',
  })
  @ApiErrorResponses(...REQUEST_PREVIEW_ERRORS)
  async previewForRequest(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForRequestPreviewBodyDto,
  ) {
    const { requestId, provisioningTaskId, ...fields } = body;
    return this.runPreview(actor, fields, {
      requestId,
      ...(provisioningTaskId !== undefined ? { provisioningTaskId } : {}),
    });
  }

  @Post('request')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoiceSubmitForRequest',
    summary: 'Submit a purchase invoice linked to a request',
  })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.SUBMITTED',
    description: 'Submit a request-linked invoice; K2 requests must use POST /purchase-invoices/seat-purchase instead.',
  })
  @ApiErrorResponses(...REQUEST_SUBMIT_ERRORS)
  async submitForRequest(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForRequestSubmitBodyDto,
  ) {
    const { requestId, provisioningTaskId, ...fields } = body;
    return this.runSubmit(actor, fields, {
      requestId,
      ...(provisioningTaskId !== undefined ? { provisioningTaskId } : {}),
    });
  }

  @Post('subscription/preview')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoicePreviewForSubscription',
    summary: 'Preview a purchase invoice linked to a subscription',
  })
  @ApiSuccessResponse(PurchaseInvoicePreviewResponseDto, {
    message: 'PURCHASE_INVOICE.PREVIEWED',
    description: 'Preview a subscription-linked period/renewal invoice without saving.',
  })
  @ApiErrorResponses(...SUBSCRIPTION_PREVIEW_ERRORS)
  async previewForSubscription(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForSubscriptionPreviewBodyDto,
  ) {
    const { subscriptionId, subscriptionLineIds, ...fields } = body;
    return this.runPreview(actor, fields, {
      subscriptionId,
      ...(subscriptionLineIds !== undefined ? { subscriptionLineIds } : {}),
    });
  }

  @Post('subscription')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoiceSubmitForSubscription',
    summary: 'Submit a purchase invoice linked to a subscription',
  })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.SUBMITTED',
    description: 'Submit a subscription-linked period/renewal invoice, optionally selecting subscriptionLineIds.',
  })
  @ApiErrorResponses(...SUBSCRIPTION_SUBMIT_ERRORS)
  async submitForSubscription(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForSubscriptionSubmitBodyDto,
  ) {
    const { subscriptionId, subscriptionLineIds, ...fields } = body;
    return this.runSubmit(actor, fields, {
      subscriptionId,
      ...(subscriptionLineIds !== undefined ? { subscriptionLineIds } : {}),
    });
  }

  @Post('seat-purchase/preview')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoicePreviewForSeatPurchase',
    summary: 'Preview a purchase invoice linked to a seat purchase',
  })
  @ApiSuccessResponse(PurchaseInvoicePreviewResponseDto, {
    message: 'PURCHASE_INVOICE.PREVIEWED',
    description: 'Preview a seat-purchase invoice without saving.',
  })
  @ApiErrorResponses(...SEAT_PURCHASE_PREVIEW_ERRORS)
  async previewForSeatPurchase(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForSeatPurchasePreviewBodyDto,
  ) {
    const { subscriptionId, seatPurchaseId, ...fields } = body;
    return this.runPreview(actor, fields, { subscriptionId, seatPurchaseId });
  }

  @Post('seat-purchase')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoiceSubmitForSeatPurchase',
    summary: 'Submit a purchase invoice linked to a seat purchase',
  })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.SUBMITTED',
    description: 'Submit a seat-purchase invoice; responsible IT Admin or seat-purchase recorder may submit.',
  })
  @ApiErrorResponses(...SEAT_PURCHASE_SUBMIT_ERRORS)
  async submitForSeatPurchase(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForSeatPurchaseSubmitBodyDto,
  ) {
    const { subscriptionId, seatPurchaseId, ...fields } = body;
    return this.runSubmit(actor, fields, { subscriptionId, seatPurchaseId });
  }

  @Post('license-lot/preview')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoicePreviewForLicenseLot',
    summary: 'Preview a purchase invoice linked to a license lot',
  })
  @ApiSuccessResponse(PurchaseInvoicePreviewResponseDto, {
    message: 'PURCHASE_INVOICE.PREVIEWED',
    description: 'Preview a license-lot invoice without saving.',
  })
  @ApiErrorResponses(...LICENSE_LOT_PREVIEW_ERRORS)
  async previewForLicenseLot(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForLicenseLotPreviewBodyDto,
  ) {
    const { licenseLotId, ...fields } = body;
    return this.runPreview(actor, fields, { licenseLotId });
  }

  @Post('license-lot')
  @RequireRoles('IT_ADMIN')
  @ApiOperation({
    operationId: 'purchaseInvoiceSubmitForLicenseLot',
    summary: 'Submit a purchase invoice linked to a license lot',
  })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.SUBMITTED',
    description: 'Submit a license-lot invoice.',
  })
  @ApiErrorResponses(...LICENSE_LOT_SUBMIT_ERRORS)
  async submitForLicenseLot(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Body() body: PurchaseInvoiceForLicenseLotSubmitBodyDto,
  ) {
    const { licenseLotId, ...fields } = body;
    return this.runSubmit(actor, fields, { licenseLotId });
  }
}
