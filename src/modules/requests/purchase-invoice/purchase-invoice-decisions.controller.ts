import { Body, Controller, HttpStatus, Param, Patch, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
  fallbackExample,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PurchaseInvoiceReconciliationSnapshotHook } from '../public/requests.extension-points';
import { PurchaseInvoiceConfirmationService } from './confirmation/purchase-invoice-confirmation.service';
import {
  PurchaseInvoiceConfirmBodyDto,
  PurchaseInvoiceReturnBodyDto,
  PurchaseInvoiceSigningChallengeResponseDto,
  PurchaseInvoiceTaxSplitBodyDto,
} from './purchase-invoice-decision.dto';
import { PurchaseInvoiceIdParamDto, PurchaseInvoiceResponseDto } from './purchase-invoice.dto';
import { PurchaseInvoiceRefusedError } from './purchase-invoice.errors';
import {
  PURCHASE_INVOICE_ERROR_EXAMPLES as EXAMPLES,
  toPurchaseInvoiceApiException,
} from './purchase-invoice.http-errors';
import { PurchaseInvoiceQueryService } from './purchase-invoice-query.service';
import { PurchaseInvoiceSigningService } from './signing/purchase-invoice-signing.service';
import { PurchaseInvoiceTaxSplitService } from './tax-split/purchase-invoice-tax-split.service';

const AUTH_ERRORS = [UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE] as const;
const FINANCE_ONLY = {
  status: HttpStatus.FORBIDDEN,
  description: 'Only Finance signs or returns a purchase invoice.',
  examples: [FORBIDDEN_EXAMPLE],
} as const;
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  description: 'The invoice does not exist (PURCHASE_INVOICE.NOT_FOUND).',
  examples: [EXAMPLES.NOT_FOUND],
} as const;

/**
 * Finance signs the money out for a purchase invoice, or returns it with a reason (`PI-1.6`, `QĐ-111u`). Each is decided once; there is no step
 * where the IT Admin confirms that the money arrived (`QĐ-111v`).
 */
@ApiTags('purchase-invoices')
@Controller({ path: 'purchase-invoices', version: '1' })
export class PurchaseInvoiceDecisionsController {
  constructor(
    private readonly decisions: PurchaseInvoiceConfirmationService,
    private readonly signing: PurchaseInvoiceSigningService,
    private readonly taxSplit: PurchaseInvoiceTaxSplitService,
    private readonly queries: PurchaseInvoiceQueryService,
    private readonly reconciliation: PurchaseInvoiceReconciliationSnapshotHook,
  ) {}

