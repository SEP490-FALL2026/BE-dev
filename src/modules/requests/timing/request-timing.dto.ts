import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { z } from 'zod';
import { businessDate, responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';

export const timingParamSchema = z.strictObject({ id: z.uuid() });

const MAX_WINDOW_DAYS = 366;
const DAY_MS = 86_400_000;

export const timingSummaryQuerySchema = z
  .strictObject({
    from: businessDate,
    to: businessDate,
    departmentId: z.uuid().optional(),
  })
  .superRefine((query, context) => {
    const diffDays = Math.round(
      (Date.parse(`${query.to}T00:00:00.000Z`) - Date.parse(`${query.from}T00:00:00.000Z`)) / DAY_MS,
    );
    if (diffDays < 0) {
      context.addIssue({ code: 'custom', path: ['from'], message: 'from must not be later than to.' });
    } else if (diffDays > MAX_WINDOW_DAYS) {
      context.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'The summary window cannot exceed 366 days.',
      });
    }
  });

const segmentSchema = z.strictObject({
  startedAt: z.iso.datetime(),
  /** Null while the segment is still open. */
  endedAt: z.iso.datetime().nullable(),
  seconds: z.number().int().nonnegative().nullable(),
});

/** The kinds of segment, one property each: a segment the request never had is null. */
const segmentsSchema = z.strictObject({
  NEED: segmentSchema.nullable(),
  IT_ASSESSMENT: segmentSchema.nullable(),
  QUEUE_WAIT: segmentSchema.nullable(),
  SPEND_DECISION: segmentSchema.nullable(),
  GRANT: segmentSchema.nullable(),
});

/**
 * The time a request took: when it was sent, when the last approval was given, when the grant was completed, and the seconds
 * between them, with where it waited for each step (the latest segment of each of six kinds, a property each, not a list). There is no amount and no figure of a
 * budget in it, and none of the time Finance spends after the approval.
 */
export const requestTimingsSchema = z.strictObject({
  requestId: z.uuid(),
  submittedAt: z.iso.datetime(),
  approvedAt: z.iso.datetime().nullable(),
  grantCompletedAt: z.iso.datetime().nullable(),
  approvalSeconds: z.number().int().nonnegative().nullable(),
  grantSeconds: z.number().int().nonnegative().nullable(),
  totalSeconds: z.number().int().nonnegative().nullable(),
  /** Whether the request counts in the indicator of the time to grant: only when the task of the grant was completed. */
  countedInKpi: z.boolean(),
  segments: segmentsSchema,
});

const segmentSummarySchema = z.strictObject({
  count: z.number().int().nonnegative(),
  medianSeconds: z.number().nonnegative().nullable(),
});

export const requestTimingSummarySchema = z.strictObject({
  window: z.strictObject({
    from: responseBusinessDate,
    to: responseBusinessDate,
  }),
  counted: z.number().int().nonnegative(),
  medianTotalSeconds: z.number().nonnegative().nullable(),
  medianApprovalSeconds: z.number().nonnegative().nullable(),
  medianGrantSeconds: z.number().nonnegative().nullable(),
  segments: z.strictObject({
    NEED: segmentSummarySchema,
    IT_ASSESSMENT: segmentSummarySchema,
    QUEUE_WAIT: segmentSummarySchema,
    SPEND_DECISION: segmentSummarySchema,
    GRANT: segmentSummarySchema,
  }),
  excludedHeadWaitSeconds: z.number().int().nonnegative(),
  unclosedWaits: z.number().int().nonnegative(),
  requesterBecameHeadSteps: z.number().int().nonnegative(),
  renewals: z.strictObject({
    count: z.number().int().nonnegative(),
    medianApprovalSeconds: z.number().nonnegative().nullable(),
  }),
});

export class TimingParamDto extends createZodDto(timingParamSchema) {}
export class TimingSummaryQueryDto extends createZodDto(timingSummaryQuerySchema) {}
export class RequestTimingsResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ timings: requestTimingsSchema })),
) {}
export class RequestTimingSummaryResponseDto extends createZodDto(successEnvelopeSchema(requestTimingSummarySchema)) {}

export type RequestTimingsWire = z.infer<typeof requestTimingsSchema>;
