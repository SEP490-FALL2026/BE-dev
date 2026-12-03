import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
const kind = z.enum(['SUPPLEMENT', 'RETURN']).meta({
  description: 'SUPPLEMENT: the Cost Center asks for more money. RETURN: the Cost Center gives money back.',
});
const state = z.enum(['SUBMITTED', 'ADJUSTMENT_CREATED', 'DECLINED']).meta({
  description:
    'SUBMITTED: waits for Finance. ADJUSTMENT_CREATED: Finance made an adjustment from it, which the spending approver decides. DECLINED: Finance declined it, with the reason.',
});
const reason = z.string().trim().min(1).max(1000);
const year = z.number().int().min(2000).max(2999);

export const createAdjustmentRequestBodySchema = z.strictObject({
  year: year.meta({ description: 'The fiscal year whose budget the request is about, as YYYY.' }),
  costCenterId: z.uuid().meta({ description: 'The Cost Center of a department the caller heads.' }),
  kind,
  amount: z.strictObject({ amount: z.string().max(40) }).meta({
    description:
      'The amount asked, above nothing, in the reporting currency of the organization. Finance may adjust by another amount.',
  }),
  reason,
});

export const declineAdjustmentRequestBodySchema = z.strictObject({ reason });

export const adjustmentRequestQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2999).optional(),
  state: state.optional(),
  costCenterId: z.uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const adjustmentRequestIdParamSchema = z.strictObject({ id: z.uuid() });

const person = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });

const adjustmentRequestSchema = z.strictObject({
  id: z.uuid(),
  year: z.number().int(),
  costCenter: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }),
  kind,
  amount: moneyView,
  reason: z.string(),
  state,
  requestedBy: person.nullable(),
  requestedAt: z.iso.datetime(),
  answeredBy: person.nullable(),
  answeredAt: z.iso.datetime().nullable(),
  declineReason: z.string().nullable(),
  adjustmentId: z.uuid().nullable().meta({ description: 'The adjustment Finance made from the request.' }),
});

const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class CreateAdjustmentRequestBodyDto extends createZodDto(createAdjustmentRequestBodySchema) {}
export class DeclineAdjustmentRequestBodyDto extends createZodDto(declineAdjustmentRequestBodySchema) {}
export class AdjustmentRequestQueryDto extends createZodDto(adjustmentRequestQuerySchema) {}
export class AdjustmentRequestIdParamDto extends createZodDto(adjustmentRequestIdParamSchema) {}
export class AdjustmentRequestResponseDto extends createZodDto(successEnvelopeSchema(adjustmentRequestSchema)) {}
export class AdjustmentRequestListResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(adjustmentRequestSchema), pagination })),
) {}

export type AdjustmentRequestWire = z.infer<typeof adjustmentRequestSchema>;