  @Post(':id/confirmation-challenges')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'purchaseInvoiceConfirmationChallengeCreate',
    summary: 'Send a 6-digit email verification code to sign a purchase invoice',
  })
  @ApiSuccessResponse(PurchaseInvoiceSigningChallengeResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.SIGNING_CODE_SENT',
    description:
      'Issues a 6-digit OTP challenge bound to this invoice, Finance signer, login email and current statement version, enqueues the email in the same transaction, and supersedes any prior open challenge.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    FINANCE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The invoice was decided already (PURCHASE_INVOICE.NOT_SUBMITTED) or the caller submitted it (PURCHASE_INVOICE.SAME_PERSON).',
      examples: [EXAMPLES.NOT_SUBMITTED, EXAMPLES.SAME_PERSON],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The id is not an id (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
    {
      status: HttpStatus.TOO_MANY_REQUESTS,
      description:
        'Resend cooldown (60 s), per-invoice hourly limit (5), or per-account hourly limit (20) exceeded (PURCHASE_INVOICE.SIGNING_CODE_RATE_LIMITED). ' +
        'Too many requests to this route from this address also answer 429 (HTTP_TOO_MANY_REQUESTS).',
      examples: [EXAMPLES.SIGNING_CODE_RATE_LIMITED, fallbackExample(HttpStatus.TOO_MANY_REQUESTS)],
    },
  )
  async createConfirmationChallenge(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: PurchaseInvoiceIdParamDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return await this.signing.issueChallenge(actor, params.id);
    } catch (error) {
      if (
        error instanceof PurchaseInvoiceRefusedError &&
        error.reason === 'SIGNING_CODE_RATE_LIMITED' &&
        error.extra?.retryAfterSeconds !== undefined
      ) {
        res.setHeader('Retry-After', String(error.extra.retryAfterSeconds));
      }
      throw toPurchaseInvoiceApiException(error);
    }
  }

  @Post(':id/confirmation')
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'purchaseInvoiceConfirm', summary: 'Sign the money out for a purchase invoice' })
  @ApiBody({ type: PurchaseInvoiceConfirmBodyDto, required: false })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.CONFIRMED',
    description:
      'Finance signs: the signer and the time are kept and the one invoice of the purchase is written, booked to the month and the year of the period (into the commitment of the request when the department that bears it is its own, as an expense of that department otherwise, as a line of the subscription for a renewal). The IT Admin who submitted it is told. Never signed by the person who submitted it.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    FINANCE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The invoice was decided already (PURCHASE_INVOICE.NOT_SUBMITTED), the person signing is the one who submitted it (PURCHASE_INVOICE.SAME_PERSON), the vendor already has an invoice with this number, whatever the case and the white space of either number (PURCHASE_INVOICE.NUMBER_TAKEN), the license lot already has a confirmed invoice (PURCHASE_INVOICE.LOT_ALREADY_INVOICED), there is nowhere to book it (PURCHASE_INVOICE.NO_PLACE), or the signing code is already being processed (PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS).',
      examples: [
        EXAMPLES.NOT_SUBMITTED,
        EXAMPLES.SAME_PERSON,
        EXAMPLES.NUMBER_TAKEN,
        EXAMPLES.LOT_ALREADY_INVOICED,
        EXAMPLES.NO_PLACE,
        EXAMPLES.SIGNING_CODE_IN_PROGRESS,
      ],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'Validation failed or signing statement / OTP verification was refused (STATEMENT_NOT_ACCEPTED, STATEMENT_OUTDATED, SIGNING_CODE_REQUIRED, SIGNING_CODE_INVALID, SIGNING_CODE_EXPIRED, SIGNING_CODE_LOCKED).',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.STATEMENT_NOT_ACCEPTED,
        EXAMPLES.STATEMENT_OUTDATED,
        EXAMPLES.SIGNING_CODE_REQUIRED,
        EXAMPLES.SIGNING_CODE_INVALID,
        EXAMPLES.SIGNING_CODE_EXPIRED,
        EXAMPLES.SIGNING_CODE_LOCKED,
      ],
    },
  )
  async confirm(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: PurchaseInvoiceIdParamDto,
    @Body() body: PurchaseInvoiceConfirmBodyDto,
  ) {
    try {
      return await this.queries.detailOf(await this.decisions.confirm(actor, params.id, body, this.reconciliation));
    } catch (error) {
      throw toPurchaseInvoiceApiException(error);
    }
  }

  @Patch(':id/tax-split')
  @RequireRoles('FINANCE')
  @ApiOperation({
    operationId: 'purchaseInvoiceTaxReclassify',
    summary: 'Reclassify deductible and non-deductible tax on a submitted invoice',
  })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.OK,
    message: 'PURCHASE_INVOICE.TAX_RECLASSIFIED',
    description:
      'Finance reclassifies deductible and non-deductible tax in VND on a submitted invoice while keeping total tax unchanged. If both amounts match the stored split, returns 200 without writing an audit event.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    FINANCE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description:
        'The invoice was decided already (PURCHASE_INVOICE.NOT_SUBMITTED) or the caller submitted it (PURCHASE_INVOICE.SAME_PERSON).',
      examples: [EXAMPLES.NOT_SUBMITTED, EXAMPLES.SAME_PERSON],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description:
        'Validation failed, money is invalid or negative, or the sum of deductibleTax and nonDeductibleTax differs from the stored total tax (PURCHASE_INVOICE.TAX_TOTAL_CHANGED).',
      examples: [
        VALIDATION_EXAMPLE,
        EXAMPLES.TAX_TOTAL_CHANGED,
        EXAMPLES.MONEY_SCALE_EXCEEDED,
        EXAMPLES.MONEY_OUT_OF_RANGE,
      ],
    },
  )
  async reclassifyTax(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: PurchaseInvoiceIdParamDto,
    @Body() body: PurchaseInvoiceTaxSplitBodyDto,
  ) {
    try {
      return await this.queries.detailOf(await this.taxSplit.reclassify(actor, params.id, body));
    } catch (error) {
      throw toPurchaseInvoiceApiException(error);
    }
  }

  @Post(':id/return')
  @RequireRoles('FINANCE')
  @ApiOperation({ operationId: 'purchaseInvoiceReturn', summary: 'Return a purchase invoice with a reason' })
  @ApiSuccessResponse(PurchaseInvoiceResponseDto, {
    status: HttpStatus.CREATED,
    message: 'PURCHASE_INVOICE.RETURNED',
    description:
      'Finance returns the invoice with the reason, which the IT Admin who submitted it reads and is told of. Nothing is written to the budget. The IT Admin submits it again as a new invoice that points back at this one.',
  })
  @ApiErrorResponses(
    ...AUTH_ERRORS,
    FINANCE_ONLY,
    NOT_FOUND,
    {
      status: HttpStatus.CONFLICT,
      description: 'The invoice was decided already (PURCHASE_INVOICE.NOT_SUBMITTED).',
      examples: [EXAMPLES.NOT_SUBMITTED],
    },
    {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      description: 'The reason is missing or blank, or the id is not an id (VALIDATION_ERROR).',
      examples: [VALIDATION_EXAMPLE],
    },
  )
  async giveBack(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Param() params: PurchaseInvoiceIdParamDto,
    @Body() body: PurchaseInvoiceReturnBodyDto,
  ) {
    try {
      return await this.queries.detailOf(await this.decisions.giveBack(actor, params.id, body.reason));
    } catch (error) {
      throw toPurchaseInvoiceApiException(error);
    }
  }
}
