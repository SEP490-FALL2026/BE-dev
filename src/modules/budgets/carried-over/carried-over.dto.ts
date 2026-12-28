import { z } from 'zod';
import { responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export const carriedOverQuerySchema = z.strictObject({
  costCenterId: z.uuid().meta({ description: 'Cost Center whose carried-over requests are listed (required).' }),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

const carriedOverItemSchema = z.strictObject({
  requestId: z.uuid(),
  applicationName: z.string(),
  planName: z.string().nullable(),
  departmentId: z.uuid(),
  group: z.enum(['APPROVED', 'PENDING_SPEND']),
  amount: moneyView,
  state: z.string(),
});

const carriedOverResponseSchema = successEnvelopeSchema(
  z.strictObject({
    items: z.array(carriedOverItemSchema),
    lateGrantCarries: z.array(
      z.strictObject({
        requestId: z.uuid(),
        employeeId: z.uuid(),
        extraMonths: z.number().int().positive().max(12),
        amount: moneyView,
        grantedOn: responseBusinessDate.nullable(),
      }),
    ),
    pagination,
    totals: z.strictObject({
      approved: moneyView.meta({
        description: 'Sum of APPROVED carried-over rows for this Cost Center; matches carriedOverNextYear.',
      }),
      pendingSpend: moneyView.meta({
        description: 'Sum of PENDING_SPEND carried-over rows for this Cost Center; matches pendingCarriedOver.',
      }),
    }),
  }),
);

export class CarriedOverQueryDto extends createZodDto(carriedOverQuerySchema) {}
export class CarriedOverResponseDto extends createZodDto(carriedOverResponseSchema) {}

export type CarriedOverItemWire = z.infer<typeof carriedOverItemSchema>;
export type CarriedOverPageWire = NonNullable<z.infer<typeof carriedOverResponseSchema>['data']>;
