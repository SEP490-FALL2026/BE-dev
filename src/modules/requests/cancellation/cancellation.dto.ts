import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { z } from 'zod';
import { CANCEL_CAUSES, closingFields, transferNeedsReason } from '../request-end/cancellation-fields.dto';

/** The body of closing a request because its beneficiary left or was transferred. */
export const cancelBodySchema = z
  .strictObject({ cause: z.enum(CANCEL_CAUSES), ...closingFields })
  .superRefine(transferNeedsReason)
  .meta({ description: 'A closing for a transfer (cause BENEFICIARY_TRANSFERRED) gives its reason in note.' });

export class CancelBodyDto extends createZodDto(cancelBodySchema) {}
