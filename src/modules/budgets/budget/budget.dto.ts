import { checklistBodySchema } from '../../policies/public/policy-checklist.types';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { z } from 'zod';
import { responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { REASON_MAX } from './budget.policy';

const text = (max: number) => z.string().trim().min(1).max(max);
/** An amount a person gives: always in the reporting currency, which the system knows (`QĐ-98`). */
const money = z.strictObject({ amount: z.string().max(40) });
const moneyView = z.strictObject({ amount: z.string(), currency: z.string() });
const year = z.number().int().min(2000).max(2200);
/** The most files a `BM-10` names: one at least, the form of the template filled in (`QĐ-111ab`). */
export const PROPOSAL_ATTACHMENTS_MAX = 10;

const proposalAttachmentIds = z
  .array(z.uuid())
  .min(1)
  .max(PROPOSAL_ATTACHMENTS_MAX)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'A document is named once.' })
  .meta({
    uniqueItems: true,
    description:
      'The files of the proposal (the template of BM-10 filled in, and anything that explains it), uploaded first: one to ten.',
  });
/** The system reads the lines of the BM-10 file and checks them against the requested amount. */
const proposalFigures = {
  requestedAmount: money.meta({
    description: 'The amount the head asks for the whole year, in the reporting currency.',
  }),
  note: text(REASON_MAX).optional().meta({ description: 'What the head says beside the amount, if anything.' }),
  attachmentIds: proposalAttachmentIds,
  formAttachmentId: z.uuid().meta({ description: 'The BM-10 workbook, which must be included in attachmentIds.' }),
};

export function requireFormInAttachments(
  body: { formAttachmentId: string; attachmentIds: string[] },
  ctx: z.RefinementCtx,
): void {
  if (!body.attachmentIds.some((id) => id.toLowerCase() === body.formAttachmentId.toLowerCase())) {
    ctx.addIssue({
      code: 'custom',
      path: ['formAttachmentId'],
      message: 'The form must be included in attachmentIds.',
    });
  }
}

export const proposalBodySchema = z
  .strictObject({
    year,
    costCenterId: z.uuid().optional().meta({
      description:
        'The Cost Center the work is for, when the person answers for more than one that year (a department they head and one that starts on 1 January).',
    }),
    ...proposalFigures,
  })
  .superRefine(requireFormInAttachments);
export const resubmissionBodySchema = z.strictObject(proposalFigures).superRefine(requireFormInAttachments);
export const returnBodySchema = z.strictObject({ reason: text(REASON_MAX) });
/**
 * The decision of the spending approver on a version (`US-06-11`, `QĐ-111ad`): approve it, or return it to Finance with the reason that
 * must go with it; there is no refusal any more. An approval gives no reason. There is no way to change a figure here (`QĐ-82f`).
 */
export const decisionBodySchema = z
  .strictObject({
    decision: z.enum(['APPROVE', 'RETURN']),
    reason: text(REASON_MAX).optional(),
    checklist: checklistBodySchema,
  })
  .superRefine((body, ctx) => {
    if (body.decision === 'APPROVE' && body.reason !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'An approval gives no reason.' });
    }
  })
  .meta({
    description:
      'The checklist of the policy in force at this step, and the decision: APPROVE (no reason; locked while an answer is No) or RETURN to Finance (the reason, or the one the answers No give); REJECT and REQUEST_CHANGES are no longer decisions.',
  });

