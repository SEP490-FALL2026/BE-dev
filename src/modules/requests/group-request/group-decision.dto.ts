import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { z } from 'zod';
import { checklistBodySchema } from '../../policies/public/policy-checklist.types';
import { REASON_MAX_LENGTH, withdrawBodySchema } from '../access-request/access-request.dto';
import { GROUP_HEAD_MAX } from './group-request.policy';

const reason = z.string().trim().min(1).max(REASON_MAX_LENGTH);

const groupConfirmationSchema = z.strictObject({
  employeeId: z.uuid(),
  questionCode: z.string().trim().min(1).max(30),
  note: z.string().trim().min(1).max(500).optional(),
});
const groupDecisionMetadata = {
  confirmations: z.array(groupConfirmationSchema).max(GROUP_HEAD_MAX).optional(),
  analysisId: z.uuid().optional(),
};
export interface GroupDecisionMetadata {
  confirmations?: readonly z.infer<typeof groupConfirmationSchema>[];
  analysisId?: string;
}

/**
 * What the decider says of one person at the need step: approve, refuse, or send back (`QĐ-111ap`, `US-05-04` AC-22). A refusal and a return give
 * their reason, or leave it to be filled in from the questions of the checklist answered No.
 */
const needVerdictSchema = z
  .strictObject({
    employeeId: z.uuid(),
    decision: z.enum(['APPROVE', 'REJECT', 'RETURN']),
    reason: reason.optional(),
  })
  .superRefine((verdict, ctx) => {
    if (verdict.decision === 'APPROVE' && verdict.reason !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Only a refusal or a return gives a reason.' });
    }
  })
  .meta({
    description:
      'A refusal (REJECT) and a return (RETURN) give a reason or leave it to the checklist; an approval (APPROVE) gives none.',
  });

/**
 * The decision of the need on the people of a step (`US-05-17` AC-4, `US-05-04` AC-22): every person of the step, each approved or refused, in one
 * go, with one checklist for the whole group; the group goes back to its sender as a whole or not at all.
 */
export const lineNeedDecisionBodySchema = z
  .strictObject({
    lines: z.array(needVerdictSchema).min(1).max(GROUP_HEAD_MAX),
    checklist: checklistBodySchema,
    ...groupDecisionMetadata,
  })
  .superRefine((body, ctx) => {
    if (new Set(body.lines.map((line) => line.employeeId)).size !== body.lines.length) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'A person is decided once.' });
    }
    const returned = body.lines.filter((line) => line.decision === 'RETURN').length;
    if (returned > 0 && returned < body.lines.length) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'A group is sent back as a whole.' });
    }
  })
  .meta({
    description:
      'Each person of the step is decided once, with one checklist for the group. A group is sent back (RETURN) as a whole: every person or none. A choice of line of the plan (spend) is accepted only when at least one person is approved.',
  });

/**
 * The decision of the spending approver on the people of the step (`US-05-17` AC-9, `US-06-01` AC-15): every person whose need is
 * confirmed, each approved or refused with the reason, in one go.
 */
export const lineSpendDecisionBodySchema = z
  .strictObject({
    lines: z.array(needVerdictSchema).min(1).max(GROUP_HEAD_MAX),
    checklist: checklistBodySchema,
    ...groupDecisionMetadata,
  })
  .superRefine((body, ctx) => {
    if (new Set(body.lines.map((line) => line.employeeId)).size !== body.lines.length) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'A person is decided once.' });
    }
    const returned = body.lines.filter((line) => line.decision === 'RETURN').length;
    if (returned > 0 && returned < body.lines.length) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'A group is sent back as a whole.' });
    }
  })
  .meta({
    description:
      'Each person is decided once, with one checklist for the group. A group is sent back to its head (RETURN) as a whole: every person or none.',
  });

/**
 * The body of removing a person who left, or was transferred, from a request for a group: `cause` says which; `note` is what the IT
 * Admin keeps with the closing, and the reason of a closing for a transfer; `evidence` is what they did to undo a grant that is being
 * worked, and, for a transfer, the confirmation that they checked with the vendor and collected the invitation.
 */
export const lineClosureBodySchema = z
  .strictObject({
    cause: z.enum(['BENEFICIARY_LEFT', 'BENEFICIARY_TRANSFERRED']),
    note: reason.optional(),
    evidence: reason.optional(),
  })
  .superRefine((body, ctx) => {
    // A closing for a transfer gives its reason; `evidence` is the confirmation of the check with the vendor.
    if (body.cause === 'BENEFICIARY_TRANSFERRED' && body.note === undefined) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'A closing for a transfer gives its reason.' });
    }
  })
  .meta({ description: 'A closing for a transfer (cause BENEFICIARY_TRANSFERRED) gives its reason in note.' });

export class LineNeedDecisionBodyDto extends createZodDto(lineNeedDecisionBodySchema) {}
export class LineSpendDecisionBodyDto extends createZodDto(lineSpendDecisionBodySchema) {}
export class LineWithdrawBodyDto extends createZodDto(withdrawBodySchema) {}
export class LineClosureBodyDto extends createZodDto(lineClosureBodySchema) {}
export class LineParamsDto extends createZodDto(z.strictObject({ id: z.uuid(), employeeId: z.uuid() })) {}
