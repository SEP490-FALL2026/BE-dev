import { z } from 'zod';
import { successEnvelopeSchema } from '../../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';
import { EVIDENCE_OWNER_KINDS, IT_EVIDENCE_PURPOSES } from '../../public/catalog.types';

const ownerFields = { ownerKind: z.enum(EVIDENCE_OWNER_KINDS), ownerId: z.uuid() };
const evidenceFile = z.strictObject({
  id: z.uuid(),
  purpose: z.enum(IT_EVIDENCE_PURPOSES),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int().positive(),
  attachedAt: z.iso.datetime(),
});

export class EvidenceOwnerQueryDto extends createZodDto(z.strictObject(ownerFields)) {}
export class EvidenceFileListQueryDto extends createZodDto(
  z.strictObject({
    ...ownerFields,
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(20),
  }),
) {}
export class EvidenceFileIdDto extends createZodDto(z.strictObject({ fileId: z.uuid() })) {}
export class EvidenceFilePageResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(evidenceFile).max(100),
      pagination: z.strictObject({
        page: z.number().int().positive(),
        pageSize: z.number().int().positive(),
        totalItems: z.number().int().nonnegative(),
        totalPages: z.number().int().nonnegative(),
      }),
    }),
  ),
) {}
