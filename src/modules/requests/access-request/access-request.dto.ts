import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { z } from 'zod';
import { responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { READABLE_CANCEL_CAUSES } from './group-request.types';
import { checklistBodySchema } from '../../policies/public/policy-checklist.types';
import { LIMIT_EXEMPTIONS, MAX_CROSS_CHECK_CANDIDATES } from './access-request.types';
import { NO_PROFILE_NULL, NO_PROFILE_ZERO } from '../../../infrastructure/http/dto/no-tax-profile-docs';

/**
 * Why a request was left out of the limits (`QĐ-110q`: `TRANSFER_GRACE`, the person asked again in the grace of a transfer for software they hold: left out of
 * the count of GH-2, not of the duplicate of GH-1 (an open request of the same plan still refuses it); `QĐ-108c`: `ROLE_ENDED`: left out of GH-1 and GH-2).
 */
export const limitExemptionSchema = z.enum(LIMIT_EXEMPTIONS);

/** The longest note of a reason or a label a request keeps; the DTO bounds the request with them. */
export const REASON_MAX_LENGTH = 1000;

/** The longest reply note a requester or head attaches when returning or resubmitting a request. */
export const REPLY_NOTE_MAX_LENGTH = 1000;

/**
 * The time of use, in whole months (`QĐ-111i`, `FR-2.8`): a plan bought by the month (`K1`) needs it, 1 to 12; a plan of seats (`K2`) or
 * internal software (`K5`) takes 1 to 12, or null for a right with no end (_Dùng lâu dài_), which a contractor, a freelancer or an intern
 * never gets; a plan bought once (`K4`) takes none. The rule of the kind of plan is judged when the request is sent or looked at.
 */
export const termMonthsSchema = z.number().int().nullable().meta({
  description:
    'The time of use in whole months (1 to 12); omit for a term until 31 December of the start year (K1 annual requires 12; K4 takes none). Explicit null is refused (ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED).',
});

/**
 * `BM-01` as the person sending it fills it (`US-01-12` AC-1, `US-05-02` AC-6): the plan and the reason are required, and the time of use
 * in months when the kind of plan asks for it (`QĐ-111i`): there is no end date to give. Nothing here chooses the branch, the Cost Center
 * or who decides: the system fixes them from the plan and the department.
 */
export const submitBodySchema = z.strictObject({
  planId: z.uuid(),
  businessReason: z.string().trim().min(1).max(REASON_MAX_LENGTH),
  termMonths: termMonthsSchema.optional(),
  switchFromAssignmentId: z.uuid().optional(),
});
/**
 * The decision of the need step: a refusal gives its reason (`BR-07.5`), and nothing else is accepted: there is no signature or certificate to attach
 * (`US-01-12` AC-7).
 */
export const crossCheckConfirmationSchema = z.strictObject({
  requestId: z.uuid(),
  questionCode: z.string().trim().min(1).max(30),
  note: z.string().trim().min(1).max(500).optional(),
});
export const crossCheckMismatchSchema = z.strictObject({
  questionCode: z.string(),
  factCode: z.literal('SAME_GROUP_HELD'),
  heldPlanName: z.string().optional(),
  heldPlans: z
    .array(z.strictObject({ planId: z.uuid(), planName: z.string() }))
    .max(MAX_CROSS_CHECK_CANDIDATES)
    .optional(),
  groupName: z.string().optional(),
  employeeId: z.uuid().optional(),
});

export const needDecisionBodySchema = z
  .strictObject({
    decision: z.enum(['APPROVE', 'REJECT', 'RETURN']),
    reason: z.string().trim().min(1).max(REASON_MAX_LENGTH).optional(),
    checklist: checklistBodySchema,
    confirmations: z.array(crossCheckConfirmationSchema).max(1).optional(),
    analysisId: z.uuid().optional(),
  })
  .meta({
    description:
      'The checklist of the policy in force at this step, and the decision: approve, refuse (REJECT) or send back to the person who asked (RETURN). A refusal and a return give their reason, or leave it to be filled in from the questions answered No. An approval is locked while an answer is No.',
  });
const pageQuery = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
};
export const similarSeatsQuerySchema = z.strictObject({
  ...pageQuery,
  /** The person of a request for a group whose seats are read; a request for one person has only one. */
  employeeId: z.uuid().optional(),
});
export const requestIdParamSchema = z.strictObject({ id: z.uuid() });

