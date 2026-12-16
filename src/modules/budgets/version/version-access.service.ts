import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  BudgetVersionAttachmentRequiredError,
  BudgetCycleCurrencyMismatchError,
  BudgetCycleNotLockedError,
  BudgetCycleNotOpenError,
  BudgetOverAnnualCeilingError,
  BudgetVersionNotEditableError,
  BudgetVersionNotFoundError,
  BudgetYearEndedError,
} from '../budget/budget.errors';
import {
  annualCheck,
  effectiveReserveOf,
  isEditable,
  versionAttachmentMissing,
  yearHasEnded,
} from '../budget/budget.policy';
import { BudgetFactsRepo } from '../budget/budget-facts.repo';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { VersionRepo, type VersionRecord } from '../budget/version.repo';
import { versionSubmissionRefusal } from '../cycle/cycle.policy';
import { CycleRepo, type CycleRecord } from '../cycle/cycle.repo';

/**
 * How a change of a version gets hold of it: the row is locked, and what Finance may no longer change is refused in a fixed
 * order, so the answer does not depend on whether the closure of the year has run. A version of a fiscal year that has ended is
 * never changed (`BUDGET.YEAR_ENDED`, `QĐ-91c`); then only a draft, or one sent back to Finance, is changed, and not the draft that
 * a withdrawn or given-back proposal left behind.
 */
@Injectable()
export class VersionAccessService {
  constructor(
    private readonly versions: VersionRepo,
    private readonly facts: BudgetFactsService,
    private readonly cycles: CycleRepo,
    private readonly budgetFacts: BudgetFactsRepo,
  ) {}

  /** Only Finance changes a version. */
  begin(actor: AuthenticatedPrincipal): void {
    this.facts.requireFinance(actor);
  }

  /**
   * The spending approver who works, with the row of the grant locked `FOR SHARE` until the transaction ends: what a sending reads before
   * it locks a proposal or a version, so that a revocation that is being made and the sending take turns (`M6`).
   */
  usableApproverLocked(tx: DbTx): Promise<string | null> {
    return this.facts.usableSpendingApproverEmployeeId(tx, { forShare: true });
  }

  /** The version as it is in the transaction. Throws BudgetVersionNotFoundError. */
  async requireIn(tx: DbTx, id: string): Promise<VersionRecord> {
    const version = await this.versions.findById(id, tx);
    if (!version) throw new BudgetVersionNotFoundError();

    return version;
  }

  /** The version, locked, if Finance may still change it. Throws BudgetVersionNotFoundError, BudgetYearEndedError, BudgetVersionNotEditableError. */
  async lockEditable(tx: DbTx, id: string): Promise<VersionRecord> {
    const version = await this.lockOfOpenYear(tx, id);
    if (!isEditable(version.state, version.detachedAt !== null)) throw new BudgetVersionNotEditableError(version.state);

    return version;
  }

  /** The version, locked, if its fiscal year is still open; the state is left to the caller. */
  async lockOfOpenYear(tx: DbTx, id: string): Promise<VersionRecord> {
    const version = await this.versions.lockById(tx, id);
    if (!version) throw new BudgetVersionNotFoundError();
    const today = await this.facts.today(new Date(), tx);
    if (yearHasEnded(version.year, today)) throw new BudgetYearEndedError(version.year);

    return version;
  }

  /**
   * The cycle of the version's year, locked `FOR UPDATE` before any proposal or version row (the order of the module: cycle, proposal,
   * version, year), so that two sendings of two departments take turns and cannot both pass the annual check. Null for a year that
   * has ended (the sending is refused as ended later). Throws BudgetCycleNotOpenError.
   */
  async lockCycleOf(tx: DbTx, version: Pick<VersionRecord, 'organizationId' | 'year'>): Promise<CycleRecord | null> {
    const today = await this.facts.today(new Date(), tx);
    if (yearHasEnded(version.year, today)) return null;
    const cycle = await this.cycles.lockByYear(tx, version.organizationId, version.year, 'UPDATE');
    const refusal = versionSubmissionRefusal(cycle, today);
    if (refusal === 'NOT_OPEN') throw new BudgetCycleNotOpenError(version.year);
    if (refusal === 'NOT_LOCKED') throw new BudgetCycleNotLockedError(version.year);

    return cycle;
  }

  /**
   * The cycle of the version's year, locked `FOR UPDATE` before any version of it (the order of the module), whatever its state: a decision on a
   * version that waits makes the check of the ceiling again, it does not take work in. Null for a year with no cycle.
   */
  lockCycleOfYear(tx: DbTx, version: Pick<VersionRecord, 'organizationId' | 'year'>): Promise<CycleRecord | null> {
    return this.cycles.lockByYear(tx, version.organizationId, version.year, 'UPDATE');
  }

  /** One file at least explains a version that is sent (`QĐ-111ac`); a draft is saved without one. Throws BudgetVersionAttachmentRequiredError. */
  async requireExplained(tx: DbTx, versionId: string, options?: { formIsCycleFile: boolean }): Promise<void> {
    if (options?.formIsCycleFile) return;
    if (versionAttachmentMissing(await this.versions.countAttachedFiles(tx, versionId))) {
      throw new BudgetVersionAttachmentRequiredError();
    }
  }

  /**
   * The versions of the year, this one in the place of its own Cost Center's, add up to no more than the annual ceiling less the
   * shared-pool reserve (`R-I06`). Nothing to check without a cycle (a year that has ended). Throws BudgetOverAnnualCeilingError and
   * BudgetCycleCurrencyMismatchError.
   */
  async requireWithinAnnualCeiling(tx: DbTx, cycle: CycleRecord | null, version: VersionRecord): Promise<void> {
    if (cycle === null) return;
    const reserve = effectiveReserveOf(
      cycle.sharedPoolReserveMinor,
      await this.budgetFacts.sharedPoolDeltaOfYear(cycle.organizationId, cycle.year, tx),
    );
    const availableMinor = cycle.annualCeilingMinor - (reserve ?? 0n);
    const counted = await this.countedWithAdjustments(tx, version);
    const verdict = annualCheck({
      cycleCurrency: cycle.currency,
      availableMinor,
      counted: counted.filter((other) => other.id !== version.id),
      sending: version,
    });
    if (verdict.kind === 'CURRENCY') throw new BudgetCycleCurrencyMismatchError(cycle.currency, verdict.currency);
    if (verdict.kind === 'OVER') throw new BudgetOverAnnualCeilingError(verdict.gapMinor, availableMinor);
  }

  /**
   * The versions that count towards the ceiling, the approved ones with the adjustments approved for them (`AD-1`, `QĐ-111ag`): what the Cost Centers hold together is
   * what the ceiling is checked against, and an adjustment moves money between them without leaving the ceiling.
   */
  private async countedWithAdjustments(tx: DbTx, version: VersionRecord): Promise<VersionRecord[]> {
    const counted = await this.versions.countedInYear(version.organizationId, version.year, tx);
    const approved = new Map<string, string>();
    for (const one of counted) if (one.state === 'APPROVED') approved.set(one.costCenterId, one.id);
    const deltas = await this.budgetFacts.adjustmentsOf(version.year, approved, tx);

    return counted.map((one) =>
      one.state === 'APPROVED' && deltas.has(one.costCenterId)
        ? { ...one, baseMinor: one.baseMinor + (deltas.get(one.costCenterId) as bigint) }
        : one,
    );
  }
}
