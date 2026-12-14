import { z } from 'zod';

/** Bound matching `OLD_RIGHTS_MAX` (at most 200 currency entries per transfer). */
const TRANSFER_MONEY_MAX = 200;

const moneyEntrySchema = z.strictObject({ currency: z.string(), amountMinor: z.string() });

/** Three-line money-back schema for transfer preview (`POST /department-transfers/preview`). */
export const transferMoneyBackSchema = z.strictObject({
  cancelledRequests: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).meta({
    description:
      'Money held by open paid requests of the old department (including group lines) that will be cancelled.',
  }),
  unusedRightMonths: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).meta({
    description: 'Unused months of running K1/K2 rights returned to the old department budget from the effective date.',
  }),
  total: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).meta({
    description: 'Combined total of cancelledRequests and unusedRightMonths by currency.',
  }),
});

/** Three-line money-back schema for transfer detail (`GET /department-transfers/:id`); legacy snapshots without `requestsReleased` report null for cancelledRequests and total. */
export const transferHistoryMoneyBackSchema = z.strictObject({
  cancelledRequests: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).nullable().meta({
    description:
      'Money returned from cancelled open paid requests (null for transfers recorded before this field existed).',
  }),
  unusedRightMonths: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).meta({
    description: 'Money returned from unused months of old rights when the transfer took effect.',
  }),
  total: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).nullable().meta({
    description: 'Combined total by currency (null when cancelledRequests is null on a legacy snapshot).',
  }),
});

const transferGrantStageSchema = z
  .enum(['NOT_APPROVED', 'WAITING_GRANT', 'GRANTING', 'DONE'])
  .meta({ description: 'Grant lifecycle stage of this request or group line from the single rule table.' });

const transferOpenRequestSchema = z.strictObject({
  requestId: z.uuid(),
  type: z.string(),
  state: z.string(),
  line: z.boolean().meta({ description: 'The request is for a group: only the line of this person ends.' }),
  grantStage: transferGrantStageSchema,
});

const transferGrantSummarySchema = z.strictObject({
  notApproved: z.number().int().nonnegative(),
  waitingGrant: z.number().int().nonnegative(),
  granting: z.number().int().nonnegative(),
  willCancel: z.number().int().nonnegative(),
  itCheck: z.number().int().nonnegative(),
});

/** Builds the transfer-specific impact shape separate from departure `impactShape` (SPEC 1.7 §4.1.3, §4.5.2, VD-7c). */
export function buildTransferImpactShape<T extends Record<string, z.ZodTypeAny>>(base: T) {
  return {
    ...base,
    openRequestsToCancel: z.array(transferOpenRequestSchema).max(TRANSFER_MONEY_MAX).meta({
      description: 'The paid requests sent from the old department that the system closes, with grantStage.',
    }),
    provisioningInFlight: z.array(transferOpenRequestSchema).max(TRANSFER_MONEY_MAX).meta({
      description: 'The requests with a grant being carried out: left to the IT Admin to check, with grantStage.',
    }),
    commitmentToRelease: z.array(moneyEntrySchema).max(TRANSFER_MONEY_MAX).meta({
      deprecated: true,
      description:
        'Deprecated: use moneyBack.cancelledRequests. What is held and not spent for the requests that are closed and goes back to the budget, one entry for each currency.',
    }),
    moneyBack: transferMoneyBackSchema.meta({
      description:
        'Money returned to the old department budget: cancelledRequests, unusedRightMonths, and their combined total.',
    }),
    grantSummary: transferGrantSummarySchema.meta({
      description: 'Counts of open requests by grantStage alongside willCancel and itCheck totals.',
    }),
  };
}
