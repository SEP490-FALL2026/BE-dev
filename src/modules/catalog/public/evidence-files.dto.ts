import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { IT_EVIDENCE_PURPOSES } from './catalog.types';

export const evidenceFileSchema = z.strictObject({
  id: z.uuid(),
  purpose: z.enum(IT_EVIDENCE_PURPOSES),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int().positive(),
  attachedAt: z.iso.datetime(),
});

export class EvidenceFilePageResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(evidenceFileSchema).max(100),
      pagination: z.strictObject({
        page: z.number().int().positive(),
        pageSize: z.number().int().positive(),
        totalItems: z.number().int().nonnegative(),
        totalPages: z.number().int().nonnegative(),
      }),
    }),
  ),
) {}

export class DocumentLinkResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ url: z.string(), expiresAt: z.iso.datetime() })),
) {}
