import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { ConfirmationChallengesApi } from '../../../identity-access/public/confirmation-challenges.api';
import type { IssuedConfirmation } from '../../../identity-access/public/confirmation.types';
import type { VersionWire } from '../../budget/budget.dto';
import {
  BudgetVersionNotAwaitingIssueError,
  BudgetVersionNotFoundError,
  BudgetYearEndedError,
} from '../../budget/budget.errors';
import { carriedOverFloorOf, yearHasEnded } from '../../budget/budget.policy';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { BudgetYearLockRepo } from '../../budget/budget-year-lock.repo';
import { VersionRepo, type VersionRecord } from '../../budget/version.repo';
import { VersionViewService } from '../../budget/version-view.service';
import { CarriedOverContributions } from '../../public/budgets.extension-points';
import type { VersionIssueBodyDto } from '../version-issuance.dto';
import { VersionIssuanceWriter } from './version-issuance-writer.service';

export const BUDGET_VERSION_ISSUE_PURPOSE = 'BUDGET_VERSION_ISSUE';

type IssuanceWarning = { versionId: string; shortfallMinor: string };

export const BUDGET_VERSION_ISSUE_STATEMENT = {
  version: 'BV-ISSUE-1',
  text: 'Tôi ban hành các phiên bản ngân sách đã được Người duyệt chi duyệt; từ lúc này chúng là ngân sách hiện hành.',
} as const;

const sortedIds = (versionIds: readonly string[]): string[] => versionIds.map((id) => id.toLowerCase()).sort();

/** What one code of an issuing confirms: exactly these versions, whatever the order and the case they are named in. */
export const subjectKeyOf = (versionIds: readonly string[]): string =>
  createHash('sha256').update(sortedIds(versionIds).join(',')).digest('hex');

/** The named versions, in the order of the ids given. Throws BudgetVersionNotFoundError. */
function named(ids: readonly string[], found: readonly (VersionRecord | null)[]): VersionRecord[] {
  return ids.map((id) => {
    const version = found.find((one) => one?.id === id);
    if (!version) throw new BudgetVersionNotFoundError();

    return version;
  });
}

/** Throws BudgetVersionNotAwaitingIssueError, and BudgetYearEndedError for a year that has ended. */
function requireIssuable(versions: readonly VersionRecord[], today: BusinessDate): void {
  for (const version of versions) {
    if (version.state !== 'APPROVED_AWAITING_ISSUE') {
      throw new BudgetVersionNotAwaitingIssueError(version.id, version.state);
    }
    if (yearHasEnded(version.year, today)) throw new BudgetYearEndedError(version.year);
  }
}

/**
 * The issuing of versions the spending approver approved (budget-review-v2 R5): Finance confirms a list of them with one code sent by
 * email, and all of them or none become the current budget of their Cost Center and year (`VersionIssuanceWriter` writes each). The
 * locks are taken in the order of the module: every version row of every (Cost Center, year) concerned, by id; then the year of each
 * Cost Center, the lower id first; the row of the code last. No version row is taken after a year lock.
 */
