import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

/** How many ends of seats a row names at most: the latest ones, never more than the seats free. */
export const MAX_VACATED_SOURCES = 100;

const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
const date = z.string().meta({ format: 'date' });

export const stockReviewQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2100).meta({ description: 'The year of the month, as YYYY.' }),
  month: z.coerce.number().int().min(1).max(12).meta({ description: 'The month, 1 to 12; it has to be over.' }),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

const stockReviewItemSchema = z.strictObject({
  subject: z.strictObject({
    kind: z.enum(['SUBSCRIPTION', 'LICENSE_LOT']),
    id: z.uuid(),
    applicationName: z.string().nullable(),
    planName: z.string().nullable(),
  }),
  responsibleItAdmin: z
    .strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() })
    .nullable(),
  vacantSeats: z.number().int().nonnegative().meta({
    description:
      'Seats (of a subscription, over every line) or license keys (of a lot) free on the last day of the month.',
  }),
  vendorMinimumSeats: z.number().int().nonnegative().nullable().meta({
    description: 'The vendor minimums of the lines together; empty when no line has one, and for a lot.',
  }),
  vacantDays: z.number().int().nonnegative().nullable().meta({
    description:
      'Days in a row up to the last day of the month with at least one seat free beyond the vendor minimum (within the month only, for reading); empty for a lot.',
  }),
  idleCost: moneyView.nullable().meta({
    description:
      'What the idle seats cost in the month (a subscription), or the free keys times the price of a license (a lot); empty when the price or the seats bought are not known.',
  }),
  paid: moneyView.nullable().meta({ description: 'What the seats paid for cost in the month; empty for a lot.' }),
  ratioPercent: z.string().nullable().meta({
    description:
      'The share of the cost that is idle beyond the vendor minimum; for a lot the lot rule, only when its invoice falls in the month, else empty.',
  }),
  exceedsIdleRatio: z
    .boolean()
    .meta({ description: 'Whether that share is over 10 percent: such a row opens a task for the IT Admin.' }),
  labels: z
    .strictObject({
      missedAdjustment: moneyView,
      reducible: moneyView,
      lockedUntil: z.record(z.string(), moneyView),
    })
    .nullable()
    .meta({ description: 'The idle cost of a subscription by adjustment-window label; empty for a lot.' }),
  nextAdjustmentOn: date.nullable().meta({
    description:
      'The deadline of the point of adjustment of the period the subscription runs in today; empty with none, and for a lot.',
  }),
  vacatedFrom: z
    .array(
      z.strictObject({
        assignmentId: z.uuid(),
        departmentId: z.uuid().nullable(),
        departmentName: z.string().nullable(),
        endedOn: date.meta({ description: 'The first day the seat was no longer held.' }),
      }),
    )
    .max(MAX_VACATED_SOURCES)
    .meta({
      description:
        'The departments the free seats came from: seats that ended within the vacant days (the whole month when there is none), latest first, at most the free seats. The department is the one of the latest seat-month of the right; no name of a person.',
    }),
  task: z
    .strictObject({ id: z.uuid(), state: z.enum(['OPEN', 'DONE']), dueOn: date })
    .nullable()
    .meta({ description: 'The stock task of the subject that is open, else the one of the month; empty when none.' }),
});

const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class StockReviewQueryDto extends createZodDto(stockReviewQuerySchema) {}
export class StockReviewListResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(stockReviewItemSchema), pagination })),
) {}

export type StockReviewItemWire = z.infer<typeof stockReviewItemSchema>;