export const employeeRef = z.strictObject({ employeeId: z.uuid(), employeeCode: z.string(), fullName: z.string() });

/** The need step. A step holds one person or none (`US-05-03` AC-10); later steps are a paged subresource, not an array here. */
const needStepSchema = z.strictObject({
  id: z.uuid(),
  state: z.enum(['PENDING', 'WAITING', 'APPROVED', 'REJECTED', 'CLOSED', 'NOT_REQUIRED']),
  assignee: employeeRef.nullable(),
  routingRow: z.number().int().min(1).max(9),
  waitingReason: z.enum(['NO_SPENDING_APPROVER', 'NO_DEPARTMENT_HEAD']).nullable(),
  slaWorkingDays: z.number().int().positive().nullable(),
  createdAt: z.iso.datetime(),
  assignedAt: z.iso.datetime().nullable(),
  decidedAt: z.iso.datetime().nullable(),
});

/** The decision of the need step; one object, not a list. */
const needDecisionSchema = z.strictObject({
  decision: z.enum(['APPROVED', 'REJECTED', 'RETURNED']),
  decidedBy: employeeRef,
  deciderRole: z.enum(['MANAGER', 'SPENDING_APPROVER']),
  reason: z.string().nullable(),
  decidedAt: z.iso.datetime(),
});

export const moneySchema = z.strictObject({ amount: z.string(), currency: z.string() });
/** What the request costs: no amount for internal software, a priced amount, or a missing price with its reason. */

/**
 * What a request costs, estimated before tax and after, as the preview, assessment and approver's card show it.
 * Always present (Owner 03/12/2026): `NO_PROFILE` has zero tax and totals equal to `preTax`; `NO_PRICE` (missing price)
 * and `NOT_APPLICABLE` (internal software) have `taxGroup: null` and every amount `"0"` in VND.
 */
export const costEstimateSchema = z.strictObject({
  label: z.enum(['ESTIMATE', 'NO_PROFILE', 'NO_PRICE', 'NOT_APPLICABLE']),
  basis: z.enum(['PROFILE', 'NO_PROFILE', 'NO_PRICE', 'NOT_APPLICABLE']).meta({
    description:
      'PROFILE: estimated by the profile Finance declared. NO_PROFILE: vendor has no tax profile, tax amounts are "0" and estimatedCost/totalPayable equal preTax (show "no tax profile, estimate 0"). NO_PRICE: request has no price yet (pricing.status = MISSING), every amount is "0" (show "no price", never "0 ₫"). NOT_APPLICABLE: internal software (pricing.status = NOT_APPLICABLE), every amount is "0" (show "internal software, no cost").',
  }),
  taxGroup: z
    .string()
    .nullable()
    .meta({
      description: `The tax group of the profile; ${NO_PROFILE_NULL} Also null when basis is NO_PRICE or NOT_APPLICABLE.`,
    }),
  preTax: moneySchema.meta({ description: 'The price before tax; "0" VND when basis is NO_PRICE or NOT_APPLICABLE.' }),
  tax: moneySchema.meta({
    description: `The estimated tax; ${NO_PROFILE_ZERO} Also "0" when basis is NO_PRICE or NOT_APPLICABLE.`,
  }),
  deductibleTax: moneySchema.meta({
    description: `The deductible part of the tax; ${NO_PROFILE_ZERO} Also "0" when basis is NO_PRICE or NOT_APPLICABLE.`,
  }),
  nonDeductibleTax: moneySchema.meta({
    description: `The part of the tax that is a real cost; ${NO_PROFILE_ZERO} Also "0" when basis is NO_PRICE or NOT_APPLICABLE.`,
  }),
  estimatedCost: moneySchema.meta({
    description:
      'The price before tax plus the non-deductible tax; equal to preTax when basis is NO_PROFILE, and "0" VND when basis is NO_PRICE or NOT_APPLICABLE.',
  }),
  totalPayable: moneySchema.meta({
    description:
      'The price before tax plus the estimated tax; equal to preTax when basis is NO_PROFILE, and "0" VND when basis is NO_PRICE or NOT_APPLICABLE.',
  }),
});
/**
 * What a request costs by the year, before tax (`QĐ-111j`, `QĐ-111k`): the months that begin in the year it is judged in, and the part of
 * the year after, an estimate that is kept when the spend is approved. Null when nothing is priced by the month. This is never a budget
 * figure: nobody but the spending approver and Finance sees what is left of a budget.
 */
