import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { purchaseInvoiceReconciliationSnapshotSchema } from '../../requests/public/requests-invoice-reconciliation.types';

const reconciliation = z.strictObject({
  reconciliation: purchaseInvoiceReconciliationSnapshotSchema.extend({
    basis: z.enum(['AT_CONFIRMATION', 'CURRENT']).optional(),
  }),
});

export class InvoiceReconciliationParamDto extends createZodDto(z.strictObject({ id: z.uuid() })) {}
export class InvoiceReconciliationResponseDto extends createZodDto(successEnvelopeSchema(reconciliation)) {}
