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
  openAll: OpenNewRequest[];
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
    const week = await this.weekWindow(tx, now);
    const openNew = (await this.repo.openNewRequestsOf(tx, [employeeId])).get(employeeId) ?? [];
    const openAll = options?.includeExempt
      ? ((await this.repo.openNewRequestsOf(tx, [employeeId], { includeExempt: true })).get(employeeId) ?? [])
      : openNew;
    const sentThisWeek = (await this.repo.sentNewRequestsOf(tx, [employeeId], week)).get(employeeId) ?? 0;

    return { openNew, openAll, sentThisWeek, resetsOn: week.resetsOn };
  }

  async judge(tx: DbTx, input: LimitInput): Promise<Map<string, LimitVerdict>> {
    if (input.employeeIds.length === 1) {
      const [employeeId] = input.employeeIds;
      const exemption = input.exemptions?.get(employeeId) ?? null;
      const facts = await this.factsOf(tx, employeeId, input.now, {
        includeExempt: exemption === 'TRANSFER_GRACE',
      });

      return new Map([
        [
          employeeId,
          judgeNewRequestLimits({
            planId: input.planId,
            openNew: facts.openNew,
            ...(exemption === 'TRANSFER_GRACE' ? { openIncludingExempt: facts.openAll } : {}),
            sentThisWeek: facts.sentThisWeek,
            weeklyLimit: input.settings.weeklyLimit,
            resetsOn: facts.resetsOn,
            exemption,
          }),
        ],
      ]);
    }

    const week = await this.weekWindow(tx, input.now);
    const open = await this.repo.openNewRequestsOf(tx, input.employeeIds);
    const sent = await this.repo.sentNewRequestsOf(tx, input.employeeIds, week);
    // Only a person in the grace of a transfer is judged against the exempt requests too, for the duplicate of a plan.
    const inGrace = input.employeeIds.filter((employeeId) => input.exemptions?.get(employeeId) === 'TRANSFER_GRACE');
    const openAll =
      inGrace.length === 0
        ? new Map<string, OpenNewRequest[]>()
        : await this.repo.openNewRequestsOf(tx, inGrace, { includeExempt: true });

    return new Map(
      input.employeeIds.map((employeeId) => [
        employeeId,
        judgeNewRequestLimits({
          planId: input.planId,
          openNew: open.get(employeeId) ?? [],
          ...(openAll.has(employeeId) ? { openIncludingExempt: openAll.get(employeeId) } : {}),
          sentThisWeek: sent.get(employeeId) ?? 0,
          weeklyLimit: input.settings.weeklyLimit,
          resetsOn: week.resetsOn,
          exemption: input.exemptions?.get(employeeId) ?? null,
        }),
      ]),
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
