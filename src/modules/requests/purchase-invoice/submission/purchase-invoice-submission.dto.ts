import { z } from 'zod';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';
import { invoiceFields, PURCHASE_INVOICE_DOCUMENTS_MAX, PURCHASE_INVOICE_LINES_MAX } from '../purchase-invoice.dto';

const documentIds = z.array(z.uuid()).min(1).max(PURCHASE_INVOICE_DOCUMENTS_MAX);

function pair<Shape extends z.ZodRawShape>(linkShape: Shape) {
  return {
    preview: z.strictObject({ ...linkShape, ...invoiceFields }),
    submit: z.strictObject({ ...linkShape, ...invoiceFields, documentIds }),
  };
}

const subscriptionLineIdsField = z
  .array(z.uuid())
  .min(1)
  .max(PURCHASE_INVOICE_LINES_MAX)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'Each subscription line may appear only once.' })
  .meta({
    uniqueItems: true,
    description: 'Selected subscription lines covered by a split period invoice.',
  })
  .optional();

const requestPair = pair({
  requestId: z.uuid().meta({ description: 'The request the purchase was approved for.' }),
  provisioningTaskId: z.uuid().optional().meta({ description: 'The task of the grant the purchase belongs to.' }),
});

const subscriptionPair = pair({
  subscriptionId: z.uuid().meta({ description: 'The subscription the invoice pays for.' }),
  subscriptionLineIds: subscriptionLineIdsField,
});

const seatPurchasePair = pair({
  subscriptionId: z.uuid().meta({ description: 'The subscription the seat purchase belongs to.' }),
  seatPurchaseId: z.uuid().meta({ description: 'The seat purchase recorded on this subscription.' }),
});

const licenseLotPair = pair({
  licenseLotId: z.uuid().meta({ description: 'The license lot the invoice pays for.' }),
});

export class PurchaseInvoiceForRequestPreviewBodyDto extends createZodDto(requestPair.preview) {}
export class PurchaseInvoiceForRequestSubmitBodyDto extends createZodDto(requestPair.submit) {}
export class PurchaseInvoiceForSubscriptionPreviewBodyDto extends createZodDto(subscriptionPair.preview) {}
export class PurchaseInvoiceForSubscriptionSubmitBodyDto extends createZodDto(subscriptionPair.submit) {}
export class PurchaseInvoiceForSeatPurchasePreviewBodyDto extends createZodDto(seatPurchasePair.preview) {}
export class PurchaseInvoiceForSeatPurchaseSubmitBodyDto extends createZodDto(seatPurchasePair.submit) {}
export class PurchaseInvoiceForLicenseLotPreviewBodyDto extends createZodDto(licenseLotPair.preview) {}
export class PurchaseInvoiceForLicenseLotSubmitBodyDto extends createZodDto(licenseLotPair.submit) {}
