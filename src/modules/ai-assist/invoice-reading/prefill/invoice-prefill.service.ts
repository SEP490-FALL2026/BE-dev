import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { isBusinessDate } from '../../../../core/business-date';
import { FinanceApi } from '../../../finance/public/finance.api';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import { RequestsPurchaseInvoiceReadApi } from '../../../requests/public/requests-purchase-invoice-read.api';
import type { invoiceFieldsSchema } from '../invoice-span.policy';
import type { InvoiceReadingTarget } from '../invoice-reading.types';
import { buildInvoicePrefill } from './invoice-prefill.policy';
import { classifyLines, type LineClassificationContext } from './invoice-layout.policy';
import type { InvoicePrefill } from './invoice-prefill.types';

/** Classifies extracted invoice lines via the prefill group's entry point. */
export function classifyInvoiceLines(
  lines: Parameters<typeof classifyLines>[0],
  ctx: LineClassificationContext,
): ReturnType<typeof classifyLines> {
  return classifyLines(lines, ctx);
}

type InvoiceFields = z.output<typeof invoiceFieldsSchema>;

@Injectable()
export class InvoicePrefillService {
  constructor(
    private readonly requests: RequestsPurchaseInvoiceReadApi,
    private readonly finance: FinanceApi,
    private readonly operatingParameters: OperatingParametersApi,
  ) {}

  async compute(
    organizationId: string,
    result: InvoiceFields,
    textSource: 'PDF_TEXT' | 'OCR' | null,
    target: InvoiceReadingTarget,
    signConflict = false,
    creditPaper = false,
  ): Promise<InvoicePrefill> {
    const [ctx, targetExists, cardFeeRaw] = await Promise.all([
      this.requests.prefillContext(organizationId, target, result.fields.vendorInvoiceNumber.value),
      this.checkTargetExists(organizationId, target),
      this.operatingParameters.getValue('FX_CARD_FEE_BP'),
    ]);
    const effectiveTarget: InvoiceReadingTarget = targetExists ? target : { kind: target.kind };
    const cardFeeBp = typeof cardFeeRaw === 'number' ? cardFeeRaw : Number(cardFeeRaw) || 0;
    const currency = result.fields.currency.value;
    const issuedOn = result.fields.issuedOn.value;
    const exchangeRate =
      currency && currency !== 'VND' && issuedOn && isBusinessDate(issuedOn)
        ? await this.finance.rateOn(currency, issuedOn, 7)
        : null;

    return buildInvoicePrefill({
      result,
      textSource,
      target: effectiveTarget,
      targetPlanName: ctx.targetPlanName,
      liveSubscriptionLineIds: ctx.liveSubscriptionLineIds,
      earliestDuePeriod: ctx.earliestDuePeriod,
      numberTaken: ctx.numberTaken,
      exchangeRate: exchangeRate
        ? { currency: exchangeRate.currency, rate: exchangeRate.rate, rateDate: exchangeRate.rateDate }
        : null,
      cardFeeBp,
      signConflict,
      creditPaper,
    });
  }

  private checkTargetExists(organizationId: string, target: InvoiceReadingTarget): Promise<boolean> {
    if (target.kind === 'REQUEST' && target.requestId) {
      return this.requests.targetExists(organizationId, { kind: 'REQUEST', requestId: target.requestId });
    }
    if (target.kind === 'SUBSCRIPTION' && target.subscriptionId) {
      return this.requests.targetExists(organizationId, {
        kind: 'SUBSCRIPTION',
        subscriptionId: target.subscriptionId,
      });
    }
    if (target.kind === 'LICENSE_LOT' && target.licenseLotId) {
      return this.requests.targetExists(organizationId, { kind: 'LICENSE_LOT', licenseLotId: target.licenseLotId });
    }
    return Promise.resolve(false);
  }
}
