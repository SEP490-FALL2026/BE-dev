import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { proposalFormLinesSchema, requireFormInAttachments } from '../budget/budget.dto';

/** Maximum files attached to an ASK transfer request: 1 BM-10 workbook plus up to 4 supporting files (SPEC §4.6). */
export const ASK_ATTACHMENTS_MAX = 5;

const askAttachmentIds = z
  .array(z.uuid())
  .min(1)
  .max(ASK_ATTACHMENTS_MAX)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'A document is named once.' })
  .meta({
    uniqueItems: true,
    description: 'Required for ASK: 1 BM-10 workbook and up to 4 supporting files (1 to 5). Not allowed for GIVE.',
  });

const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
const direction = z.enum(['GIVE', 'ASK']).meta({
  description:
    'GIVE: the Cost Center of the request moves what it has left to another one (counterpartCostCenterId). ASK: it asks to receive; Finance picks the Cost Center that gives.',
});
const state = z.enum(['SUBMITTED', 'TRANSFERRED', 'DECLINED']).meta({
  description:
    'SUBMITTED: waits for Finance. TRANSFERRED: Finance made a transfer from it. DECLINED: Finance declined it, with the reason.',
});
const reason = z.string().trim().min(1).max(1000);
const year = z.number().int().min(2000).max(2999);

export const createAdjustmentRequestBodySchema = z
  .strictObject({
    year: year.meta({ description: 'The fiscal year whose budget the request is about, as YYYY.' }),
    costCenterId: z.uuid().meta({ description: 'The Cost Center of a department the caller heads.' }),
    direction,
    counterpartCostCenterId: z.uuid().optional().meta({
      description:
        'Required for GIVE: the Cost Center the money would go to, which is not the one of the request. Not allowed for ASK. Finance may transfer to another one.',
    }),
    amount: z.strictObject({ amount: z.string().max(40) }).meta({
      description:
        'The amount proposed, above nothing, in the reporting currency of the organization. Finance may transfer another amount.',
    }),
    reason,
    attachmentIds: askAttachmentIds.optional(),
    formAttachmentId: z.uuid().optional().meta({
      description:
        'Required for ASK: the BM-10 workbook id, which must be included in attachmentIds. Not allowed for GIVE.',
    }),
  })
  .superRefine((body, context) => {
    const counterpart = body.counterpartCostCenterId;
    const wrong =
      body.direction === 'GIVE'
        ? counterpart === undefined || counterpart === body.costCenterId
        : counterpart !== undefined;
    if (wrong) {
      context.addIssue({
        code: 'custom',
        path: ['counterpartCostCenterId'],
        message: 'GIVE names another Cost Center; ASK names none.',
      });
    }
    if (body.direction === 'ASK') {
      if (body.attachmentIds === undefined) {
        context.addIssue({ code: 'custom', path: ['attachmentIds'], message: 'ASK requires attachmentIds.' });
      }
      if (body.formAttachmentId === undefined) {
        context.addIssue({ code: 'custom', path: ['formAttachmentId'], message: 'ASK requires formAttachmentId.' });
      }
      if (body.attachmentIds !== undefined && body.formAttachmentId !== undefined) {
        requireFormInAttachments(
          { attachmentIds: body.attachmentIds, formAttachmentId: body.formAttachmentId },
          context,
        );
      }
    } else {
      if (body.attachmentIds !== undefined) {
        context.addIssue({ code: 'custom', path: ['attachmentIds'], message: 'GIVE takes no attachments.' });
      }
      if (body.formAttachmentId !== undefined) {
        context.addIssue({ code: 'custom', path: ['formAttachmentId'], message: 'GIVE takes no formAttachmentId.' });
      }
    }
  });

export const declineAdjustmentRequestBodySchema = z.strictObject({ reason });

export const adjustmentRequestQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2999).optional(),
  state: state.optional(),
  costCenterId: z.uuid().optional().meta({ description: 'Only the requests of this Cost Center.' }),
  direction: direction.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const adjustmentRequestIdParamSchema = z.strictObject({ id: z.uuid() });

const person = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });
const costCenter = z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() });

const adjustmentRequestAttachmentSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  extension: z.string(),
  sizeBytes: z.number().int().nonnegative(),
});

const adjustmentRequestSchema = z.strictObject({
  id: z.uuid(),
  year: z.number().int(),
  costCenter,
  direction,
  counterpartCostCenter: costCenter
    .nullable()
    .meta({ description: 'The Cost Center a GIVE would go to; null for an ASK.' }),
  amount: moneyView,
  reason: z.string(),
  state,
  requestedBy: person.nullable(),
  requestedAt: z.iso.datetime(),
  answeredBy: person.nullable(),
  answeredAt: z.iso.datetime().nullable(),
  declineReason: z.string().nullable(),
  adjustmentId: z.uuid().nullable().meta({ description: 'The transfer Finance made from the request.' }),
  attachments: z.array(adjustmentRequestAttachmentSchema).max(ASK_ATTACHMENTS_MAX),
  formLines: proposalFormLinesSchema.nullable(),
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
