import { z } from 'zod';
import { nullableJsonColumn } from '../../../infrastructure/database/json-column';
import { VERSION_FORM_LINES_MAX, VERSION_FORM_SOURCES } from './version-form.types';

const minor = z.string().refine((amount) => /^\d+$/u.test(amount), { message: 'Use a whole number of dong.' });
export const versionFormLinesSchema = z
  .array(
    z.strictObject({
      lineCode: z.string().nullable(),
      source: z.enum(VERSION_FORM_SOURCES),
      software: z.string().max(200),
      plan: z.string().max(200),
      requestedMinor: minor.nullable(),
      finalMinor: minor,
      reason: z.string().max(500).nullable(),
    }),
  )
  .max(VERSION_FORM_LINES_MAX);

export const versionFormLinesJson = nullableJsonColumn({
  table: 'budget_versions',
  column: 'form_lines',
  schema: versionFormLinesSchema,
  encode: (lines) => lines.map((line) => ({ ...line })),
});
