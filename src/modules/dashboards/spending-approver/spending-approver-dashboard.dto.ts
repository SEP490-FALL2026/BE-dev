import { z } from 'zod';
import { responseBusinessDate } from '../../../infrastructure/http/dto/business-date.dto';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { dashboardSectionSchema } from '../section/dashboard-section.dto';

const section = (description: string) => dashboardSectionSchema.meta({ description });

const minorString = z
  .string()
  .refine((amount) => /^\d+$/u.test(amount), { message: 'Use a whole minor-unit decimal string.' });

const spendApprovalBriefSchema = z.strictObject({
  stepId: z.uuid(),
  requestId: z.uuid(),
  type: z.string(),
  assignedAt: z.iso.datetime().nullable(),
  dueOn: responseBusinessDate.nullable(),
  overdue: z.boolean(),
  amountMinor: minorString.nullable(),
  currency: z.string().nullable(),
});

const versionAwaitingBriefSchema = z.strictObject({
  versionId: z.uuid(),
  year: z.number().int(),
  number: z.number().int(),
  kind: z.string(),
  costCenterId: z.uuid(),
  costCenterCode: z.string(),
  costCenterName: z.string(),
  totalMinor: minorString,
  currency: z.string(),
  sentAt: z.iso.datetime().nullable(),
});

const spendingApproverDashboardSchema = z.strictObject({
  asOf: responseBusinessDate,
  sections: z.strictObject({
    spendApprovals: section('Open spend-approval steps waiting for the caller.'),
    spendApprovalsOverdue: section('Open spend-approval steps waiting for the caller that are overdue.'),
    budgetVersionsAwaitingDecision: section('Budget versions in SENT state awaiting Spending Approver decision.'),
    budgetSummary: section('Company-wide annual budget summary at its source operation.'),
    budgetTable: section('Department / Cost Center budget table at its source operation.'),
    budgetReviewPeriodList: section('Closed monthly budget review periods at their source operation.'),
  }),
  spendApprovalsThisYear: z.strictObject({
    amountMinor: minorString,
    currency: z.string(),
  }),
  spendApprovalsFirst: z.array(spendApprovalBriefSchema).max(5),
  budgetVersionsFirst: z.array(versionAwaitingBriefSchema).max(5),
});

export type SpendingApproverDashboardWire = z.infer<typeof spendingApproverDashboardSchema>;

export class SpendingApproverDashboardResponseDto extends createZodDto(
  successEnvelopeSchema(spendingApproverDashboardSchema),
) {}
