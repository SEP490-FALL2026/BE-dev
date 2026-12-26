import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { normalizeAccountIdentifier } from '../../licensing/public/account-identifier.policy';
import { AiUsageAccountRepo } from './ai-usage-account.repo';
import type { AcceptedUsageRow } from './ai-usage-day.policy';

/** Stores per-account breakdown rows for accepted `(tool, date)` rows after day-level merge completes. */
@Injectable()
export class AiUsageAccountService {
  constructor(private readonly repo: AiUsageAccountRepo) {}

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
}