export const costViewSchema = z.strictObject({
  currentYear: z.strictObject({ year: z.number().int(), months: z.number().int().nullable(), amount: moneySchema }),
  nextYear: z
    .strictObject({
      from: z.string().meta({ description: 'The first day of the year after, YYYY-MM-DD.' }),
      months: z.number().int().nullable(),
      amount: moneySchema,
      estimate: z.literal(true),
    })
    .nullable(),
  termCutAt: z
    .string()
    .nullable()
    .meta({ description: 'The last day of the contract of a person with a term, when it cut the time of use short.' }),
  months: z.number().int().nullable().meta({
    description:
      'The months that have begun by the end of the term, each counted whole; null for a legacy record with no term.',
  }),
});

export const pricingSchema = z.strictObject({
  status: z.enum(['NOT_APPLICABLE', 'PRICED', 'MISSING']),
  missingReason: z.enum(['NO_PRICED_SUBSCRIPTION', 'CYCLE_UNKNOWN', 'AMOUNT_TOO_LARGE', 'AWAITING_QUOTE']).nullable(),
  amount: moneySchema.nullable(),
  unitPrice: moneySchema.nullable(),
  billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'ANNUAL', 'OTHER']).nullable(),
  kind: z.enum(['RECURRING', 'ONE_TIME']).nullable(),
  months: z.number().int().min(0).max(12).nullable(),
  monthlyPrice: moneySchema.nullable(),
  nextYearAmount: moneySchema.nullable(),
});

export const requestStateSchema = z.enum([
  'PENDING',
  'WAITING_CONTROLLED',
  'AWAITING_EXECUTION',
  'AWAITING_IT_ASSESSMENT',
  'AWAITING_SPEND_SUBMISSION',
  'AWAITING_SPEND_DECISION',
  'AWAITING_REQUESTER_REVISION',
  'REJECTED',
  'IT_REJECTED',
  'EXECUTING',
  'COMPLETED',
  'FAILED',
  'AWAITING_IT_CLOSE',
  'WITHDRAWN',
  'CANCELLED',
]);

export const planSwitchViewSchema = z
  .strictObject({
    fromAssignmentId: z.uuid(),
    fromPlan: z.strictObject({ id: z.uuid(), name: z.string() }),
    fromProvisioningType: z
      .enum(['K1', 'K2', 'K3', 'K4', 'K5'])
      .describe(
        'Provisioning type of the replaced plan; K3 only appears on legacy records created before it was retired.',
      ),
    fromMonthlyPrice: moneySchema.nullable(),
    fromPaidThroughOn: z.string().nullable(),
    outcome: z.enum(['REVOKE_AFTER_GRANT', 'NOTHING_TO_REVOKE', 'NOT_REVOKED']).nullable(),
    revocationTaskId: z.uuid().nullable(),
  })
  .nullable();

