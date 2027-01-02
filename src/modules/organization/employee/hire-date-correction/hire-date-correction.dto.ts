import { z } from 'zod';
import { businessDateSchema } from '../../../../infrastructure/http/dto/business-date.dto';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';

/**
 * Body for correcting a hire date that has already passed (SPEC S12, `D31-30`):
 * `reason` is required free text (1..500 chars after trim) covering both reason and HR basis, kept in Audit Trail only.
 */
export const correctHireDateBodySchema = z.strictObject({
  hireDate: businessDateSchema('hireDate must be a real date as YYYY-MM-DD.'),
  reason: z.string().normalize('NFC').trim().min(1).max(500),
});

export class CorrectHireDateBodyDto extends createZodDto(correctHireDateBodySchema) {}
