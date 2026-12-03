import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

const date = z.string().meta({ format: 'date' });
const instant = z.string().meta({ format: 'date-time' });
const stateSchema = z.enum(['OPEN', 'DONE']);
const outcomeSchema = z.enum(['REASSIGN', 'REDUCE_AT_NEXT_ADJUSTMENT']);
const person = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });

export const stockIdleTaskQuerySchema = z.strictObject({
  state: stateSchema.optional(),
  month: z
    .string()
    // A check, not a `pattern` of the contract: the contract keeps the short list of business patterns.
    .refine((value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value), 'A month is written YYYY-MM.')
    .optional()
    .meta({ description: 'Only the tasks of this month, as YYYY-MM.' }),
  mine: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional()
    .meta({ description: 'Only the tasks given to the caller.' }),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const stockIdleTaskIdParamSchema = z.strictObject({ id: z.uuid() });

export const stockIdleTaskOutcomeBodySchema = z.strictObject({
  outcome: outcomeSchema.meta({
    description:
      'REASSIGN: the free seats go to someone. REDUCE_AT_NEXT_ADJUSTMENT: fewer are bought at the next point of adjustment. Only recorded: nothing is granted or reduced by it.',
  }),
  note: z.string().trim().min(1).max(1000),
});

const stockIdleTaskSchema = z.strictObject({
  id: z.uuid(),
  subject: z.strictObject({
    kind: z.enum(['SUBSCRIPTION', 'LICENSE_LOT']),
    id: z.uuid(),
    applicationName: z.string().nullable(),
    planName: z.string().nullable(),
  }),
  month: z.string().meta({ description: 'The month whose idle cost opened the task, as YYYY-MM.' }),
  ratioPercent: z.string(),
  assignee: person.nullable(),
  dueOn: date,
  overdue: z.boolean().meta({ description: 'Open and past its due day.' }),
  state: stateSchema,
  outcome: outcomeSchema.nullable(),
  note: z.string().nullable(),
  doneBy: person.nullable(),
  doneAt: instant.nullable(),
  createdAt: instant,
});

const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class StockIdleTaskQueryDto extends createZodDto(stockIdleTaskQuerySchema) {}
export class StockIdleTaskIdParamDto extends createZodDto(stockIdleTaskIdParamSchema) {}
export class StockIdleTaskOutcomeBodyDto extends createZodDto(stockIdleTaskOutcomeBodySchema) {}
export class StockIdleTaskResponseDto extends createZodDto(successEnvelopeSchema(stockIdleTaskSchema)) {}
export class StockIdleTaskListResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(stockIdleTaskSchema), pagination })),
) {}

export type StockIdleTaskWire = z.infer<typeof stockIdleTaskSchema>;
export type StockIdleTaskQueryInput = z.infer<typeof stockIdleTaskQuerySchema>;
export type StockIdleTaskOutcomeInput = z.infer<typeof stockIdleTaskOutcomeBodySchema>;
