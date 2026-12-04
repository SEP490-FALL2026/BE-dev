import { z } from 'zod';
import { responseBusinessDate } from '../../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../../infrastructure/http/dto/zod-dto';

const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });

export const reviewFiguresQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2100).meta({ description: 'The fiscal year to read, as YYYY.' }),
  page: z.coerce.number().int().positive().default(1).meta({ description: 'The page of the lines.' }),
  pageSize: z.coerce
    .number()
    .int()
    .positive()
    .max(100)
    .default(50)
    .meta({ description: 'The lines in a page, at most 100.' }),
});

const figureLineSchema = z.strictObject({
  costCenter: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }).nullable(),
  base: moneyView.meta({ description: 'The effective base of the year today.' }),
  reserve: moneyView,
  spent: moneyView.meta({
    description:
      'What the Cost Center spent through the end of the month `asOfMonth`, by the month each invoice or seat-month pays for, the seat-months of the shared pool in it.',
  }),
  committed: moneyView.meta({ description: 'What its commitments still hold.' }),
  pendingSpend: moneyView.meta({ description: 'What its requests that wait for the spend decision would cost.' }),
  remaining: moneyView.meta({
    description:
      'The budget (base and reserve) less what is spent (also what is already recorded for the months after `asOfMonth`, which `spent` does not hold), held and waiting; negative when it is over.',
  }),
  forecast: moneyView.meta({
    description:
      'The forecast of the end of the year, worked out as in a review. For the running year it is the floor of what a transfer may take from the Cost Center.',
  }),
  pacePercent: z.string().nullable().meta({
    description:
      'The spent through the end of `asOfMonth` over the base of the months gone, in percent with two decimals ("112.50"), rounded up; null when the Cost Center has no base.',
  }),
  light: z.enum(['GREEN', 'YELLOW', 'RED', 'UNDER']).meta({
    description:
      'The light of the Cost Center now: RED when the forecast is above the base and the reserve; YELLOW when it is above the base or the pace is above 110 % of the schedule; UNDER from June when the forecast is under 70 % of the base; GREEN otherwise. It only warns: it blocks no request.',
  }),
});

const figuresSchema = z.strictObject({
  year: z.number().int(),
  asOfMonth: z.number().int().min(1).max(12).meta({
    description:
      'The month the figures are worked out to: the month before this one in the running year (1 in January), 1 for a year after it, 12 for a year that has passed.',
  }),
  asOf: responseBusinessDate.meta({ description: 'The day the figures were worked out: the day of the call.' }),
  currency: z.string(),
  items: z.array(figureLineSchema).meta({
    description:
      'A page of the Cost Centers with an effective budget of the year, the ones that need the eye first: red, yellow, under, then green. Empty when the year has no budget, or none is in the scope of the caller.',
  }),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export class ReviewFiguresQueryDto extends createZodDto(reviewFiguresQuerySchema) {}
export class ReviewFiguresResponseDto extends createZodDto(successEnvelopeSchema(figuresSchema)) {}

export type ReviewFiguresView = z.infer<typeof figuresSchema>;
