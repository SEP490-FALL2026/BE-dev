import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import {
  PolicyChecklistHasNoError,
  PolicyChecklistIncompleteError,
  PolicyDecisionReasonRequiredError,
  PolicyStepNotInForceError,
  PolicyVersionChangedError,
} from '../public/policy-checklist.errors';
import type {
  ChecklistBody,
  ChecklistContext,
  ChecklistDecision,
  ChecklistVerdict,
  DecisionStepCode,
} from '../public/policy-checklist.types';
import { autoReasonOf, evaluateChecklist, judgeDecision, type StepInForce } from './checklist.policy';
import { CROSS_CHECK_ITEMS } from './cross-check-items.policy';
import { ChecklistRepo } from './checklist.repo';
import { uncheckedSystemItems } from './system-guards.policy';

/**
 * Judges the checklist of a decision against the version of the policy in force at the step (`QĐ-111ap`): the version the person was shown,
 * every question they answer, then what the answers allow of the decision. It writes nothing; the caller writes the decision and then
 * the answers in the same transaction.
 */
@Injectable()
export class ChecklistJudgeService {
  constructor(private readonly repo: ChecklistRepo) {}

  /**
   * Throws PolicyStepNotInForceError, PolicyVersionChangedError, PolicyChecklistIncompleteError, PolicyChecklistHasNoError and PolicyDecisionReasonRequiredError. Returns the
   * verdict, the reason the decision is kept with (the typed one, or the one filled in from the questions answered No) and that filled-in text itself
   * (null with no No), for a decision on many things that each give their own reason.
   */
  async judge(
    tx: DbTx,
    input: {
      organizationId: string;
      stepCode: DecisionStepCode;
      checklist: ChecklistBody;
      decision: ChecklistDecision;
      reason?: string | null;
      context?: ChecklistContext;
    },
  ): Promise<{ verdict: ChecklistVerdict; reason: string | null; autoReason: string | null }> {
    const inForce = await this.stepInForce(tx, input.organizationId, input.stepCode);
    const evaluated = evaluateChecklist(
      inForce,
      input.checklist,
      uncheckedSystemItems(input.stepCode, input.decision, input.context),
    );
    if (!evaluated.ok) {
      const { fault } = evaluated;
      if (fault.kind === 'VERSION_CHANGED') {
        throw new PolicyVersionChangedError(input.stepCode, fault.policyVersionId, fault.versionNumber);
      }
      throw new PolicyChecklistIncompleteError(input.stepCode, fault.missing, fault.unexpected);
    }
    const judged = judgeDecision(evaluated.verdict, { decision: input.decision, reason: input.reason });
    if (judged.kind === 'HAS_NO') throw new PolicyChecklistHasNoError(input.stepCode, judged.items);
    if (judged.kind === 'REASON_REQUIRED') throw new PolicyDecisionReasonRequiredError();

    const { verdict } = evaluated;

    return { verdict, reason: judged.reason, autoReason: verdict.hasNo ? autoReasonOf(verdict.noItems) : null };
  }

  /** Published checklist codes the analysis can display, read together from the version in force. */
  async analysisItemsInForce(tx: DbTx, organizationId: string) {
    const result = new Map<string, { crossCheckCodes: string[]; systemCodes: string[] }>();
    for (const version of await this.repo.versionsInForce(tx, organizationId)) {
      for (const step of version.content.steps) {
        if (step.code !== '1.2' && step.code !== '1.7') continue;
        result.set(step.code, {
          crossCheckCodes: step.checklist
            .filter((item) => Object.hasOwn(CROSS_CHECK_ITEMS, item.code))
            .map((item) => item.code),
          systemCodes: step.checklist.filter((item) => item.check === 'SYSTEM').map((item) => item.code),
        });
      }
    }
    return result;
  }

  /** The step in the policy that has it, in the version in force: each of the seven steps belongs to exactly one policy and the library keeps the set fixed. */
  private async stepInForce(tx: DbTx, organizationId: string, stepCode: DecisionStepCode): Promise<StepInForce> {
    for (const version of await this.repo.versionsInForce(tx, organizationId)) {
      const step = version.content.steps.find((candidate) => candidate.code === stepCode);
      if (step) {
        return {
          policyCode: version.policyCode,
          policyVersionId: version.policyVersionId,
          versionNumber: version.versionNumber,
          step,
        };
      }
    }

    throw new PolicyStepNotInForceError(stepCode);
  }
}
