import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

export const listAuditActionsQuerySchema = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(500).default(500),
  module: z
    .string()
    .min(1)
    .max(100)
    .meta({ description: 'Filter actions to one module name (exact match, e.g. requests).' })
    .optional(),
});

const auditActionItemSchema = z.strictObject({
  action: z.string(),
  label: z.string(),
  module: z.string(),
  resourceType: z.string().meta({ description: 'Primary audit resourceType for this action.' }),
});

const auditActionPageSchema = z.strictObject({
  items: z.array(auditActionItemSchema),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export class ListAuditActionsQueryDto extends createZodDto(listAuditActionsQuerySchema) {}
export class AuditActionPageResponseDto extends createZodDto(successEnvelopeSchema(auditActionPageSchema)) {}
