import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { invoiceTextSourceSchema } from '../ai-service/ai-contract-v2.types';
import { invoiceFieldsSchema } from './invoice-span.policy';
import { invoicePrefillSchema } from './prefill/invoice-prefill.types';

const status = z.enum(['PENDING', 'RUNNING', 'COMPLETED', 'NOT_READABLE', 'FAILED']);
export class InvoiceReadingBodyDto extends createZodDto(
  z
    .strictObject({
      documentId: z.uuid(),
      kind: z.enum(['REQUEST', 'SUBSCRIPTION', 'LICENSE_LOT']),
      subscriptionId: z.uuid().optional(),
      requestId: z.uuid().optional(),
      licenseLotId: z.uuid().optional(),
    })
    .superRefine((body, ctx) => {
      if (body.requestId !== undefined && body.kind !== 'REQUEST') {
        ctx.addIssue({
          code: 'custom',
          path: ['requestId'],
          message: 'requestId is only allowed when kind is REQUEST',
        });
      }
      if (body.licenseLotId !== undefined && body.kind !== 'LICENSE_LOT') {
        ctx.addIssue({
          code: 'custom',
          path: ['licenseLotId'],
          message: 'licenseLotId is only allowed when kind is LICENSE_LOT',
        });
      }
    }),
) {}
export class InvoiceReadingParamDto extends createZodDto(z.strictObject({ id: z.uuid() })) {}
export class InvoiceReadingAcceptedDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      readingId: z.uuid(),
      status,
    }),
  ),
) {}
export class InvoiceReadingResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      reading: z.strictObject({
        id: z.uuid(),
        documentId: z.uuid(),
        status,
        simulated: z.boolean(),
        errorCode: z.string().nullable(),
        textSource: invoiceTextSourceSchema.nullable().describe('Source of the extracted text. Review all OCR fields.'),
        result: invoiceFieldsSchema.nullable(),
        prefill: invoicePrefillSchema.nullable(),
      }),
    }),
  ),
) {}
