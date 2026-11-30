import { z } from 'zod';
import { successEnvelopeSchema } from '../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../infrastructure/http/dto/zod-dto';
import { businessDate } from '../../infrastructure/http/dto/business-date.dto';
import { ENUM_OPTIONS_MAX, PARAMETER_GROUPS } from './parameter-definitions.policy';

const parameterValue = z.union([z.number(), z.string(), z.array(z.number())]);

export const parameterKeyParamSchema = z.strictObject({ key: z.string().regex(/^[A-Z][A-Z0-9_]{0,99}$/) });
/** The value is only typed here; whether it is in the parameter's domain is judged by the parameter's own rule. */
export const setParameterBodySchema = z.strictObject({
  value: z.unknown(),
  reason: z.string().trim().min(1).max(500).meta({
    description:
      'Why the parameter is changed; leading and trailing whitespace is trimmed before checking 1-500 characters.',
  }),
});

/** The domain a value must stay in, by the shape of the parameter; `kind` tells which one. */
const constraintsSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('int'), min: z.number().int(), max: z.number().int() }),
  z.strictObject({
    kind: z.literal('enum'),
    options: z.array(z.string()).min(1).max(ENUM_OPTIONS_MAX),
    optionLabels: z
      .record(z.string(), z.string())
      .meta({ description: 'The Vietnamese label of each option, by option.' }),
  }),
  z.strictObject({
    kind: z.literal('int-list'),
    min: z.number().int(),
    max: z.number().int(),
    length: z.strictObject({ min: z.number().int(), max: z.number().int() }),
    order: z.enum(['ascending', 'descending']),
  }),
]);

const parameterSchema = z.strictObject({
  key: z.string(),
  label: z.string().meta({ description: 'What the screen shows for the parameter, in Vietnamese.' }),
  group: z.enum(PARAMETER_GROUPS),
  groupLabel: z.string().meta({ description: 'The name of the group, in Vietnamese.' }),
  value: parameterValue,
  default: parameterValue,
  isDefault: z.boolean(),
  unit: z.string(),
  unitLabel: z.string().meta({ description: 'The unit, in Vietnamese.' }),
  description: z.string(),
  constraints: constraintsSchema,
  changedAt: z.iso.datetime().nullable(),
});

const parameterListSchema = z.strictObject({ items: z.array(parameterSchema) });
const parameterHistorySchema = z.strictObject({
  items: z.array(
    z.strictObject({
      value: parameterValue,
      changedByAppUserId: z.uuid().nullable(),
      reason: z.string().nullable(),
      from: z.iso.datetime(),
      until: z.iso.datetime().nullable(),
    }),
  ),
  hasMore: z.boolean(),
});

export const listNonWorkingDatesQuerySchema = z.strictObject({
  from: businessDate.optional(),
  to: businessDate.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export const nonWorkingDateParamSchema = z.strictObject({ date: businessDate });
export const addNonWorkingDateBodySchema = z.strictObject({ date: businessDate, reason: z.string().max(1000) });
export const renameNonWorkingDateBodySchema = z.strictObject({ reason: z.string().max(1000) });

const nonWorkingDateSchema = z.strictObject({ date: z.string(), reason: z.string() });
const nonWorkingDateListSchema = z.strictObject({
  items: z.array(nonWorkingDateSchema),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export class ParameterKeyParamDto extends createZodDto(parameterKeyParamSchema) {}
export class SetParameterBodyDto extends createZodDto(setParameterBodySchema) {}
export class ParameterResponseDto extends createZodDto(successEnvelopeSchema(parameterSchema)) {}
export class ParameterListResponseDto extends createZodDto(successEnvelopeSchema(parameterListSchema)) {}
export class ParameterHistoryResponseDto extends createZodDto(successEnvelopeSchema(parameterHistorySchema)) {}

export class ListNonWorkingDatesQueryDto extends createZodDto(listNonWorkingDatesQuerySchema) {}
export class NonWorkingDateParamDto extends createZodDto(nonWorkingDateParamSchema) {}
export class AddNonWorkingDateBodyDto extends createZodDto(addNonWorkingDateBodySchema) {}
export class RenameNonWorkingDateBodyDto extends createZodDto(renameNonWorkingDateBodySchema) {}
export class NonWorkingDateResponseDto extends createZodDto(successEnvelopeSchema(nonWorkingDateSchema)) {}
export class NonWorkingDateListResponseDto extends createZodDto(successEnvelopeSchema(nonWorkingDateListSchema)) {}
