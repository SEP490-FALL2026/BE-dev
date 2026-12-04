import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { confirmationChallengeSchema, confirmationFieldsShape } from '../../identity-access/public/confirmation.types';

const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
/** An amount Finance types: in the reporting currency of the organization, which the client never names. */
const amountInput = z.strictObject({ amount: z.string().max(40) });
const kind = z.enum(['SUPPLEMENT', 'TRANSFER', 'RETURN', 'CEILING_REDUCTION']).meta({
  description:
    'Only TRANSFER (money moves from one Cost Center to another) is made; the other values are kept to read adjustments made before (SUPPLEMENT: money given from what is not allocated; RETURN: money given back; CEILING_REDUCTION: the annual ceiling lowered).',
});
const state = z.enum(['PENDING', 'APPROVED', 'REJECTED']);

/** What a transfer says: the body that asks for its code, and, with the code, the body that makes it. */
export const transferBodySchema = z.strictObject({
  year: z
    .number()
    .int()
    .min(2000)
    .max(2999)
    .meta({ description: 'The fiscal year whose budget is adjusted, as YYYY.' }),
  kind,
  fromCostCenterId: z.uuid().optional().meta({ description: 'The Cost Center that gives; a transfer names it.' }),
  toCostCenterId: z.uuid().optional().meta({ description: 'The Cost Center that receives; a transfer names it.' }),
  amount: amountInput.meta({
    description: 'The amount, above nothing, in the reporting currency of the organization.',
  }),
  reason: z.string().trim().min(1).max(1000),
  transferReason: z.enum(['COST_CENTER_CHANGE']).optional().meta({
    description:
      'Only for TRANSFER: the department changed its Cost Center in the year and what is left moves to the new one; such a transfer is not held to the forecast of the end of the year, and takes at most what is left of the budget of the old Cost Center after what it used.',
  }),
  adjustmentRequestId: z.uuid().optional().meta({
    description:
      "The request of a head the transfer is made from: it must still wait (BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN), be of the same year, and name as its Cost Center the one that gives (GIVE) or receives (ASK) (BUDGET_ADJUSTMENT_REQUEST.MISMATCH); the other Cost Center and the amount are Finance's. Making the transfer answers the request and tells the head.",
  }),
});

export const createAdjustmentBodySchema = transferBodySchema.extend(confirmationFieldsShape);

export const adjustmentQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2999).optional(),
  costCenterId: z
    .uuid()
    .optional()
    .meta({ description: 'Only the adjustments that give to or take from this Cost Center.' }),
  state: state.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const adjustmentIdParamSchema = z.strictObject({ id: z.uuid() });

export const decideAdjustmentBodySchema = z.strictObject({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().min(1).max(1000).optional().meta({ description: 'Required when the decision is REJECT.' }),
});

const person = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });
const costCenter = z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() });

const adjustmentSchema = z.strictObject({
  id: z.uuid(),
  year: z.number().int(),
  kind,
  from: costCenter
    .nullable()
    .meta({ description: 'The Cost Center that gives; null for a supplement and for a reduction of the ceiling.' }),
  to: costCenter
    .nullable()
    .meta({ description: 'The Cost Center that receives; null for a return and for a reduction of the ceiling.' }),
  amount: moneyView,
  reason: z.string(),
  transferReason: z.enum(['COST_CENTER_CHANGE']).nullable(),
  state,
  createdBy: person.nullable(),
  createdAt: z.iso.datetime(),
  decidedBy: person.nullable(),
  decidedAt: z.iso.datetime().nullable(),
  decisionReason: z.string().nullable(),
  createdVersionId: z.uuid().nullable().meta({
    description:
      'The version of the budget made for the Cost Center that received money when it had none; null otherwise.',
  }),
  adjustmentRequestId: z
    .uuid()
    .nullable()
    .meta({ description: 'The request of a head the transfer answers; null for one Finance made on its own.' }),
});

const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class TransferChallengeBodyDto extends createZodDto(transferBodySchema) {}
export class CreateAdjustmentBodyDto extends createZodDto(createAdjustmentBodySchema) {}
export class TransferChallengeResponseDto extends createZodDto(successEnvelopeSchema(confirmationChallengeSchema)) {}
export class AdjustmentQueryDto extends createZodDto(adjustmentQuerySchema) {}
export class AdjustmentIdParamDto extends createZodDto(adjustmentIdParamSchema) {}
export class DecideAdjustmentBodyDto extends createZodDto(decideAdjustmentBodySchema) {}
export class AdjustmentResponseDto extends createZodDto(successEnvelopeSchema(adjustmentSchema)) {}
export class AdjustmentListResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(adjustmentSchema), pagination })),
) {}

export type AdjustmentWire = z.infer<typeof adjustmentSchema>;
