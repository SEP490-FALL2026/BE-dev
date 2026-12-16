import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { versionSchema } from '../budget/budget.dto';
import { ceilingDocumentXlsxSchema } from '../cycle/ceiling-document-check.json';
import { versionFormLinesSchema } from './version-form-lines.json';
import { versionFormWarningsSchema } from './version-form-warnings.json';
import { VERSION_FORM_PROBLEM_KINDS, VERSION_FORM_PROBLEMS_MAX } from './version-form.types';

export const BUDGET_FORM_XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export class CeilingDocumentCheckResponseDto extends createZodDto(successEnvelopeSchema(ceilingDocumentXlsxSchema)) {}

const versionFormBody = z.strictObject({ formAttachmentId: z.uuid() });
export class SendVersionBodyDto extends createZodDto(versionFormBody) {}
export class VersionFormCheckBodyDto extends createZodDto(versionFormBody) {}

const problemSchema = z.strictObject({
  kind: z.enum(VERSION_FORM_PROBLEM_KINDS),
  row: z.number().int().nullable(),
  column: z.string().nullable(),
  expected: z.string().nullable(),
  actual: z.string().nullable(),
});

export class VersionFormCheckResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      problems: z.array(problemSchema).max(VERSION_FORM_PROBLEMS_MAX),
      truncated: z.boolean(),
      warnings: versionFormWarningsSchema,
      lines: versionFormLinesSchema,
      suggestedBaseMinor: z.string(),
      baseMinor: z.string(),
      reserveMinor: z.string(),
    }),
  ),
) {}

export const versionDetailSchema = versionSchema.extend({
  formCheck: z
    .strictObject({
      checkedAt: z.iso.datetime(),
      attachmentId: z.uuid(),
      lines: versionFormLinesSchema.nullable(),
      warnings: versionFormWarningsSchema,
    })
    .nullable(),
});

export class VersionDetailResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ version: versionDetailSchema })),
) {}
