import { z } from 'zod';
import { nullableJsonColumn } from '../../../infrastructure/database/json-column';
import { VERSION_FORM_WARNING_CODES, VERSION_FORM_WARNINGS_MAX } from './version-form.types';

export const versionFormWarningsSchema = z
  .array(
    z.strictObject({
      code: z.enum(VERSION_FORM_WARNING_CODES).meta({
        description:
          'LINE_NAME_CHANGED carries software · plan text in expected/actual; every other warning code carries minor currency amounts.',
      }),
      lineCode: z.string().nullable(),
      expected: z.string().nullable().meta({
        description:
          'Original system value: software · plan text for LINE_NAME_CHANGED, minor currency amount for all other warning codes.',
      }),
      actual: z.string().nullable().meta({
        description:
          'Submitted workbook value: software · plan text for LINE_NAME_CHANGED, minor currency amount for all other warning codes.',
      }),
      reason: z.string().max(500).nullable(),
    }),
  )
  .max(VERSION_FORM_WARNINGS_MAX);

const storedWarningsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  checkedAt: z.iso.datetime(),
  items: versionFormWarningsSchema,
});

export const versionFormWarningsJson = nullableJsonColumn({
  table: 'budget_versions',
  column: 'form_warnings',
  schema: storedWarningsSchema,
  encode: (warnings) => ({ ...warnings, items: warnings.items.map((item) => ({ ...item })) }),
});