const versionFigures = {
  base: money.meta({
    description:
      'The base of the year. Left out, it is filled in with what the Cost Center carries into the year (carriedOverNextYear).',
  }),
  reserve: money.meta({
    description:
      'The reserve as an amount. A version made without one has a reserve of 0: the department then has no reserve and a request over its base is blocked (OVER_RESERVE). An edit that leaves it out keeps the reserve.',
  }),
  /** An optional note on the reserve; never required (budget-lite H1). */
  reserveReason: text(REASON_MAX),
};
/** The figures Finance may give when a version is made: all optional, the base filled in with what is carried over. */
const newVersionFigures = {
  base: versionFigures.base.optional(),
  reserve: versionFigures.reserve.optional(),
  reserveReason: versionFigures.reserveReason.optional(),
};
/** A first version from the proposal that waits for Finance (`source` PROPOSAL, the default). */
const proposalVersionBody = z.strictObject({
  source: z.literal('PROPOSAL').optional(),
  proposalId: z.uuid(),
  ...newVersionFigures,
});
/** A first version built from the baseline (`source` BASELINE): the Cost Center and the year, and the figures Finance gives, if any. */
const baselineVersionBody = z.strictObject({
  source: z.literal('BASELINE'),
  costCenterId: z.uuid(),
  year: z.number().int().min(2000).max(2200),
  ...newVersionFigures,
});
/**
 * A first version of a Cost Center and year: from the proposal that waits for Finance (`source` PROPOSAL, the default), or from the
 * baseline when the department has no proposal at the deadline (`source` BASELINE, `QĐ-111bb`). A field of the other source is a 422
 * `unrecognized_keys`.
 */
export const versionBodySchema = z.discriminatedUnion('source', [proposalVersionBody, baselineVersionBody]);
export const versionPatchSchema = z
  .strictObject({
    base: versionFigures.base,
    /** Why the base is changed: required when `base` differs from the one the draft has (`QĐ-100v`). */
    baseReason: text(REASON_MAX),
    reserve: versionFigures.reserve,
    /** `null` takes the note away. */
    reserveReason: versionFigures.reserveReason.nullable(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Give at least one field.' })
  .meta({ minProperties: 1, description: 'Give at least one field.' });

export const pageQuery = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
};
export const proposalListQuerySchema = z.strictObject({
  state: z.enum(['SUBMITTED', 'WITHDRAWN', 'RETURNED', 'REVIEWED', 'CLOSED_FISCAL_YEAR_ENDED']).optional(),
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  ...pageQuery,
});
export const versionListQuerySchema = z.strictObject({
  state: z
    .enum(['DRAFT', 'SENT', 'APPROVED_AWAITING_ISSUE', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'EXPIRED'])
    .optional(),
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  ...pageQuery,
});
export const pageQuerySchema = z.strictObject(pageQuery);
const mineCostCenter = z.uuid().optional().meta({
  description:
    'The Cost Center asked about, when the caller answers for more than one that year (a department they head and one that starts on 1 January).',
});
export const mineQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2200),
  costCenterId: mineCostCenter,
});
export const mineVersionsQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  costCenterId: mineCostCenter,
  ...pageQuery,
});
export const budgetsQuerySchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  ...pageQuery,
});
export const budgetSummaryQuerySchema = z.strictObject({ year: z.coerce.number().int().min(2000).max(2200) });
export const idParamSchema = z.strictObject({ id: z.uuid() });

export const employeeRef = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });
const costCenterRef = z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() });
const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});
export const page = <T extends z.ZodType>(item: T) =>
  successEnvelopeSchema(z.strictObject({ items: z.array(item), pagination }));

export const PROPOSAL_FORM_LINES_MAX = 200;
export const PROPOSAL_FORM_TEXT_MAX = 200;
const formLineText = z.string().max(PROPOSAL_FORM_TEXT_MAX);
const formLineMinor = z
  .string()
  .refine((amount) => /^\d+$/u.test(amount), { message: 'Use a whole number of dong.' })
  .meta({ description: 'Whole dong as a decimal string, without separators.' });
export const proposalFormLineSchema = z.strictObject({
  row: z.number().int().positive().max(PROPOSAL_FORM_LINES_MAX),
  software: formLineText,
  plan: formLineText,
  seats: z.number().int().positive(),
  monthlyPriceMinor: formLineMinor,
  months: z.number().int().min(1).max(12),
  amountMinor: formLineMinor,
  reason: formLineText,
});
export const proposalFormLinesSchema = z.strictObject({
  attachmentId: z.uuid(),
  lines: z.array(proposalFormLineSchema).max(PROPOSAL_FORM_LINES_MAX),
  linesTotalMinor: formLineMinor,
});
export type ProposalFormLine = z.infer<typeof proposalFormLineSchema>;
export type ProposalFormLines = z.infer<typeof proposalFormLinesSchema>;