export const requestSchema = z.strictObject({
  id: z.uuid(),
  type: z
    .enum(['GRANT', 'SERVICE_ACCOUNT', 'RENEWAL', 'GROUP_GRANT'])
    .describe(
      'SERVICE_ACCOUNT is on records of the earlier releases only: no request for a service account is made any more.',
    ),
  branch: z.enum(['INTERNAL_FREE', 'PAID_IN_CATALOG', 'NEW_SOFTWARE']),
  state: requestStateSchema,
  routing: z.strictObject({
    mode: z.enum(['VIA_HEAD', 'ONE_STEP']),
    oneStepReason: z.enum(['REQUESTER_IS_HEAD', 'NO_DEPARTMENT_HEAD', 'HEAD_LEFT']).nullable(),
  }),
  /** The plan asked for; null for software that is not in the catalog until the IT Admin registers and links it. */
  plan: z
    .strictObject({
      planId: z.uuid(),
      planName: z.string(),
      applicationId: z.uuid(),
      applicationName: z.string(),
    })
    .nullable(),
  /** What the Employee declared of software that is not in the catalog; null for any other request. */
  proposal: z
    .strictObject({
      softwareName: z.string(),
      homepageUrl: z.string(),
      purpose: z.string(),
      dataDescription: z.string(),
      expectedUsers: z.number().int().positive(),
      /** The application of the catalog the software is already in, when only the plan asked for is missing (case B, short); null for software that is new. */
      existingApplicationId: z.uuid().nullable(),
    })
    .nullable(),
  department: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }),
  /** What the request is charged to; null for a free internal request of a department that has no Cost Center in use (`QĐ-87g(2)`). */
  costCenter: z.strictObject({ id: z.uuid(), code: z.string() }).nullable(),
  requester: employeeRef,
  /** The person it is for; null for a request for a group (`type` GROUP_GRANT), whose people are read as lines. */
  beneficiary: employeeRef.nullable(),
  /** How many people the request is for: 1 for any request but one for a group. */
  lineCount: z.number().int().positive(),
  businessReason: z.string(),
  /** Months of use stored on the request (1 to 12); null for K4 or legacy completed records. */
  termMonths: z.number().int().positive().nullable(),
  /** True when omitted at submission so the right runs until 31 December of the start year. */
  termUntilYearEnd: z.boolean().meta({
    description: 'True when no term in months was submitted and the right ends on 31 December of the start year.',
  }),
  /** Explicit end date carried on renewals or legacy records; null for standard term-based requests. */
  expectedEndDate: z.string().nullable(),
  /**
   * What a request for a service account adds: why the account exists, the identifier its sender expects (a hint: the IT
   * Admin enters the real one), who answers for it and the verdict of the IT Admin on whether it is a non-human subject.
   * Null for any other request. No password or key is ever kept.
   */
  serviceAccount: z
    .strictObject({
      purpose: z.string(),
      expectedIdentifier: z.string(),
      responsible: employeeRef,
      boundary: z.strictObject({
        state: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']),
        reason: z.string().nullable(),
        decidedBy: employeeRef.nullable(),
        decidedAt: z.iso.datetime().nullable(),
        selfExecuted: z.boolean(),
      }),
    })
    .nullable(),
  /** Why the request was left out of the count of the limits when it was sent (`TRANSFER_GRACE` is not left out of the duplicate of GH-1); null for every other request (P10, `QĐ-110q`). */
  limitExemption: limitExemptionSchema.nullable(),
  /** Plan-switch context when this GRANT request replaces an existing K1/K2 seat of the same application (SPEC §5). */
  planSwitch: planSwitchViewSchema,
  /**
   * What a request for the renewal of a right adds: the seat it renews, the end it had, the end it asks for, the months the right
   * would run on without a break and, once approved, the record that follows the old one. Null for any other request.
   */
  renewal: z
    .strictObject({
      assignmentId: z.uuid(),
      previousExpectedEndDate: z.string(),
      newExpectedEndDate: z.string().nullable(),
      consecutiveMonths: z.number().int().positive(),
      applied: z.strictObject({ successorAssignmentId: z.uuid(), appliedAt: z.iso.datetime() }).nullable(),
    })
    .nullable(),
  /**
   * Where a request that costs money stands on its way to the spending approver, and for one that stopped, why (`BR-MF1-06g`): not yet
   * sent, waiting for the head to confirm the reserve, blocked (with every reason), waiting for the spending approver, or refused. The
   * requester and the head read how far over the base or the reserve the request is; never what is left of the budget.
   */
  spend: z
    .strictObject({
      stage: z.enum([
        'NOT_SUBMITTED',
        'RETURNED_TO_REQUESTER',
        'RESERVE_CONFIRMATION',
        'BLOCKED',
        'WAITING_SPEND_DECISION',
        'REFUSED',
      ]),
      /** Why the request is blocked, every reason that applies; empty unless the stage is `BLOCKED`. */
      blockedReasons: z
        .array(
          z
            .enum(['PRICE_EXPIRED', 'NO_APPROVED_BUDGET', 'OVER_RESERVE', 'RESERVE_DRAW_OVER_CAP', 'PRICE_MISSING'])
            .describe(
              'RESERVE_DRAW_OVER_CAP: the part taken from the reserve is over 20 % of it. Judged only on the first check of a request (submission, batch; sent again after a return only if it never passed one), never on a decision or a confirmation.',
            ),
        )
        .max(3),
      /** How far over the base (it waits for the reserve to be confirmed) or over the reserve (blocked for that); null otherwise. */
      overBy: moneySchema.nullable(),
      /** What the spending approver wrote when they refused the request. */
      refusalReason: z.string().nullable(),
      reserveDraw: moneySchema
        .nullable()
        .describe(
          'What the newest first check of the request that took from the reserve took (with the earlier passed items of its ticket), judged against the cap; null when none did. Given on the read of one request to the one who asked, the head, the spending approver and Finance; null to anyone else (an IT Admin never reads a figure of a budget) and in the answer of an action.',
        ),
      reserveDrawCap: moneySchema
        .nullable()
        .describe(
          '20 % of the reserve that first check read, rounded down to the minor unit; null when reserveDraw is.',
        ),
    })
    .nullable(),
  /** The fiscal year the cost is charged to: a provisional year from today until the spend is decided; null for internal software. */
  budgetYear: z.number().int().nullable(),
  pricing: pricingSchema,
  /** The cost by the year before tax, with the part of the year after (`QĐ-111j`, `QĐ-111k`); null when nothing is priced by the month. */
  cost: costViewSchema.nullable(),
  vendorChargeUntilRenewal: z
    .strictObject({
      until: responseBusinessDate,
      amount: moneySchema,
      mode: z.enum(['ONE_OFF', 'MONTHLY']),
      tierStepSeats: z.number().int().positive().optional(),
    })
    .optional(),
  policy: z.strictObject({
    version: z.number().int().positive(),
    hasSpendStep: z.boolean(),
    slaWorkingDays: z.number().int().positive(),
  }),
  submittedAt: z.iso.datetime(),
  ticketRef: z
    .strictObject({
      id: z.uuid(),
      position: z.number().int().min(1).max(6),
      itemCount: z.number().int().min(1).max(6),
    })
    .nullable(),
  latestReply: z
    .strictObject({
      kind: z.enum(['REQUESTER_RESUBMISSION', 'HEAD_RESUBMISSION']),
      note: z.string(),
      author: z.strictObject({ id: z.uuid(), name: z.string() }),
      createdAt: z.iso.datetime(),
    })
    .nullable(),
  needStep: needStepSchema,
  needDecision: needDecisionSchema.nullable(),
  /**
   * Who withdrew the request, when and why. Null for a request that was not withdrawn; `withdrawnAt` is null while the request
   * waits (`AWAITING_IT_CLOSE`) for the IT Admin to close the task of its grant as cancelled.
   */
  withdrawal: z
    .strictObject({
      requestedBy: employeeRef,
      requestedAt: z.iso.datetime(),
      reason: z.string().nullable(),
      withdrawnAt: z.iso.datetime().nullable(),
    })
    .nullable(),
  /**
   * Who closed the request because the person it was for left, when, why and the note they gave; null for any other request.
   * `cancelledBy` is null, and `cause` is `SPENDING_APPROVER_PARTY`, when the conversion command closed it because the spending
   * approver is one of its parties (`QĐ-93k(1)`), or `SYSTEM_BENEFICIARY_LEFT` / `SYSTEM_BENEFICIARY_TRANSFERRED` when the system closed
   * it because the person it was for left or was moved to another department (`QĐ-110d`, `QĐ-110o`), or `SYSTEM_SCOPE_REMOVED` when it was a
   * request for a service account, a kind that left the scope (`QĐ-110m`): no employee closed it.
   */
  cancellation: z
    .strictObject({
      cancelledBy: employeeRef.nullable(),
      cancelledAt: z.iso.datetime(),
      cause: z.enum(READABLE_CANCEL_CAUSES),
      note: z.string().nullable(),
    })
    .nullable(),
});

/** The body of a withdrawal: the reason is optional for the requester and required of a head (`US-06-14` AC-14). */
export const withdrawBodySchema = z.strictObject({ reason: z.string().trim().min(1).max(1000).optional() });

export class SubmitBodyDto extends createZodDto(submitBodySchema) {}
/** A seat the person already holds in a tool that does the same work: a row of the list. */
const similarSeatSchema = z.strictObject({
  assignmentId: z.uuid(),
  plan: z.strictObject({
    planId: z.uuid(),
    planName: z.string(),
    applicationId: z.uuid(),
    applicationName: z.string(),
  }),
  accountIdentifier: z.string(),
  heldSince: z.string(),
});
const pagination = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export class SimilarSeatsQueryDto extends createZodDto(similarSeatsQuerySchema) {}
export class SimilarSeatsResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ items: z.array(similarSeatSchema), pagination })),
) {}
export class WithdrawBodyDto extends createZodDto(withdrawBodySchema) {}
export class NeedDecisionBodyDto extends createZodDto(needDecisionBodySchema) {}
export class RequestIdParamDto extends createZodDto(requestIdParamSchema) {}
export class AccessRequestResponseDto extends createZodDto(
  successEnvelopeSchema(z.strictObject({ request: requestSchema })),
) {}
