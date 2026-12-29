import { z } from 'zod';
import { addDays } from '../../../../core/business-date';
import { businessDateSchema } from '../../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';
import { aiToolKeySchema } from '../../allowlist/allowlist.dto';

export const MAX_CORRECTION_RANGE_DAYS = 366;

export const usageCorrectionBodySchema = z
  .strictObject({
    from: businessDateSchema('from must be a date'),
    to: businessDateSchema('to must be a date'),
    tool: aiToolKeySchema,
    reason: z.string().trim().min(1).max(500),
  })
  .refine((body) => body.from <= body.to, {
    message: 'from must not be after to',
    path: ['from'],
  })
  .refine((body) => body.to <= addDays(body.from, MAX_CORRECTION_RANGE_DAYS - 1), {
    message: 'date range must not exceed 366 days',
    path: ['to'],
  });

export const usageCorrectionResultSchema = z.strictObject({
  deletedDays: z.number().int().nonnegative(),
});

export class UsageCorrectionBodyDto extends createZodDto(usageCorrectionBodySchema) {}
export class UsageCorrectionResponseDto extends createZodDto(successEnvelopeSchema(usageCorrectionResultSchema)) {}
