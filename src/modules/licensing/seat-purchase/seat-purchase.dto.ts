import { evidenceDocumentIdsField } from '../../../infrastructure/http/dto/evidence-files.dto';
import { z } from 'zod';
import { businessDate, responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { personId } from '../../../infrastructure/http/dto/person-id.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

export const SEAT_PURCHASE_ITEMS_MAX = 50;

const money = z.strictObject({
  amount: z.string(),
  currency: z.string(),
});

const seatPurchaseItemSchema = z.strictObject({
  requestId: z.uuid().meta({ description: 'Approved request identifier waiting for a seat purchase.' }),
  beneficiaryEmployeeId: personId().meta({ description: 'Beneficiary employee identifier for that request item.' }),
  taskId: z
    .uuid()
    .optional()
    .meta({ description: 'Open grant task identifier (required when the beneficiary is not placed in a department).' }),
});

export const seatPurchaseLineParamSchema = z.strictObject({ id: z.uuid() });

export const seatPurchaseBodySchema = z
  .strictObject({
    items: z
      .array(seatPurchaseItemSchema)
      .min(1)
      .max(SEAT_PURCHASE_ITEMS_MAX)
      .refine(
        (items) =>
          new Set(items.map((item) => `${item.requestId}:${item.beneficiaryEmployeeId}`)).size === items.length,
        { message: 'Each (requestId, beneficiaryEmployeeId) pair may appear only once.' },
      )
      .meta({ description: 'Unique pending request items receiving newly bought seats.' }),
    evidenceDocumentIds: evidenceDocumentIdsField('SEAT_CHANGE_EVIDENCE', 3).meta({
      description:
        'Attach 1 to 3 SEAT_CHANGE_EVIDENCE files showing vendor order confirmation. Submit the invoice separately as a PURCHASE_DOCUMENT.',
    }),
    purchasedOn: businessDate.meta({
      description: 'Business date when the seats are purchased from the vendor; it must exist (2026-02-30 is refused).',
    }),
    tierStepSeats: z.number().int().positive().max(10_000).optional().meta({
      description:
        'Optional vendor tier-step seat count (requires items.length === 1; cannot combine with replacesFromLineId).',
    }),
    replacesFromLineId: z.uuid().optional().meta({
      description:
        'Optional source subscription line whose seat is replaced in the same transaction (requires items.length === 1).',
    }),
    reason: z.string().trim().min(1).max(500).optional().meta({
      description:
        'Reason for buying while one or more seats of this plan are being revoked (required when opening tasks for waiting requests while revocations are open).',
    }),
  })
  .refine((body) => !(body.tierStepSeats !== undefined && body.replacesFromLineId !== undefined), {
    message: 'tierStepSeats and replacesFromLineId cannot be provided together.',
    path: ['tierStepSeats'],
  });

const seatChangeItemSchema = z.strictObject({
  id: z.uuid(),
  effectiveOn: responseBusinessDate,
  delta: z.number().int(),
  reason: z.enum(['INITIAL', 'TOP_UP', 'RENEWAL', 'REDUCE']),
  source: z.enum(['GRANT', 'ADJUSTMENT', 'VENDOR_RECORD', 'MEMBER']),
  basis: z.enum(['REQUEST_ITEM', 'NONE']),
  requestId: z.uuid().nullable(),
  beneficiaryEmployeeId: z.uuid().nullable(),
  seatPurchaseId: z.uuid().nullable(),
});

const openedTaskItemSchema = z.strictObject({
  requestId: z.uuid(),
  beneficiaryEmployeeId: z.uuid(),
  taskId: z.uuid(),
  warnings: z.array(z.enum(['DEPARTMENT_WITHOUT_IT_ADMIN', 'SAME_PLAN_OTHER_WORKSPACE'])),
  otherWorkspaces: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
});

export const seatPurchaseResponseSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  quantity: z.number().int().positive(),
  purchasedOn: responseBusinessDate,
  invoiceObligation: z.enum(['WORKING_DAYS', 'NONE', 'LATE_INVOICE']),
  invoiceDueOn: responseBusinessDate.nullable(),
  expectedAmount: money.nullable(),
  changes: z.array(seatChangeItemSchema).max(SEAT_PURCHASE_ITEMS_MAX),
  tasks: z.array(openedTaskItemSchema).max(SEAT_PURCHASE_ITEMS_MAX),
});

export class SeatPurchaseLineParamDto extends createZodDto(seatPurchaseLineParamSchema) {}
export class SeatPurchaseBodyDto extends createZodDto(seatPurchaseBodySchema) {}
export class SeatPurchaseResponseDto extends createZodDto(successEnvelopeSchema(seatPurchaseResponseSchema)) {}

export type SeatPurchaseBody = z.infer<typeof seatPurchaseBodySchema>;
export type SeatPurchaseWire = z.infer<typeof seatPurchaseResponseSchema>;