const proposalSchema = z.strictObject({
  id: z.uuid(),
  costCenter: costCenterRef,
  year: z.number().int(),
  state: z.enum(['SUBMITTED', 'WITHDRAWN', 'RETURNED', 'REVIEWED', 'CLOSED_FISCAL_YEAR_ENDED']),
  previousProposalId: z.uuid().nullable(),
  /** The proposal this one follows, when the version made from that one was refused and the need changed; set by the system. */
  successorOfProposalId: z.uuid().nullable(),
  /** The proposal that follows this one, if any. */
  successorProposalId: z.uuid().nullable(),
  total: moneyView.meta({ description: 'The amount asked for: the same as requestedAmount.' }),
  requestedAmount: moneyView.meta({ description: 'The amount the head asked for the whole year (BM-10).' }),
  formLines: proposalFormLinesSchema.nullable(),
  note: z.string().nullable().meta({ description: 'What the head wrote beside the amount; null when nothing.' }),
  submittedBy: employeeRef.nullable(),
  submittedAt: z.iso.datetime(),
  returned: z.strictObject({ reason: z.string(), by: employeeRef.nullable(), at: z.iso.datetime() }).nullable(),
  withdrawnAt: z.iso.datetime().nullable(),
  /** When a successor was sent, which is when this proposal stopped being the open one. */
  succeededAt: z.iso.datetime().nullable(),
  /** When the year ended on a proposal that was never used and closed it. */
  closedAt: z.iso.datetime().nullable(),
});
/** What a list of proposals shows of each: enough to find it and to see where it stands; the rest is in the proposal itself. */
const proposalSummarySchema = z.strictObject({
  id: z.uuid(),
  costCenter: costCenterRef,
  year: z.number().int(),
  state: z.enum(['SUBMITTED', 'WITHDRAWN', 'RETURNED', 'REVIEWED', 'CLOSED_FISCAL_YEAR_ENDED']),
  previousProposalId: z.uuid().nullable(),
  total: moneyView,
  formTotalMinor: z.string().nullable(),
  formLineCount: z.number().int().nonnegative().max(PROPOSAL_FORM_LINES_MAX).nullable(),
  submittedAt: z.iso.datetime(),
});
/**
 * Where a version stands (`QĐ-97b`: a version is never replaced, so `SUPERSEDED` is not one; the database refuses it).
 * `APPROVED_AWAITING_ISSUE`: the spending approver approved it and it is not a budget in force until Finance issues it.
 */
