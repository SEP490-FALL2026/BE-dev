import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

const yearParamSchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2100),
});

export class CeilingCycleYearParamDto extends createZodDto(yearParamSchema) {}

const checkIdentity = { attachmentId: z.uuid(), checkedAt: z.iso.datetime() };
const providerModeSchema = z.enum(['MODEL', 'SIMULATED']).nullable();
const unreadableSchema = z.strictObject({
  ...checkIdentity,
  unreadable: z.literal(true),
  providerMode: providerModeSchema,
});
const spanStatus = z.enum(['VERIFIED', 'NEEDS_CHECK', 'NOT_FOUND']);

const ceilingDocumentPdfDtoSchema = z.discriminatedUnion('unreadable', [
  unreadableSchema,
  z.strictObject({
    ...checkIdentity,
    unreadable: z.literal(false),
    providerMode: providerModeSchema,
    year: z.strictObject({ value: z.number().int().nullable(), status: spanStatus }),
    ceilingAmountMinor: z.strictObject({ value: z.string().nullable(), status: spanStatus }),
    signedOn: z.strictObject({ value: z.string().nullable(), status: spanStatus }),
  }),
]);

export class CeilingDocumentAiCheckResponseDto extends createZodDto(
  successEnvelopeSchema(ceilingDocumentPdfDtoSchema),
) {}
