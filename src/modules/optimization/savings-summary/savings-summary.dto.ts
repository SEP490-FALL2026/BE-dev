import { z } from 'zod';
import { responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { SAVINGS_BY_APPLICATION_MAX } from './savings-summary.policy';

const nonNegativeMoneyMinor = z.string();

const savingsSummaryQuerySchema = z.strictObject({
  year: z.coerce
    .number()
    .int()
    .min(2020)
    .optional()
    .meta({ description: 'Reporting year (2020 through current business year; defaults to current business year).' }),
});

const potentialSchema = z
  .strictObject({
    amountMinor: nonNegativeMoneyMinor.meta({
      description:
        'Total potential savings (minor units) from open G3/G4 REVIEW and ACTION recommendations today (not filtered by year). Excludes G1, G2, MONITOR, and K4 NEVER.',
    }),
    recommendationCount: z.number().int().nonnegative(),
    unpricedCount: z.number().int().nonnegative().meta({
      description: 'Open G3/G4 REVIEW/ACTION recommendations without a price or in another currency.',
    }),
    earliestOn: responseBusinessDate.nullable().meta({
      description: 'Earliest realisableOn date on or after asOf across priced recommendations, or null.',
    }),
  })
  .meta({
    description:
      'Potential savings today from open G3/G4 REVIEW/ACTION recommendations (not actual spend reduction; never summed with avoided or realised).',
  });

const avoidedSchema = z
  .strictObject({
    amountMinor: nonNegativeMoneyMinor.meta({
      description: 'Total avoided purchase cost (minor units) from shared-pool grants recorded in the requested year.',
    }),
    grantCount: z.number().int().nonnegative().meta({
      description:
        'Number of shared-pool grants in the requested year that have a recorded avoided-cost entry (grants without a commitment have no entry).',
    }),
    unpricedCount: z.number().int().nonnegative().meta({
      description: 'Pool-grant avoided-cost entries in another currency excluded from amountMinor.',
    }),
  })
  .meta({
    description:
      'Avoided spend in the requested year from reusing shared-pool stock (never summed with potential or realised).',
  });

const realisedSchema = z
  .strictObject({
    amountMinor: nonNegativeMoneyMinor.meta({
      description:
        'Actual spend reduction (minor units) in the requested year: confirmed renewal seat reductions plus ended full subscription cancellations. This is the only figure representing actual spend reduction.',
    }),
    renewalCount: z.number().int().nonnegative().meta({
      description: 'Renewal seat-reduction records in the year with realised savings strictly greater than 0.',
    }),
    cancellationCount: z.number().int().nonnegative().meta({
      description:
        'Ended subscription lines (or legacy periods) cancelled as decided whose period ended before asOf and whose next day falls in the requested year.',
    }),
    unpricedCount: z.number().int().nonnegative().meta({
      description: 'Ended cancellations or reductions missing price/term or in another currency.',
    }),
  })
  .meta({
    description:
      'Actual realised spend reduction in the requested year (does not include cancelled K1 personal plans, which are counted separately without monetary conversion).',
  });

const kpi3Schema = z
  .strictObject({
    percent: z.number().min(0).meta({
      description:
        'Active-seat ratio in percent rounded to one decimal; 0 when usage data exists with 0 active seats, and may exceed 100 when active seats from the latest weekly scan exceed next-period purchased seats.',
    }),
    activeSeats: z.number().int().nonnegative(),
    purchasedSeats: z.number().int().positive(),
    assessedOn: responseBusinessDate,
  })
  .nullable()
  .meta({
    description:
      'Latest weekly active-seat ratio across PER_SEAT plans with usage data (not filtered by year); null when no plan has usage data, 0 when usage data exists with no active seats, and percent may exceed 100.',
  });

const applicationSavingsSchema = z.strictObject({
  applicationId: z.uuid(),
  applicationName: z.string(),
  potential: potentialSchema,
  avoided: avoidedSchema,
  realised: realisedSchema,
  reclaimedSeats: z.number().int().nonnegative(),
  cancelledPersonalPlans: z.number().int().nonnegative().meta({
    description:
      'Completed K1 personal-plan revocations in the year (excluding TIME_LIMITED_EXPIRY and PLAN_SWITCH); count only, not converted to money.',
  }),
  kpi3: kpi3Schema,
});

const savingsSummarySchema = z.strictObject({
  asOf: responseBusinessDate,
  year: z.number().int().min(2020),
  currency: z.string().length(3),
  potential: potentialSchema,
  avoided: avoidedSchema,
  realised: realisedSchema,
  reclaimedSeats: z.number().int().nonnegative().meta({
    description: 'Completed K2 revocation tasks in the requested year.',
  }),
  cancelledPersonalPlans: z.number().int().nonnegative().meta({
    description:
      'Completed K1 personal-plan revocations in the requested year (excluding TIME_LIMITED_EXPIRY and PLAN_SWITCH); count only, not converted to money.',
  }),
  kpi3: kpi3Schema,
  byApplication: z.array(applicationSavingsSchema).max(SAVINGS_BY_APPLICATION_MAX).meta({
    description:
      'Per-application breakdown sorted by applicationName (up to 200). Each column matches the top-level definitions; never sums potential, avoided, and realised together.',
  }),
});

export class SavingsSummaryQueryDto extends createZodDto(savingsSummaryQuerySchema) {}
export class SavingsSummaryResponseDto extends createZodDto(successEnvelopeSchema(savingsSummarySchema)) {}