@Injectable()
export class VersionIssuanceService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly versions: VersionRepo,
    private readonly yearLock: BudgetYearLockRepo,
    private readonly facts: BudgetFactsService,
    private readonly confirmations: ConfirmationChallengesApi,
    private readonly writer: VersionIssuanceWriter,
    private readonly views: VersionViewService,
    private readonly carriedOver: CarriedOverContributions,
  ) {}

  /**
   * Sends the code that confirms the issuing of these versions. Throws BudgetNotFinanceError, BudgetVersionNotFoundError,
   * BudgetVersionNotAwaitingIssueError, BudgetYearEndedError and ConfirmationRefusedError (RATE_LIMITED, NO_LOGIN_EMAIL).
   */
  async issueCode(actor: AuthenticatedPrincipal, versionIds: readonly string[]): Promise<IssuedConfirmation> {
    this.facts.requireFinance(actor);
    const ids = sortedIds(versionIds);
    const now = new Date();
    const versions = named(ids, await Promise.all(ids.map((id) => this.versions.findById(id))));
    requireIssuable(versions, await this.facts.today(now));
    const centers = await this.facts.costCenters(versions.map((version) => version.costCenterId));
    const lines = versions.map((version) => `${centers.get(version.costCenterId)?.code} năm ${version.year}`).sort();

    return this.runner.run((tx) =>
      this.confirmations.issue(tx, {
        organizationId: versions[0].organizationId,
        actor,
        purpose: BUDGET_VERSION_ISSUE_PURPOSE,
        subjectKey: subjectKeyOf(ids),
        supersedeScope: 'PURPOSE',
        accountBucket: 'confirmation-code',
        statement: BUDGET_VERSION_ISSUE_STATEMENT,
        mail: { kind: 'GENERIC', title: 'Ban hành ngân sách', lines },
        now,
      }),
    );
  }

  /**
   * Makes every named version the current budget, or none. Throws BudgetNotFinanceError, BudgetVersionNotFoundError,
   * ConfirmationRefusedError, BudgetVersionNotAwaitingIssueError and BudgetYearEndedError.
   */
  async issue(
    actor: AuthenticatedPrincipal,
    body: VersionIssueBodyDto,
  ): Promise<{ issued: VersionWire[]; warnings: IssuanceWarning[] }> {
    this.facts.requireFinance(actor);
    const ids = sortedIds(body.versionIds);
    const now = new Date();
    const pendingSettle: { challengeId?: string; settleToken?: string } = {};
    let committed = false;
    try {
      const outcome = await this.runner.run(async (tx) => {
        const versions = named(ids, await this.versions.lockAwaitingIssue(tx, ids));
        await this.lockYears(tx, versions);
        const verified = await this.confirmations.verify(tx, {
          organizationId: versions[0].organizationId,
          actor,
          purpose: BUDGET_VERSION_ISSUE_PURPOSE,
          subjectKey: subjectKeyOf(ids),
          currentStatementVersion: BUDGET_VERSION_ISSUE_STATEMENT.version,
          fields: body,
          now,
        });
        // A wrong code leaves the transaction with a result, so that the attempt is committed.
        if (verified.kind === 'WRONG') return verified;
        pendingSettle.challengeId = verified.challengeId;
        pendingSettle.settleToken = verified.settleToken;
        const today = await this.facts.today(now, tx);
        requireIssuable(versions, today);
        const warnings = await this.issuanceWarnings(tx, versions);
        const issued: VersionRecord[] = [];
        for (const version of versions) {
          issued.push(await this.writer.write(tx, actor, version, { challengeId: verified.challengeId, today, now }));
        }

        return { kind: 'DONE' as const, issued, warnings };
      });
      committed = outcome.kind !== 'WRONG';
      if (outcome.kind === 'WRONG') throw this.confirmations.refusalOf(outcome);

      return { issued: await this.views.wires(outcome.issued), warnings: outcome.warnings };
    } finally {
      if (pendingSettle.challengeId && pendingSettle.settleToken) {
        await this.confirmations.settle(pendingSettle.challengeId, pendingSettle.settleToken, committed);
      }
    }
  }

  private async issuanceWarnings(tx: DbTx, versions: readonly VersionRecord[]): Promise<IssuanceWarning[]> {
    const totalsByYear = new Map<number, Awaited<ReturnType<CarriedOverContributions['totalsByGroup']>>>();
    const warnings: IssuanceWarning[] = [];
    for (const version of versions) {
      let totals = totalsByYear.get(version.year);
      if (!totals) {
        const centers = versions.filter(({ year }) => year === version.year).map(({ costCenterId }) => costCenterId);
        totals = await this.carriedOver.totalsByGroup(centers, version.year, tx);
        totalsByYear.set(version.year, totals);
      }
      const { shortfallMinor } = carriedOverFloorOf(version, totals);
      if (shortfallMinor > 0n) warnings.push({ versionId: version.id, shortfallMinor: shortfallMinor.toString() });
    }
    return warnings;
  }

  private async lockYears(tx: DbTx, versions: readonly VersionRecord[]): Promise<void> {
    for (const costCenterId of [...new Set(versions.map((version) => version.costCenterId))].sort()) {
      const years = versions.filter((version) => version.costCenterId === costCenterId).map((version) => version.year);
      await this.yearLock.lock(tx, costCenterId, years);
    }
  }
}
