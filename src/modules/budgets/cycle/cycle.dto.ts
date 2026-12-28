import { z } from 'zod';
import { ceilingDocumentCheckSchema } from './ceiling-document-check.json';
import { CEILING_DOCUMENT_WARNINGS_MAX, CEILING_DOCUMENT_WARNING_CODES } from './ceiling-document.policy';
import { businessDate, responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';

/** An amount Finance types: in the reporting currency of the organization, which the client never names. */
const amountInput = z.strictObject({ amount: z.string().max(40) });
const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
const year = z.number().int().min(2000).max(2999);

export const createCycleBodySchema = z.strictObject({
  year,
  submissionDeadline: businessDate,
  decisionDeadline: businessDate,
  annualCeiling: amountInput.meta({ description: 'The annual ceiling of the software budget.' }),
  sharedPoolReserve: amountInput.meta({
    description: 'The reserve of the shared pool, kept out of what the departments share; zero is a value.',
  }),
  priorities: z.string().trim().min(1).max(2000).optional(),
});

export const updateCycleBodySchema = z.strictObject({
  submissionDeadline: businessDate.optional(),
  decisionDeadline: businessDate.optional(),
  priorities: z.string().trim().min(1).max(2000).nullable().optional(),
  annualCeiling: amountInput.optional(),
  sharedPoolReserve: amountInput.optional(),
  reason: z.string().trim().min(1).max(1000).optional().meta({
    description:
      'Needed for reserve edits after lock, and while open when the submission deadline moves or the annual ceiling or reserve changes; kept with the figures before and after.',
  }),
});

export const cycleYearParamSchema = z.strictObject({ year: z.coerce.number().int().min(2000).max(2999) });

/** A cycle with its figures: what Finance entered and where it stands. */
export const cycleSchema = z.strictObject({
  year: z.number().int(),
  submissionDeadline: responseBusinessDate.meta({
    description: 'Hạn chót nộp đề xuất (ngày cuối được nộp; kỳ khóa nhận từ ngày hôm sau).',
  }),
  decisionDeadline: responseBusinessDate,
  annualCeiling: moneyView,
  sharedPoolReserve: moneyView.nullable(),
  sharedPoolReserveEffective: z.string().nullable().meta({
    description:
      'The entered reserve plus approved transfers into the pool minus approved transfers out, in the cycle currency; null when no reserve or net transfer exists.',
  }),
  sharedPoolTransferred: z.string().meta({
    description:
      'Net approved pool transfers in the cycle currency. A positive amount has a leading + (into the pool); negative is out; zero is 0. The entered sharedPoolReserve is unchanged.',
  }),
  reserveEditable: z.boolean().meta({
    description:
      'Finance may edit the reserve today: the year has not ended, and while locked at least one active department still has no undetached approved version.',
  }),
  reserveShareWarning: z.boolean().meta({
    description:
      'The entered reserve is strictly above the configured warning percentage of the annual ceiling. This flag alone does not reject saving; the separate cap can reject it.',
  }),
  available: moneyView.meta({
    description:
      'Tổng ngân sách được chia cho các phòng ban cộng lại: Trần trừ dự phòng hiệu lực, không nhỏ hơn 0; không chia sẵn cho từng phòng.',
  }),
  priorities: z.string().nullable(),
  /** `DRAFT` until Finance opens it; `OPEN` through the day of the submission deadline; `LOCKED` after it, for good. */
  status: z.enum(['DRAFT', 'OPEN', 'LOCKED']),
  openedAt: z.iso
    .datetime()
    .nullable()
    .meta({ description: 'Thời điểm Finance mở kỳ — từ đây các phòng bắt đầu nộp đề xuất.' }),
});

/** A cycle in the list: the same without the priorities, which are free text of up to 2,000 characters and are read with the cycle. */
const ceilingDocumentSchema = ceilingDocumentCheckSchema
  .extend({
    warnings: z
      .array(
        z.strictObject({
          code: z.enum(CEILING_DOCUMENT_WARNING_CODES),
          expected: z.string().nullable(),
          actual: z.string().nullable(),
        }),
      )
      .max(CEILING_DOCUMENT_WARNINGS_MAX),
  })
  .nullable();
export const cycleDetailSchema = cycleSchema.extend({ ceilingDocument: ceilingDocumentSchema });
export const cycleSummarySchema = cycleSchema.omit({ priorities: true });

export const listCyclesQuerySchema = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const baselineQuerySchema = z.strictObject({
  departmentId: z.uuid().optional().meta({
    description:
      'Only this department: the head of a department reads the baseline of their own department by naming it.',
  }),
});

const softwareView = z.strictObject({
  subscriptionId: z.uuid(),
  planId: z.uuid().meta({
    description:
      'The plan of the row: a period with several plans has a row for each plan the people of the department hold.',
  }),
  application: z.string().meta({ description: 'The application of the plan of the row.' }),
  plan: z.string(),
  seatsPurchased: z.number().int().nullable().meta({
    description:
      'The seats the line serving the plan has today (the whole shared pool of that plan for K2/K4), or the seats of a period that has no line; null when it has none.',
  }),
  seatsAssigned: z.number().int().meta({
    description:
      'The seats of the plan the people of the department hold, counted the way the warehouse counts them: a seat that starts later is included.',
  }),
  monthlyUnitPrice: moneyView.nullable(),
  monthsRunning: z.number().int().min(0).max(12),
  estimatedAnnualCost: moneyView.nullable().meta({
    description:
      'Seats of the plan assigned to the department × monthly price of the line of the plan × months running; the idle seats are in sharedPoolUnallocated. Null when the price is not known.',
  }),
  suggestRenewal: z.boolean().meta({
    description: 'The term ends within the year, or ends before it and still runs today: a Renew line is suggested.',
  }),
  kpi3: z.number().min(0).nullable().meta({
    description:
      'KPI-3 of the plan, in percent: the seats with activity in the last 30 days over the seats bought, for a plan priced per seat. Null when no usage of the plan was assessed (MF-5).',
  }),
});
const baselineDepartmentView = z.strictObject({
  departmentId: z.uuid(),
  departmentCode: z.string(),
  departmentName: z.string(),
  costCenterId: z.uuid().nullable(),
  spentThisYear: moneyView.meta({
    description:
      'The invoices recorded this year, with the seat-months charged to them, against every Cost Center the department ever had.',
  }),
  carriedOverNextYear: moneyView.meta({
    description:
      'What the Cost Center carries into the year of the cycle: the amount already saved for it by the requests approved so far (a right with an end at what its approval kept, a right with no end at twelve months of its monthly price), the figure the base of its version is filled in with. Zero when it has none, and for a department with no Cost Center.',
  }),
  pendingCarriedOver: moneyView.meta({
    description:
      'Next-year amount of requests still waiting for the spending approver; not part of carriedOverNextYear.',
  }),
  belowCarriedOver: z.boolean().meta({
    description:
      'Flags the newest version when its base plus reserve is below what approved requests carry into the year. False when there is no version. Sending also requires cover for requests waiting for the spending approver. Approval and issuance can proceed with a shortfall.',
  }),
  carriedOverShortfall: moneyView.meta({
    description:
      'What the base and the reserve of that version lack of carriedOverNextYear: zero when they cover it or when there is no version.',
  }),
  noProposalSubmitted: z.boolean().meta({
    description:
      'The submission deadline has passed and the department has no proposal: Finance builds its version from this baseline, flagged for the spending approver.',
  }),
  estimatedAnnualCost: moneyView,
  hasUnknownCost: z.boolean().meta({
    description: 'A subscription its people hold has no price the baseline can use: its cost is left out of the total.',
  }),
  seatsAssigned: z.number().int(),
  softwareTotal: z.number().int().meta({
    description:
      'How many rows there are in all: a row for each (subscription, plan) the people of the department hold.',
  }),
  software: z.array(softwareView).max(50).meta({
    description:
      'The active subscriptions the people of the department hold seats of, a row for each plan of a subscription, by subscription id: at most 50 are listed (the bound of the baseline); softwareTotal says how many rows there are.',
  }),
});
const poolSoftwareView = z.strictObject({
  subscriptionId: z.uuid(),
  planId: z.uuid().meta({ description: 'The plan of the row: a period with several plans has a row for each plan.' }),
  application: z.string().meta({ description: 'The application of the plan of the row.' }),
  plan: z.string(),
  seatsPurchased: z.number().int().meta({
    description:
      'The seats the line serving the plan has today; the seats bought of the period when the period has no line.',
  }),
  seatsAssigned: z
    .number()
    .int()
    .meta({ description: 'The seats of the plan held by anyone, every department together.' }),
  seatsIdle: z
    .number()
    .int()
    .meta({ description: 'Seats of the plan left after personal rights and emergency occupancy.' }),
  seatsEmergency: z.number().int(),
  seatsRoleRight: z.number().int().nonnegative(),
  emergencyAnnualCost: moneyView.nullable().meta({
    description: 'The part of estimatedAnnualCost for emergency seats; null when the price is unknown.',
  }),
  roleRightAnnualCost: moneyView.nullable(),
  monthlyUnitPrice: moneyView.nullable(),
  monthsRunning: z.number().int().min(0).max(12),
  estimatedAnnualCost: moneyView.nullable().meta({
    description:
      '(Idle seats + emergency seats + role rights) × monthly price × months running; null when the price is unknown.',
  }),
});
/** The idle seats of the shared pool (`QĐ-103k`): a line of the company, in no department, that Finance reads to set the pool reserve. */
const sharedPoolLineView = z.strictObject({
  line: z.literal('SHARED_POOL_UNALLOCATED'),
  estimatedAnnualCost: moneyView,
  emergencyAnnualCost: moneyView.meta({ description: 'The known part of estimatedAnnualCost for emergency seats.' }),
  roleRightAnnualCost: moneyView,
  hasUnknownCost: z.boolean(),
  seatsIdle: z.number().int(),
  seatsEmergency: z.number().int(),
  seatsRoleRight: z.number().int().nonnegative(),
  softwareTotal: z.number().int().meta({
    description:
      'How many rows there are in all: a row for each (subscription, plan) with idle, emergency or role-right seats.',
  }),
  software: z.array(poolSoftwareView).max(50).meta({
    description:
      'One row for each (subscription, plan) with idle, emergency or role-right seats, by subscription id: at most 50 are listed; softwareTotal says how many rows there are.',
  }),
});
/** What runs today, department by department, and what it is estimated to cost over the year (`FR-5.15`, `R-I03`). */
export const baselineSchema = z.strictObject({
  basis: z.literal('HOLDER_DEPARTMENT').meta({
    description:
      'A seat held is charged to the department of the person who holds it; the idle seats of the shared pool are in sharedPoolUnallocated.',
  }),
  year: z.number().int(),
  currency: z.string(),
  computedAt: z.iso.datetime(),
  departmentsTotal: z
    .number()
    .int()
    .meta({ description: 'The departments of the year; the first 500 by id are listed.' }),
  departments: z.array(baselineDepartmentView).max(500).meta({
    description:
      'The departments of the year, by id: at most 500 are listed; departmentsTotal says how many there are.',
  }),
  sharedPoolUnallocated: sharedPoolLineView.nullable().meta({
    description:
      'Unallocated — shared pool: the idle seats of the K2/K4 subscriptions, a line of the company in no department. Null when one department is asked for.',
  }),
});

const packageDepartmentView = z.strictObject({
  departmentId: z.uuid(),
  departmentCode: z.string(),
  departmentName: z.string(),
  headStatus: z.enum(['HAS_HEAD', 'HEAD_TO_COME', 'NO_HEAD']).meta({
    description: 'Whether somebody heads the department today, somebody is named to head it later, or nobody is.',
  }),
  baselineAllowed: z.boolean().meta({
    description:
      'Finance may build the first version of the department from the baseline now: the same check as the version of source BASELINE.',
  }),
  baselineRefusal: z
    .enum(['CYCLE_NOT_OPEN', 'DEPARTMENT_NOT_IN_CYCLE', 'BEFORE_DEADLINE', 'HAS_PROPOSAL'])
    .nullable()
    .meta({ description: 'The first thing that stops it, or null when `baselineAllowed`.' }),
  proposal: z
    .strictObject({
      id: z.uuid(),
      total: moneyView.meta({ description: 'The amount the head asked for.' }),
      state: z.enum(['SUBMITTED', 'REVIEWED']),
    })
    .nullable(),
  version: z
    .strictObject({
      id: z.uuid(),
      base: moneyView,
      reserve: moneyView,
      total: moneyView,
      state: z.enum(['SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE', 'APPROVED']),
      origin: z.enum(['PROPOSAL', 'BASELINE_NO_HEAD', 'BASELINE_NO_PROPOSAL', 'ADJUSTMENT']),
    })
    .nullable(),
});
/** The year against its ceiling: what the heads proposed, what the versions add up to, and what is left (`AC-12`, `R-I06`). */
export const packageSchema = z.strictObject({
  year: z.number().int(),
  ceilingDocument: ceilingDocumentSchema,
  annualCeiling: moneyView,
  sharedPoolReserve: moneyView.nullable(),
  available: moneyView.meta({
    description: 'The annual ceiling less the effective shared-pool reserve: what the versions may add up to.',
  }),
  proposalsTotal: moneyView,
  proposalsOverAvailable: z.boolean().meta({
    description: 'The proposals add up to more than `available` (the annual ceiling less the shared-pool reserve).',
  }),
  versionsTotal: moneyView.meta({
    description:
      'The versions counted at the annual check, in the currency of the cycle, whether or not their department is listed below, with the adjustments approved for them (the version of a row keeps its own figures).',
  }),
  versionsAdjustment: moneyView.meta({
    description:
      'Of versionsTotal, what the adjustments approved in the year gave to (positive) or took from (negative) the base of the approved versions; the versions in the rows are as they were approved.',
  }),
  unallocated: moneyView.meta({
    description:
      '`available` less versionsTotal, never below nothing: what is not allocated, which a supplement or a reduction of the annual ceiling may take.',
  }),
  versionsOutsideListed: moneyView.meta({
    description:
      'Of versionsTotal, what belongs to a Cost Center whose department is not listed (a department that stopped).',
  }),
  versionsInOtherCurrency: z
    .number()
    .int()
    .meta({ description: 'Counted versions left out of the sums because they are not in the currency of the cycle.' }),
  overBy: moneyView.meta({ description: 'What the versions are over `available` by; zero when they are not.' }),
  departmentsTotal: z.number().int(),
  departments: z.array(packageDepartmentView).max(500).meta({
    description:
      'The departments of the year, by id: at most 500 are listed; departmentsTotal says how many there are.',
  }),
});

export type BaselineWire = z.infer<typeof baselineSchema>;
export type PackageWire = z.infer<typeof packageSchema>;

const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export type CycleWire = z.infer<typeof cycleSchema>;
export type CycleDetailWire = z.infer<typeof cycleDetailSchema>;
export type CycleSummaryWire = z.infer<typeof cycleSummarySchema>;

export class CreateCycleBodyDto extends createZodDto(createCycleBodySchema) {}
export class UpdateCycleBodyDto extends createZodDto(updateCycleBodySchema) {}
export class CycleYearParamDto extends createZodDto(cycleYearParamSchema) {}
export class CycleResponseDto extends createZodDto(successEnvelopeSchema(cycleSchema)) {}
export class CycleDetailResponseDto extends createZodDto(successEnvelopeSchema(cycleDetailSchema)) {}
export class BaselineQueryDto extends createZodDto(baselineQuerySchema) {}
export class BaselineResponseDto extends createZodDto(successEnvelopeSchema(baselineSchema)) {}
export class PackageResponseDto extends createZodDto(successEnvelopeSchema(packageSchema)) {}
export class ListCyclesQueryDto extends createZodDto(listCyclesQuerySchema) {}
export class CycleListResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(cycleSummarySchema), pagination })),
) {}
export class CycleDeletedResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ year: z.number().int() })),
) {}
