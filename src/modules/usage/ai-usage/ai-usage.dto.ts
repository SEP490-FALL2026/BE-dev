import { z } from 'zod';
import { businessDateSchema, responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { hasInvalidCharacters } from '../../licensing/public/account-identifier.policy';
import { aiToolKeySchema } from '../allowlist/allowlist.dto';

const instant = z.iso.datetime({ offset: true });

const aiUsageAccount = z.strictObject({
  ref: z.string().regex(/^[0-9a-f]{64}$/),
  email: z
    .email()
    .max(254)
    .refine((value) => !hasInvalidCharacters(value), 'email must not contain spaces or invisible characters')
    .nullable(),
  responses: z.number().int().min(0).max(1_000_000),
  totalTokens: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});

const aiUsageTool = z
  .strictObject({
    tool: aiToolKeySchema,
    coverage: z.enum(['COVERED', 'PARTIAL', 'NOT_OBSERVABLE']),
    responses: z.number().int().min(0).max(1_000_000),
    totalTokens: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    accounts: z
      .array(aiUsageAccount)
      .max(20)
      .refine((items) => new Set(items.map((item) => item.ref)).size === items.length, 'ref must not repeat')
      .optional(),
  })
  .refine(
    (tool) => !tool.accounts || tool.accounts.reduce((sum, item) => sum + item.responses, 0) <= tool.responses,
    'account responses must not exceed tool responses',
  )
  .refine(
    (tool) => !tool.accounts || tool.accounts.reduce((sum, item) => sum + item.totalTokens, 0) <= tool.totalTokens,
    'account totalTokens must not exceed tool totalTokens',
  )
  .refine(
    (tool) => tool.coverage !== 'NOT_OBSERVABLE' || !tool.accounts || tool.accounts.length === 0,
    'NOT_OBSERVABLE tools must not carry account entries',
  );

const aiUsageDay = z.strictObject({
  date: businessDateSchema('date must be a date'),
  tools: z
    .array(aiUsageTool)
    .min(1)
    .max(10)
    .refine((items) => new Set(items.map((item) => item.tool)).size === items.length, 'tool must not repeat')
    .meta({
      description:
        'One entry for each tool seen that day; a tool left out is not counted and an earlier count of it stays.',
      uniqueItems: true,
    }),
});

export const aiUsageBatchBodySchema = z.strictObject({
  generatedAt: instant.meta({
    description: 'When the tool built the batch; kept as the latest build instant seen for each day.',
  }),
  acceptFromAt: instant.meta({
    description: 'The acceptFromAt returned by GET /device-session that the tool used to build this batch.',
  }),
  days: z
    .array(aiUsageDay)
    .min(1)
    .max(14)
    .refine((items) => new Set(items.map((item) => item.date)).size === items.length, 'date must not repeat'),
});

const outcome = z.enum(['ACCEPTED', 'UNCHANGED', 'REJECTED']);

export const aiUsageBatchResultSchema = z.strictObject({
  results: z
    .array(
      z.strictObject({
        date: responseBusinessDate,
        outcome,
        reasonCode: z
          .enum(['OUTSIDE_WINDOW', 'NOT_IN_ALLOWLIST', 'FUTURE_GENERATED_AT', 'INVALID_COVERAGE', 'VALUE_OUT_OF_RANGE'])
          .nullable(),
      }),
    )
    .max(14),
});

export const usageListQuerySchema = z
  .strictObject({
    from: businessDateSchema('from must be a date').optional(),
    to: businessDateSchema('to must be a date').optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'from must not be after to',
    path: ['from'],
  });

export const deviceIdParamSchema = z.strictObject({ id: z.uuid() });

const usageAccount = z.strictObject({
  group: z.enum(['OWN', 'COLLEAGUE', 'OTHER', 'UNKNOWN']),
  email: z.string().nullable(),
  responses: z.number().int(),
  totalTokens: z.number().int(),
});

const usageDay = z.strictObject({
  date: responseBusinessDate,
  tool: aiToolKeySchema,
  experimental: z.boolean(),
  coverage: z.enum(['COVERED', 'PARTIAL', 'NOT_OBSERVABLE']),
  responses: z.number().int(),
  totalTokens: z.number().int(),
  active: z.boolean(),
  generatedAt: z.iso.datetime(),
  unattributedResponses: z.number().int().meta({
    description:
      'Highest count of responses received without an account attribution; each figure is an independent maximum across batches, so account counts plus unattributedResponses may exceed responses.',
  }),
  accounts: z.array(usageAccount).meta({
    description:
      'Accounts observed for this tool on this day, ordered by responses descending, email ascending (nulls last). Each figure is an independent maximum across batches and may not sum to responses.',
  }),
});

const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class AiUsageBatchBodyDto extends createZodDto(aiUsageBatchBodySchema) {}
export class AiUsageBatchResponseDto extends createZodDto(successEnvelopeSchema(aiUsageBatchResultSchema)) {}
export class UsageListQueryDto extends createZodDto(usageListQuerySchema) {}
export class DeviceIdParamDto extends createZodDto(deviceIdParamSchema) {}
export class DeviceUsagePageResponseDto extends createZodDto(
  successEnvelopeSchema(
    z.strictObject({
      items: z.array(usageDay.extend({ registrationId: z.uuid() })),
      pagination,
    }),
  ),
) {}
export class MyDeviceUsagePageResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(usageDay), pagination })),
) {}