const versionState = z.enum([
  'DRAFT',
  'SENT',
  'APPROVED_AWAITING_ISSUE',
  'APPROVED',
  'REJECTED',
  'CHANGES_REQUESTED',
  'EXPIRED',
]);
export const versionSchema = z.strictObject({
  id: z.uuid(),
  costCenter: costCenterRef,
  year: z.number().int(),
  number: z.number().int().positive(),
  state: versionState,
  proposalId: z.uuid().nullable(),
  /** The refused version this one follows when it is made again from the same proposal; set by the system. */
  rejectedPredecessorId: z.uuid().nullable(),
  base: moneyView,
  /** Why Finance moved the base, when it did (`QĐ-100v`). */
  baseReason: z.string().nullable(),
  /** Where the version came from: the head's proposal, or the baseline Finance built when nobody headed the department (`QĐ-100h`). */
  origin: z.enum(['PROPOSAL', 'BASELINE_NO_HEAD', 'BASELINE_NO_PROPOSAL', 'ADJUSTMENT']),
  reserve: moneyView,
  /** The share of the base the reserve was made with, kept for the versions written before budget-lite H1; null for every new version. */
  reservePercent: z.number().int().nullable(),
  reserveReason: z.string().nullable(),
  total: moneyView,
  reason: z.string().nullable(),
  carriedOverNextYear: moneyView.meta({
    description:
      'What the Cost Center carries into the year of the version: the amount the requests approved so far already saved for it (zero until the requests context tells it).',
  }),
  pendingCarriedOver: moneyView.meta({
    description:
      'Next-year amount of requests still waiting for the spending approver; not part of carriedOverNextYear.',
  }),
  belowCarriedOver: z.boolean().meta({
    description:
      'Flags a version whose base plus reserve is below what approved requests carry into the year. Sending requires that total to also cover requests waiting for the spending approver. Approval and issuance can proceed with a shortfall.',
  }),
  carriedOverShortfall: moneyView.meta({
    description:
      'What the base and the reserve lack of carriedOverNextYear: zero when they cover it, the amount to tell with the red flag when they do not.',
  }),
  noProposalSubmitted: z.boolean().meta({
    description: 'Finance built the version from the baseline because the department had no proposal at the deadline.',
  }),
  /** Set while the version was sent and nobody who works holds the role of the spending approver: nobody else decides it (`QĐ-93d`(1)). */
  waitingReason: z.enum(['NO_SPENDING_APPROVER']).nullable(),
  /** The latest decision of the spending approver on it. */
  decision: z
    .strictObject({
      decision: z.enum(['APPROVED', 'REJECTED', 'CHANGES_REQUESTED']),
      by: employeeRef.nullable(),
      reason: z.string().nullable(),
      at: z.iso.datetime(),
    })
    .nullable(),
  createdBy: employeeRef.nullable(),
  createdAt: z.iso.datetime(),
  sentAt: z.iso.datetime().nullable(),
  /** When the draft was detached from the proposal that was withdrawn or given back: it stays a draft and is neither changed nor sent. */
  detachedAt: z.iso.datetime().nullable(),
  /** The year ended on this version before it ever became current. */
  neverCurrent: z.boolean(),
  /** When the year ended on the version: the current one stays as the reference budget of the year. */
  expiredAt: z.iso.datetime().nullable(),
});
/** What a list of versions shows of each: where it stands and its total; the figures and the reason are in the version. */
const versionSummarySchema = z.strictObject({
  id: z.uuid(),
  costCenter: costCenterRef,
  year: z.number().int(),
  number: z.number().int().positive(),
  state: versionState,
  total: moneyView,
  createdAt: z.iso.datetime(),
  sentAt: z.iso.datetime().nullable(),
});
/** The budget as it is read: the base of the approved version with the adjustments approved for it, the reserve as it is (`QĐ-111bh`). */
const effectiveBudgetSchema = z.strictObject({
  base: moneyView.meta({
    description:
      'The base of the approved version plus the adjustments approved for the year (what was received less what was given).',
  }),
  reserve: moneyView.meta({ description: 'The reserve of the approved version; an adjustment never changes it.' }),
  total: moneyView.meta({
    description: 'The effective base and the reserve together: what a request is checked against.',
  }),
  adjustment: moneyView.meta({
    description:
      'What the approved adjustments added to the base of the version; negative when more was given than received.',
  }),
});
const budgetNumbersSchema = {
  base: moneyView.nullable().meta({
    description:
      'The base of the approved version, before the adjustments (the base with them is effectiveBudget.base; the check of a request names that one `base`).',
  }),
  reserve: moneyView.nullable(),
  total: moneyView
    .nullable()
    .meta({ description: 'The base and the reserve of the approved version, before the adjustments.' }),
  effectiveBudget: effectiveBudgetSchema.nullable().meta({
    description: 'Null when the Cost Center has no budget of the year. What is left below is worked out on this.',
  }),
  committed: moneyView,
  spent: moneyView,
  pendingSpend: moneyView,
  runningUncommitted: moneyView,
  remainingBase: moneyView.nullable(),
  remainingWithReserve: moneyView.nullable(),
  overBudget: z.boolean(),
};
/** The head reads their own figures and the state of the cycle of the year, without company totals. */
const mineSchema = z.strictObject({
  costCenter: costCenterRef,
  year: z.number().int(),
  status: z.enum(['ACTIVE', 'NO_ACTIVE_BUDGET']),
  ...budgetNumbersSchema,
  cycle: z
    .strictObject({
      submissionDeadline: responseBusinessDate,
      decisionDeadline: responseBusinessDate,
      status: z.enum(['DRAFT', 'OPEN', 'LOCKED']),
    })
    .nullable(),
  version: z.strictObject({ id: z.uuid(), number: z.number().int().positive() }).nullable(),
  /** The refusal of the spending approver when the latest version of the year was refused: the head reads why. */
  latestRefusal: z.strictObject({ reason: z.string(), at: z.iso.datetime() }).nullable(),
  proposal: z.strictObject({ id: z.uuid(), state: z.string(), total: moneyView }).nullable(),
});
const tableRowSchema = z.strictObject({
  costCenter: costCenterRef,
  year: z.number().int(),
  status: z.enum(['ACTIVE', 'NO_BUDGET']),
  versionId: z.uuid().nullable(),
  number: z.number().int().positive().nullable(),
  ...budgetNumbersSchema,
  remaining: moneyView.nullable(),
  overCommitted: z.boolean(),
  noPriceRightCount: z.number().int().nonnegative().meta({
    description:
      'Direct-license rights in force without an associated request or plan reference price, excluded from running uncommitted cost.',
  }),
  priorPeriodAdjustment: moneyView.meta({
    description: 'Invoices of the commitment year recorded on or after local midnight on 1 January of the next year.',
  }),
});
const summaryTotalSchema = z.strictObject({
  currency: z.string(),
  base: moneyView,
  reserve: moneyView,
  total: moneyView,
  effectiveBudget: effectiveBudgetSchema,
  committed: moneyView,
  spent: moneyView,
  remaining: moneyView,
  pendingSpend: moneyView,
  runningUncommitted: moneyView,
  remainingBase: moneyView,
  remainingWithReserve: moneyView,
  costCenterCount: z.number().int().nonnegative(),
  /** The Cost Centers whose budget is less than what is held and spent against it. */
  overBudgetCount: z.number().int().nonnegative(),
  noPriceRightCount: z.number().int().nonnegative().meta({
    description:
      'Direct-license rights in force without an associated request or plan reference price, excluded from running uncommitted cost.',
  }),
});
const sharedPoolLinesSummarySchema = z.strictObject({
  idleCost: moneyView,
  roleRight: moneyView,
  roleRightForecast: moneyView.meta({
    description: 'Projected cost of current role rights from the current month through year-end.',
  }),
  unplaced: moneyView,
  emergencySeat: moneyView,
  invoiceVariance: moneyView,
  invoiceVarianceInReview: moneyView,
  deviceLotPurchases: moneyView,
  replacementKeys: moneyView,
  total: moneyView,
  reserve: moneyView.nullable(),
  overReserve: z.boolean().nullable(),
});
/** The company-wide figures of a year, added up for each currency: Cost Centers of two currencies are never added together. */
const budgetSummarySchema = z.strictObject({
  year: z.number().int(),
  annualCeiling: moneyView.nullable(),
  sharedPoolReserve: moneyView.nullable(),
  /** Keyed by currency code, empty when no Cost Center has a current budget for the year. */
  totals: z.record(z.string(), summaryTotalSchema),
  /** When the last invoice was recorded, which is when the spent figure was last brought up to date; null when none was. */
  lastInvoiceRecordedAt: z.iso.datetime().nullable(),
  /** What the year cost the company: every invoice of the year, those of the shared pool included, whatever they are booked to (`MG-03`). Null when the year has no cycle currency to say it in. */
  companySpent: moneyView.nullable(),
  spendTimingDifference: moneyView.nullable().meta({
    description:
      'Company spend less Cost Center spend, seat-months without a Cost Center and shared-pool lines. Positive for prepaid annual subscriptions spanning years; negative when Finance confirms a December invoice in the following year. Null when figures are unavailable or the summary has multiple currencies.',
  }),
  /** Total shared-pool line for ended months of the year; counts against the cycle pool reserve. */
  sharedPoolUnallocated: moneyView.nullable(),
  /** Whether the line of the pool is more than the pool reserve of the cycle (Finance is warned); null when the cycle sets no reserve. */
  sharedPoolOverReserve: z.boolean().nullable(),
  /** Breakdown of the shared-pool line for ended months of the year against the cycle reserve; null when no cycle exists. */
  sharedPoolLines: sharedPoolLinesSummarySchema.nullable(),
  /** The line "not allocated to a Cost Center": the seat-months of the year that fell to a department with no Cost Center yet (`SM1-05`); in no Cost Center and not in the line of the pool. */
  seatMonthsWithoutCostCenter: moneyView.nullable(),
});
export const mineVersionSummarySchema = z.strictObject({
  id: z.uuid(),
  year,
  number: z.number().int().positive(),
  state: z.enum(['SENT', 'APPROVED_AWAITING_ISSUE', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'EXPIRED']),
  sentAt: z.iso.datetime(),
  base: moneyView.meta({
    description: 'The base Finance set in the version, in the currency of the version.',
  }),
  reserve: moneyView.meta({ description: 'The reserve on top of the base.' }),
  total: moneyView.meta({ description: 'Base plus reserve.' }),
});

