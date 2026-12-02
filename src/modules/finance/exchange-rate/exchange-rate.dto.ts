import { z } from 'zod';
import { businessDate, responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';

export const exchangeRateListQuerySchema = z.strictObject({
  currency: z.string().trim().toUpperCase().length(3).optional(),
  from: businessDate.optional(),
  to: businessDate.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export class ExchangeRateListQueryDto extends createZodDto(exchangeRateListQuerySchema) {}

export const exchangeRateItemSchema = z.strictObject({
  id: z.uuid(),
  currency: z.string().length(3),
  rateDate: responseBusinessDate,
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
