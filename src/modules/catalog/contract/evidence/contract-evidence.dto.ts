import { z } from 'zod';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';
import { EVIDENCE_OWNER_KINDS } from '../../public/catalog.types';

const ownerFields = { ownerKind: z.enum(EVIDENCE_OWNER_KINDS), ownerId: z.uuid() };

export class EvidenceOwnerQueryDto extends createZodDto(z.strictObject(ownerFields)) {}
export class EvidenceFileListQueryDto extends createZodDto(
  z.strictObject({
    ...ownerFields,
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(20),
  }),
) {}
export class EvidenceFileIdDto extends createZodDto(z.strictObject({ fileId: z.uuid() })) {}