export class BudgetProposalBodyDto extends createZodDto(proposalBodySchema) {}
export class ResubmissionBodyDto extends createZodDto(resubmissionBodySchema) {}
export class BudgetProposalReturnBodyDto extends createZodDto(returnBodySchema) {}
export class DecisionBodyDto extends createZodDto(decisionBodySchema) {}
/** A union is not a class to extend: the value makes the DTO of the route and the same name is the type of what it validates. */
export const VersionBodyDto = Object.defineProperty(createZodDto(versionBodySchema), 'name', {
  value: 'VersionBodyDto',
});
export type VersionBodyDto = z.infer<typeof versionBodySchema>;
export class VersionPatchDto extends createZodDto(versionPatchSchema) {}
export class ProposalListQueryDto extends createZodDto(proposalListQuerySchema) {}
export class VersionListQueryDto extends createZodDto(versionListQuerySchema) {}
export class PageQueryDto extends createZodDto(pageQuerySchema) {}
export class MineQueryDto extends createZodDto(mineQuerySchema) {}
export class MineVersionsQueryDto extends createZodDto(mineVersionsQuerySchema) {}
export class BudgetsQueryDto extends createZodDto(budgetsQuerySchema) {}
export class BudgetSummaryQueryDto extends createZodDto(budgetSummaryQuerySchema) {}
export class IdParamDto extends createZodDto(idParamSchema) {}

