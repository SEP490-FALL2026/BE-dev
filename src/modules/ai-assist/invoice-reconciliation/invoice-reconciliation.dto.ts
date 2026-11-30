import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { RECONCILIATION_FIELDS } from './reconciliation.policy';

const value = z.union([z.number().int(), z.string(), z.strictObject({ amount: z.string(), currency: z.string() })]);
const row = z.strictObject({
  field: z.enum(RECONCILIATION_FIELDS),
  entered: value,
  approved: value.nullable(),
  file: z
    .string()
    .nullable()
    .refine((field) => field === null)
    .meta({ enum: [null], description: 'No file reading is available in the two-column view.' }),
  mismatch: z.boolean(),
  fileMismatch: z.boolean(),
});
const reconciliation = z.strictObject({
  reconciliation: z.strictObject({
    rows: z.array(row).length(RECONCILIATION_FIELDS.length),
    flags: z.array(z.enum(['OVER_APPROVED', 'OUTSIDE_TERM', 'NO_EXPECTED_AMOUNT'])).max(3),
  }),
});

export class InvoiceReconciliationParamDto extends createZodDto(z.strictObject({ id: z.uuid() })) {}
export class InvoiceReconciliationResponseDto extends createZodDto(successEnvelopeSchema(reconciliation)) {}
