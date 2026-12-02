import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { isBusinessDate } from '../../../../core/business-date';
import { FinanceApi } from '../../../finance/public/finance.api';
import { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import { RequestsPurchaseInvoiceReadApi } from '../../../requests/public/requests-purchase-invoice-read.api';
import type { invoiceFieldsSchema } from '../invoice-span.policy';
import type { InvoiceReadingTarget } from '../invoice-reading.types';
import { buildInvoicePrefill } from './invoice-prefill.policy';
import type { InvoicePrefill } from './invoice-prefill.types';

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
  ): Promise<InvoicePrefill> {
    const [ctx, cardFeeRaw] = await Promise.all([
      this.requests.prefillContext(organizationId, target, result.fields.vendorInvoiceNumber.value),
      this.operatingParameters.getValue('FX_CARD_FEE_BP'),
    ]);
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
      target,
      targetPlanName: ctx.targetPlanName,
      liveSubscriptionLineIds: ctx.liveSubscriptionLineIds,
      earliestDuePeriod: ctx.earliestDuePeriod,
      numberTaken: ctx.numberTaken,
      exchangeRate: exchangeRate
        ? { currency: exchangeRate.currency, rate: exchangeRate.rate, rateDate: exchangeRate.rateDate }
        : null,
      cardFeeBp,
    });
  }
}
