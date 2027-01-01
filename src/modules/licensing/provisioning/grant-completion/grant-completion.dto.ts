import { z } from 'zod';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';
import { completionEvidenceShape, k1ChecklistBodySchema } from '../provisioning.dto';

const base = z.strictObject(completionEvidenceShape);
const personal = base.extend({ k1Checklist: k1ChecklistBodySchema });
const key = base.extend({ licenseKeyId: z.uuid() });

export class PersonalGrantCompletionBodyDto extends createZodDto(personal) {}
export class SeatGrantCompletionBodyDto extends createZodDto(base) {}
export class KeyGrantCompletionBodyDto extends createZodDto(key) {}
export class InternalGrantCompletionBodyDto extends createZodDto(base) {}
export class ExtensionCompletionBodyDto extends createZodDto(base) {}
