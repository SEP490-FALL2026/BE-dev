import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { AiToolKey } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { normalizeAccountIdentifier } from '../../licensing/public/account-identifier.policy';
import { accountGroupOf, type AccountFacts } from '../account-usage/account-group.policy';
import { AccountOwnershipService } from '../account-usage/account-ownership.service';
import type { CollectorUsagePair } from '../public/usage.extension-points';
import { AiUsageAccountRepo } from './ai-usage-account.repo';
import type { AcceptedUsageRow } from './ai-usage-day.policy';

const EMPTY_FACTS: AccountFacts = {
  owners: [],
  mappedEmployeeId: null,
  mappingEnded: false,
  workEmailEmployeeId: null,
  onCompanyDomain: false,
};

const dayKey = (tool: string, date: BusinessDate): string => `${tool}|${date}`;
const factKey = (applicationId: string, email: string): string => `${applicationId}|${email}`;

/** Stores per-account breakdown rows and resolves affected `(applicationId, employeeId)` pairs after merge. */
@Injectable()
export class AiUsageAccountService {
  constructor(
    private readonly repo: AiUsageAccountRepo,
    private readonly ownership: AccountOwnershipService,
  ) {}

  store(
    tx: DbTx,
    registrationId: string,
    rows: readonly (AcceptedUsageRow & { date: BusinessDate })[],
  ): Promise<Set<string>> {
    const accountRows = rows.flatMap((row) =>
      row.accounts.map((account) => ({
        tool: row.tool,
        date: row.date,
        accountRef: account.ref,
        email: account.email !== null ? normalizeAccountIdentifier(account.email) : null,
        responses: account.responses,
        totalTokens: account.totalTokens,
      })),
    );

    return this.repo.upsertAccounts(tx, registrationId, accountRows);
  }

  /**
   * Computes sorted, deduplicated `(applicationId, employeeId)` pairs from post-merge rows of changed positive `(tool, date)` entries:
   * the device holder(s) plus every employee credited by positive account breakdown rows (`SPEC-DOT-5 §4`).
   */
  async affectedPairs(
    tx: DbTx,
    registrationId: string,
    holderEmployeeIds: readonly string[],
    changedPositive: readonly { applicationId: string; tool: AiToolKey; date: BusinessDate }[],
  ): Promise<CollectorUsagePair[]> {
    if (changedPositive.length === 0 || holderEmployeeIds.length === 0) return [];
    const accountRows = await this.repo.findForDays(
      tx,
      changedPositive.map((row) => ({ registrationId, tool: row.tool, date: row.date })),
    );
    const appByDay = new Map(changedPositive.map((row) => [dayKey(row.tool, row.date), row.applicationId]));
    const positiveRows = accountRows.filter((row) => row.responses > 0);
    const factsMap = await this.loadFacts(positiveRows, appByDay, changedPositive, tx);

    const pairs = new Map<string, CollectorUsagePair>();
    const addPair = (applicationId: string, employeeId: string) => {
      pairs.set(`${applicationId}|${employeeId}`, { applicationId, employeeId });
    };
    for (const row of changedPositive) {
      for (const holderId of holderEmployeeIds) addPair(row.applicationId, holderId);
    }
    const primaryHolder = holderEmployeeIds[0];
    for (const row of positiveRows) {
      const applicationId = appByDay.get(dayKey(row.tool, row.date));
      if (!applicationId) continue;
      const facts = row.email === null ? EMPTY_FACTS : (factsMap.get(factKey(applicationId, row.email)) ?? EMPTY_FACTS);
      const { creditedEmployeeIds } = accountGroupOf({
        email: row.email,
        date: row.date,
        holderEmployeeId: primaryHolder,
        facts,
      });
      for (const employeeId of creditedEmployeeIds) addPair(applicationId, employeeId);
    }

    return [...pairs.values()].sort(
      (a, b) => a.applicationId.localeCompare(b.applicationId) || a.employeeId.localeCompare(b.employeeId),
    );
  }

  private async loadFacts(
    positiveRows: ReadonlyArray<{ tool: string; date: BusinessDate; email: string | null }>,
    appByDay: ReadonlyMap<string, string>,
    changedPositive: readonly { date: BusinessDate }[],
    tx: DbTx,
  ): Promise<Map<string, AccountFacts>> {
    const keys: Array<{ applicationId: string; email: string }> = [];
    for (const row of positiveRows) {
      if (row.email === null) continue;
      const applicationId = appByDay.get(dayKey(row.tool, row.date));
      if (applicationId) keys.push({ applicationId, email: row.email });
    }
    if (keys.length === 0) return new Map();
    const dates = changedPositive.map((row) => row.date).sort();

    return this.ownership.factsOf(keys, { from: dates[0], to: dates[dates.length - 1] }, tx);
  }
}
