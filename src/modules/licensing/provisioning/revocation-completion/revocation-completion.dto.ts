import { z } from 'zod';
import { businessDate } from '../../../../infrastructure/http/dto/business-date.dto';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';
import { WITHDRAWAL_REASON_MAX_LENGTH } from '../../license-key/license-key.policy';
import { completionEvidenceShape, k1ChecklistBodySchema } from '../provisioning.dto';
import { EVIDENCE_MAX_LENGTH } from '../provisioning.policy';
import { REVOCATION_NOTE_MAX_LENGTH } from '../revocation.policy';

const base = z.strictObject({
  ...completionEvidenceShape,
  note: z.string().max(REVOCATION_NOTE_MAX_LENGTH).optional().meta({ description: 'Optional confirmation note.' }),
});
const personal = base.extend({
  paidThroughOn: businessDate,
  accessState: z.enum(['CUT', 'UNTIL_PAID_END']),
  accessCutOn: businessDate.optional(),
  accessEvidence: z.string().max(EVIDENCE_MAX_LENGTH).optional(),
  k1Checklist: k1ChecklistBodySchema,
});
const seat = base.extend({ outcome: z.enum(['ACCOUNT_REMOVED', 'ALREADY_GONE']) });
const key = base.extend({
  keyDisposition: z.enum(['RETURN_TO_STORE', 'WITHDRAW']).optional(),
  withdrawalReason: z.string().max(WITHDRAWAL_REASON_MAX_LENGTH).optional(),
});

export class PersonalRevocationBodyDto extends createZodDto(personal) {}
export class SeatRevocationBodyDto extends createZodDto(seat) {}
export class KeyRevocationBodyDto extends createZodDto(key) {}
export class InternalRevocationBodyDto extends createZodDto(base) {}