export class ProposalResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ proposal: proposalSchema })),
) {}
export class ProposalPageResponseDto extends createZodDto(page(proposalSummarySchema)) {}
export class VersionResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ version: versionSchema })),
) {}
export class VersionPageResponseDto extends createZodDto(page(versionSummarySchema)) {}
export class MineResponseDto extends createZodDto(successEnvelopeSchema(z.strictObject({ budget: mineSchema }))) {}
export class MineVersionPageResponseDto extends createZodDto(page(mineVersionSummarySchema)) {}
export class BudgetTablePageResponseDto extends createZodDto(page(tableRowSchema)) {}
export class BudgetSummaryResponseDto extends createZodDto(successEnvelopeSchema(budgetSummarySchema)) {}

export type ProposalWire = z.infer<typeof proposalSchema>;
export type ProposalSummaryWire = z.infer<typeof proposalSummarySchema>;
export type VersionSummaryWire = z.infer<typeof versionSummarySchema>;
export type VersionWire = z.infer<typeof versionSchema>;
export type MineWire = z.infer<typeof mineSchema>;
export type MineVersionSummaryWire = z.infer<typeof mineVersionSummarySchema>;
export type TableRowWire = z.infer<typeof tableRowSchema>;
export type BudgetSummaryWire = z.infer<typeof budgetSummarySchema>;
