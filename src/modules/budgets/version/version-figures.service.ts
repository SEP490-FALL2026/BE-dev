import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { VersionPatchDto } from '../budget/budget.dto';
import { BudgetBaseReasonRequiredError, BudgetBelowCarriedOverError } from '../budget/budget.errors';
import { belowCarriedOver, versionFiguresOf } from '../budget/budget.policy';
import { BudgetFactsService } from '../budget/budget-facts.service';
import { CarriedOverContributions } from '../public/budgets.extension-points';
import type { VersionPatch, VersionRecord } from '../budget/version.repo';

type MoneyBody = { amount: string; currency?: string };

/**
 * The figures of a version as Finance gives them (`US-06-09`, `QĐ-111ac`): the base (filled in with what the Cost Center carries into the
 * year when none is given) and the reserve as an amount, one amount for the whole year (no quarters). Throws the money errors.
 */
@Injectable()
export class VersionFigures {
  constructor(
    private readonly facts: BudgetFactsService,
    private readonly carried: CarriedOverContributions,
  ) {}

  /** What the Cost Center carries into the year, as the contexts that add it say; zero when none does. */
  async carriedOverOf(costCenterId: string, year: number, tx?: DbTx): Promise<bigint> {
    return (await this.carried.totals([costCenterId], year, tx)).get(costCenterId) ?? 0n;
  }

  /** Refuses any version write whose base + reserve falls below what approved requests already carry into the year (`SPEC §4.2.3`). */
  requireCoversCarriedOver(baseMinor: bigint, reserveMinor: bigint, carriedOverMinor: bigint): void {
    if (belowCarriedOver({ baseMinor, reserveMinor }, carriedOverMinor)) {
      throw new BudgetBelowCarriedOverError(carriedOverMinor, baseMinor + reserveMinor);
    }
  }

  /** The figures of a new version: what Finance gave, the base carried over when it gave none, and a reserve of 0 when it typed none. */
  async figures(
    tx: DbTx,
    currency: string,
    input: {
      base?: MoneyBody | undefined;
      reserve?: MoneyBody | undefined;
      reserveReason?: string | undefined;
      /** What the Cost Center carries into the year: the base when Finance gives none. */
      carriedOverMinor: bigint;
    },
  ) {
    const figures = versionFiguresOf({
      ...(input.base ? { baseMinor: await this.facts.money(input.base, currency, 'base', tx) } : {}),
      ...(input.reserve ? { reserveMinor: await this.facts.money(input.reserve, currency, 'reserve', tx) } : {}),
      carriedOverMinor: input.carriedOverMinor,
    });
    this.requireCoversCarriedOver(figures.baseMinor, figures.reserveMinor, input.carriedOverMinor);

    return { ...figures, reserveReason: input.reserveReason?.trim() || null };
  }

  /** What an edit of a version changes, in money; rejects a total below carriedOver (`SPEC §4.2.3, §5`). */
  async patchOf(
    tx: DbTx,
    version: VersionRecord,
    patch: VersionPatchDto,
    costCenterId: string,
    year: number,
  ): Promise<VersionPatch> {
    const next: VersionPatch = {};
    await this.moneyPatch(tx, version, patch, next);
    if (next.baseMinor !== undefined || next.reserveMinor !== undefined) {
      const carriedOverMinor = await this.carriedOverOf(costCenterId, year, tx);
      this.requireCoversCarriedOver(
        next.baseMinor ?? version.baseMinor,
        next.reserveMinor ?? version.reserveMinor,
        carriedOverMinor,
      );
    }
    if (patch.reserveReason !== undefined) next.reserveReason = patch.reserveReason?.trim() || null;

    return next;
  }

  /** The base and the reserve of an edit: the base moves with its reason, the reserve only when Finance types it (budget-lite H1). */
  private async moneyPatch(
    tx: DbTx,
    version: VersionRecord,
    patch: VersionPatchDto,
    next: VersionPatch,
  ): Promise<void> {
    const reporting = version.currency;
    if (patch.base) next.baseMinor = await this.facts.money(patch.base, reporting, 'base', tx);
    // The base moves only with the reason why (`QĐ-100v`): a base the draft already has needs none.
    if (next.baseMinor !== undefined && next.baseMinor !== version.baseMinor) {
      const reason = patch.baseReason?.trim();
      if (!reason) throw new BudgetBaseReasonRequiredError();
      next.baseReason = reason;
    }
    if (patch.reserve) next.reserveMinor = await this.facts.money(patch.reserve, reporting, 'reserve', tx);
  }
}
