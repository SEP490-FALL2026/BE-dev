import { z } from 'zod';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const exchangeRateListQuerySchema = z.strictObject({
  currency: z.string().trim().toUpperCase().length(3).optional(),
  from: dateStr.optional(),
  to: dateStr.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export class ExchangeRateListQueryDto extends createZodDto(exchangeRateListQuerySchema) {}

export const exchangeRateItemSchema = z.strictObject({
  id: z.uuid(),
  currency: z.string().length(3),
  rateDate: dateStr,
  rate: z.string(),
  source: z.enum(['MANUAL', 'VCB']),
});

export class ExchangeRateListResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(exchangeRateItemSchema),
      pagination: z.strictObject({
        page: z.number().int().positive(),
        pageSize: z.number().int().positive(),
        totalItems: z.number().int().nonnegative(),
        totalPages: z.number().int().nonnegative(),
      }),
    }),
  ),
) {}
