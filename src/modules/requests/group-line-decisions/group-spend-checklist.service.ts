import { Injectable } from '@nestjs/common';
import { AuditApi } from '../../audit/public/audit.api';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import { PolicyDecisionReasonRequiredError } from '../../policies/public/policy-checklist.errors';
import type { ChecklistBody, ChecklistVerdict } from '../../policies/public/policy-checklist.types';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { GroupDecisionMetadata } from '../group-request/group-decision.dto';
import { PolicyCrossCheckService } from '../policy-cross-check/policy-cross-check.service';
import type { CrossCheckConfirmation, CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { crossCheckAuditEvent, recordedCrossChecks } from '../policy-cross-check/cross-check-audit-event.mapper';
import type { CrossCheckOverriddenEvent } from '../policy-cross-check/cross-check-audit-event.mapper';
import {
  needChecklistDecisionOf,
  peopleWithoutReason,
  typedReasonOf,
  verdictsOf,
  withReasons,
  type LineVerdict,
  type NeedLineVerdict,
} from '../group-request/group-line-decision.policy';

/** The decision of the spending approver on the people of a group as the one checklist of the group judged it. */
export interface GroupSpendAnswered {
  decision: 'APPROVE' | 'REJECT' | 'RETURN';
  /** One for each person whose need is confirmed, with the reason of a refusal. */
  verdicts: LineVerdict[];
  verdict: ChecklistVerdict;
  analysisId?: string;
  crossCheck?: { results: readonly CrossCheckResult[]; confirmations: readonly CrossCheckConfirmation[] };
}

/**
 * The checklist of the spend of a group (`QĐ-111ap`, `QĐ-111aq`, R-6): one for the whole group, kept once for each person decided; a No locks the
 * approval of everybody, and the group goes back to the head whole or not at all (`RETURN`). A person refused or sent back has the reason they
 * typed, or the one the answers No give.
 */
@Injectable()
export class GroupSpendChecklist {
  constructor(
    private readonly checklists: PolicyChecklistApi,
    private readonly crossChecks: PolicyCrossCheckService,
    private readonly audit: AuditApi,
  ) {}

  /** Throws the errors of the checklist; writes nothing. */
  async judge(
    tx: DbTx,
    request: AccessRequestRecord,
    confirmed: readonly { employeeId: string }[],
    input: GroupDecisionMetadata & { lines: readonly NeedLineVerdict[]; checklist: ChecklistBody },
  ): Promise<GroupSpendAnswered> {
    const decision = needChecklistDecisionOf(input.lines);
    const judged = await this.checklists.judge(tx, {
      organizationId: request.organizationId,
      stepCode: '1.7',
      checklist: input.checklist,
      decision,
      reason: typedReasonOf(input.lines),
    });
    const reasoned = withReasons(input.lines, judged.autoReason);
    if (peopleWithoutReason(reasoned).length > 0) throw new PolicyDecisionReasonRequiredError();

    const verdicts = verdictsOf(confirmed, reasoned as LineVerdict[]);
    const crossCheck = await this.checkApproved(tx, request.id, verdicts, judged.verdict, input);
    return {
      decision,
      verdicts,
      verdict: judged.verdict,
      ...(input.analysisId === undefined ? {} : { analysisId: input.analysisId }),
      ...(crossCheck ? { crossCheck } : {}),
    };
  }

  private async checkApproved(
    tx: DbTx,
    requestId: string,
    verdicts: readonly NeedLineVerdict[],
    verdict: ChecklistVerdict,
    input: GroupDecisionMetadata,
  ): Promise<GroupSpendAnswered['crossCheck']> {
    const approved = verdicts.filter((line) => line.decision === 'APPROVE');
    if (approved.length === 0) return undefined;
    const confirmations = (input.confirmations ?? []).map(({ employeeId, ...item }) => ({
      requestId,
      lineEmployeeId: employeeId,
      ...item,
    }));
    const results = await this.crossChecks.check(tx, {
      stepCode: '1.7',
      decision: 'APPROVE',
      mode: 'ENFORCE',
      items: approved.map((line) => ({ requestId, lineEmployeeId: line.employeeId })),
      answers: verdict.answers,
      confirmations,
    });
    return results.length ? { results, confirmations } : undefined;
  }

  /** Keeps the answers once for each person, with what was decided of each; called once the group was decided or sent back. */
  async record(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    request: AccessRequestRecord,
    kept: { answered: GroupSpendAnswered; decidedAt: Date },
  ): Promise<void> {
    const { answered } = kept;

    const recording = {
      organizationId: request.organizationId,
      verdict: answered.verdict,
      decision: answered.decision,
      decidedByEmployeeId: actor.employeeId,
      decidedAt: kept.decidedAt,
      subjects: answered.verdicts.map((verdict) => ({
        kind: 'ACCESS_REQUEST' as const,
        id: request.id,
        lineEmployeeId: verdict.employeeId,
        decision: verdict.decision,
      })),
    };
    if (!answered.crossCheck) return this.checklists.record(tx, recording);
    const { results, confirmations } = answered.crossCheck;
    await this.checklists.record(tx, recording, recordedCrossChecks(results, confirmations));
    const overridden: CrossCheckOverriddenEvent | null = crossCheckAuditEvent(actor, request.organizationId, {
      requestId: request.id,
      stepCode: '1.7',
      decision: answered.decision,
      results,
      confirmations,
      analysisId: answered.analysisId,
      employeeIds: [
        ...new Set(
          results.flatMap((row) =>
            row.systemResult === 'FAIL' && row.answer === 'YES' && row.lineEmployeeId !== null
              ? [row.lineEmployeeId]
              : [],
          ),
        ),
      ],
    });
    if (overridden) await this.audit.record(tx, overridden);
  }
}
