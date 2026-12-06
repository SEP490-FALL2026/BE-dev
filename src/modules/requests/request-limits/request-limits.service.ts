import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  AccessRequestOpenLimitReachedError,
  AccessRequestOpenRequestExistsError,
} from '../access-request/access-request.errors';
import { RequestLimitsRepo } from './request-limits.repo';
import {
  judgeNewRequestLimits,
  weekWindowOf,
  type LimitExemption,
  type LimitVerdict,
  type OpenNewRequest,
} from './request-limits.policy';

/** GH-2 as the Super Admin set it, read before the transaction opens and applied to that sending (`QĐ-106h`(2)). */
export interface LimitSettings {
  /** The most requests for new access one person may be named in a calendar week (`REQUEST_OPEN_NEW_LIMIT`, `QĐ-111h`). */
  weeklyLimit: number;
}

export interface LimitInput {
  employeeIds: readonly string[];
  planId: string | null;
  /** The moment the request is sent (or would be): the calendar week of GH-2 is the one of the organization that holds it. */
  now: Date;
  settings: LimitSettings;
  /** Why a person is exempt from GH-1/GH-2, when they are; nobody is in this release unless the caller says so. */
  exemptions?: ReadonlyMap<string, LimitExemption>;
}

export interface EmployeeLimitFacts {
  openNew: OpenNewRequest[];
  /** Present only when exempt open requests were requested for this person; otherwise `null`. */
  openIncludingExempt: OpenNewRequest[] | null;
  sentThisWeek: number;
  resetsOn: BusinessDate;
}

/**
 * The limits of a request for new access (`BR-MF1-01` GH-1/GH-2), for each person it is for: one read of the open requests and one of
 * the requests sent this calendar week, however many people. Sending takes `lock` first, under the lock of the sender and before a
 * department is locked; a preview or a check locks nothing. It writes nothing: the callers refuse or record.
 */
@Injectable()
export class RequestLimitsService {
  constructor(
    private readonly repo: RequestLimitsRepo,
    private readonly parameters: OperatingParametersApi,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  async settings(): Promise<LimitSettings> {
    return { weeklyLimit: Number(await this.parameters.getValue('REQUEST_OPEN_NEW_LIMIT')) };
  }

  lock(tx: DbTx, employeeIds: readonly string[]): Promise<void> {
    return this.repo.lockBeneficiaries(tx, employeeIds);
  }

  /** Reads open requests and weekly sent count for one employee inside `tx`. */
  async factsOf(
    tx: DbTx,
    employeeId: string,
    now: Date,
    options?: { includeExempt?: boolean },
  ): Promise<EmployeeLimitFacts> {
    const includeExemptFor = new Set(options?.includeExempt ? [employeeId] : []);
    const facts = (await this.factsOfMany(tx, [employeeId], now, includeExemptFor)).get(employeeId);
    if (!facts) throw new Error(`The limits of ${employeeId} were not judged.`);

    return facts;
  }

  /** Batch-loads GH-1/GH-2 facts in the multi-person read order: week window -> open -> sent -> optional exempt open. */
  private async factsOfMany(
    tx: DbTx,
    employeeIds: readonly string[],
    now: Date,
    includeExemptFor: ReadonlySet<string>,
  ): Promise<Map<string, EmployeeLimitFacts>> {
    const week = await this.weekWindow(tx, now);
    const open = await this.repo.openNewRequestsOf(tx, employeeIds);
    const sent = await this.repo.sentNewRequestsOf(tx, employeeIds, week);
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
          sentThisWeek: sent.get(employeeId) ?? 0,
          resetsOn: week.resetsOn,
        },
      ]),
    );
  }

  async judge(tx: DbTx, input: LimitInput): Promise<Map<string, LimitVerdict>> {
    const inGrace = new Set(
      input.employeeIds.filter((employeeId) => input.exemptions?.get(employeeId) === 'TRANSFER_GRACE'),
    );
    const factsByEmployee = await this.factsOfMany(tx, input.employeeIds, input.now, inGrace);

    return new Map(
      input.employeeIds.map((employeeId) => {
        const facts = factsByEmployee.get(employeeId);
        if (!facts) throw new Error(`The limits of ${employeeId} were not judged.`);

        return [
          employeeId,
          judgeNewRequestLimits({
            planId: input.planId,
            openNew: facts.openNew,
            ...(facts.openIncludingExempt !== null ? { openIncludingExempt: facts.openIncludingExempt } : {}),
            sentThisWeek: facts.sentThisWeek,
            weeklyLimit: input.settings.weeklyLimit,
            resetsOn: facts.resetsOn,
            exemption: input.exemptions?.get(employeeId) ?? null,
          }),
        ];
      }),
    );
  }

  private async weekWindow(tx: DbTx, now: Date) {
    const organization = await this.organizationReads.getOrganization(tx);
    if (!organization) throw new Error('The limits of a request were judged before the organization exists.');

    return weekWindowOf(now, organization.timeZone);
  }

  /**
   * GH-1 (an open request of the plan) and GH-2 of the person a request of one person is for, under the lock the caller took: refused,
   * or let through (`BR-MF1-01`). Throws AccessRequestOpenRequestExistsError and AccessRequestOpenLimitReachedError.
   */
  async requireForOne(tx: DbTx, input: Omit<LimitInput, 'employeeIds'> & { employeeId: string }): Promise<void> {
    const verdict = await this.judgeOne(tx, input);
    if (verdict.refusal === 'HAS_OPEN_REQUEST' && verdict.openRequestId !== null) {
      throw new AccessRequestOpenRequestExistsError(verdict.openRequestId);
    }
    if (verdict.refusal === 'OPEN_LIMIT_REACHED') {
      throw new AccessRequestOpenLimitReachedError(input.settings.weeklyLimit, verdict.resetsOn);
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
