import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

const subjectKindSchema = z.enum(['SUBSCRIPTION', 'REQUEST', 'LICENSE_LOT']);
const taskStateSchema = z.enum(['OPEN', 'DONE']);
const closedReasonSchema = z.enum(['INVOICED', 'ENDED']);

export const invoiceTaskListQuerySchema = z.strictObject({
  state: taskStateSchema.optional().meta({ description: 'Filter by task state (OPEN or DONE).' }),
  overdue: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional()
    .meta({ description: 'When true, returns only OPEN tasks past their due date.' }),
  source: subjectKindSchema
    .optional()
    .meta({ description: 'Filter by task source (SUBSCRIPTION, REQUEST, or LICENSE_LOT).' }),
  page: z.coerce.number().int().positive().default(1).meta({ description: '1-based page number.' }),
  pageSize: z.coerce.number().int().positive().max(100).default(20).meta({ description: 'Items per page (max 100).' }),
});

export const invoiceTaskIdParamSchema = z.strictObject({
  id: z.uuid().meta({ description: 'Invoice task id.' }),
});

const invoiceTaskSubjectSchema = z.strictObject({
  kind: subjectKindSchema,
  id: z.uuid(),
  planId: z.uuid().nullable(),
  planName: z.string().nullable(),
  applicationName: z.string().nullable(),
  logoUrl: z.string().nullable(),
});

const invoiceTaskAssigneeSchema = z.strictObject({
  employeeId: z.uuid(),
  fullName: z.string(),
});

const invoiceTaskSubmitLinkSchema = z.strictObject({
  subscriptionId: z.uuid().optional(),
  requestId: z.uuid().optional(),
  licenseLotId: z.uuid().optional(),
});

const serviceMonthSchema = z
  .string()
  .refine((value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value), { message: 'Must be a month as YYYY-MM.' })
  .meta({ description: 'A calendar month as YYYY-MM.' });

const invoiceTaskSubmitHintSchema = z.strictObject({
  link: invoiceTaskSubmitLinkSchema,
  servicePeriodMonth: serviceMonthSchema,
});

export const invoiceTaskItemSchema = z.strictObject({
  id: z.uuid(),
  source: subjectKindSchema,
  subject: invoiceTaskSubjectSchema,
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  servicePeriodMonth: serviceMonthSchema,
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  overdue: z.boolean(),
  state: taskStateSchema,
  closedReason: closedReasonSchema.nullable(),
  closedAt: z.string().nullable(),
  assignee: invoiceTaskAssigneeSchema.nullable(),
  submitHint: invoiceTaskSubmitHintSchema,
});

export const invoiceTaskDetailSchema = invoiceTaskItemSchema.extend({
  createdAt: z.string(),
});

const paginationSchema = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class InvoiceTaskListQueryDto extends createZodDto(invoiceTaskListQuerySchema) {}
export class InvoiceTaskIdParamDto extends createZodDto(invoiceTaskIdParamSchema) {}
export class InvoiceTaskResponseDto extends createZodDto(successEnvelopeSchema(invoiceTaskDetailSchema)) {}
export class InvoiceTaskListResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(invoiceTaskItemSchema),
      pagination: paginationSchema,
    }),
  ),
) {}
