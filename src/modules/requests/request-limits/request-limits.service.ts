import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AccessRequestOpenRequestExistsError } from '../access-request/access-request.errors';
import { RequestLimitsRepo } from './request-limits.repo';
import {
  judgeNewRequestLimits,
  type LimitExemption,
  type LimitVerdict,
  type OpenNewRequest,
} from './request-limits.policy';

export interface LimitInput {
  employeeIds: readonly string[];
  planId: string | null;
  /** Why a person is exempt from GH-1, when they are; nobody is in this release unless the caller says so. */
  exemptions?: ReadonlyMap<string, LimitExemption>;
}

export interface EmployeeLimitFacts {
  openNew: OpenNewRequest[];
  /** Present only when exempt open requests were requested for this person; otherwise `null`. */
  openIncludingExempt: OpenNewRequest[] | null;
}

@Injectable()
export class RequestLimitsService {
  constructor(private readonly repo: RequestLimitsRepo) {}

  lock(tx: DbTx, employeeIds: readonly string[]): Promise<void> {
    return this.repo.lockBeneficiaries(tx, employeeIds);
  }

  /** Reads open requests for one employee inside `tx`. */
  async factsOf(tx: DbTx, employeeId: string, options?: { includeExempt?: boolean }): Promise<EmployeeLimitFacts> {
    const includeExemptFor = new Set(options?.includeExempt ? [employeeId] : []);
    const facts = (await this.factsOfMany(tx, [employeeId], includeExemptFor)).get(employeeId);
    if (!facts) throw new Error(`The limits of ${employeeId} were not judged.`);

    return facts;
  }

  /** Batch-loads GH-1 facts in the multi-person read order: open -> optional exempt open. */
  private async factsOfMany(
    tx: DbTx,
    employeeIds: readonly string[],
    includeExemptFor: ReadonlySet<string>,
  ): Promise<Map<string, EmployeeLimitFacts>> {
    const open = await this.repo.openNewRequestsOf(tx, employeeIds);
    // Only a person in the grace of a transfer is judged against the exempt requests too, for the duplicate of a plan.
    const exemptIds = employeeIds.filter((employeeId) => includeExemptFor.has(employeeId));
    const exemptOpen =
      exemptIds.length === 0 ? null : await this.repo.openNewRequestsOf(tx, exemptIds, { includeExempt: true });

    return new Map(
      employeeIds.map((employeeId) => [
        employeeId,
        {
          openNew: open.get(employeeId) ?? [],
          openIncludingExempt: includeExemptFor.has(employeeId) ? (exemptOpen?.get(employeeId) ?? []) : null,
        },
      ]),
    );
  }

  async judge(tx: DbTx, input: LimitInput): Promise<Map<string, LimitVerdict>> {
    const factsByEmployee = await this.factsOfMany(tx, input.employeeIds, new Set());

    return new Map(
      input.employeeIds.map((employeeId) => {
        const facts = factsByEmployee.get(employeeId);
        if (!facts) throw new Error(`The limits of ${employeeId} were not judged.`);

        return [
          employeeId,
          judgeNewRequestLimits({
            planId: input.planId,
            openNew: facts.openNew,
            exemption: input.exemptions?.get(employeeId) ?? null,
          }),
        ];
      }),
    );
  }

  async requireForOne(tx: DbTx, input: Omit<LimitInput, 'employeeIds'> & { employeeId: string }): Promise<void> {
    const verdict = await this.judgeOne(tx, input);
    if (verdict.refusal === 'HAS_OPEN_REQUEST' && verdict.openRequestId !== null) {
      throw new AccessRequestOpenRequestExistsError(verdict.openRequestId);
    }
  }

  /** The verdict of one person (the request of one person). */
  async judgeOne(tx: DbTx, input: Omit<LimitInput, 'employeeIds'> & { employeeId: string }): Promise<LimitVerdict> {
    const verdicts = await this.judge(tx, { ...input, employeeIds: [input.employeeId] });
    const verdict = verdicts.get(input.employeeId);
    if (!verdict) throw new Error(`The limits of ${input.employeeId} were not judged.`);

    return verdict;
  }
}
