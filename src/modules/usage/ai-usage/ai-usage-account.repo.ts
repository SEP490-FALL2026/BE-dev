import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AiToolKey } from '../allowlist/allowlist.policy';

export interface AccountUpsertRow {
  tool: AiToolKey;
  date: BusinessDate;
  accountRef: string;
  email: string | null;
  responses: number;
  totalTokens: number;
}

/** Order-independent persistence for `ai_usage_account_days`, locked in `(tool, usage_date, account_ref)` order. */
@Injectable()
export class AiUsageAccountRepo {
  async upsertAccounts(tx: DbTx, registrationId: string, rows: readonly AccountUpsertRow[]): Promise<Set<string>> {
    if (rows.length === 0) return new Set();
    const ordered = [...rows].sort((a, b) => {
      if (a.tool !== b.tool) return a.tool.localeCompare(b.tool);
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.accountRef.localeCompare(b.accountRef);
    });

    const changed = await tx.$queryRaw<{ tool: string; usage_date: Date }[]>`
      INSERT INTO ai_usage_account_days (registration_id, tool, usage_date, account_ref, email, email_conflicted, responses, total_tokens)
      SELECT ${registrationId}::uuid, v.tool::"AiToolKey", v.usage_date::date, v.account_ref, v.email, false, v.responses, v.total_tokens::bigint
        FROM unnest(
          ${ordered.map((row) => row.tool)}::text[],
          ${ordered.map((row) => row.date)}::text[],
          ${ordered.map((row) => row.accountRef)}::text[],
          ${ordered.map((row) => row.email)}::text[],
          ${ordered.map((row) => row.responses)}::int[],
          ${ordered.map((row) => String(row.totalTokens))}::text[]
        ) AS v(tool, usage_date, account_ref, email, responses, total_tokens)
      ON CONFLICT (registration_id, tool, usage_date, account_ref) DO UPDATE SET
        email = CASE
          WHEN ai_usage_account_days.email_conflicted THEN NULL
          WHEN ai_usage_account_days.email IS NOT NULL AND EXCLUDED.email IS NOT NULL AND ai_usage_account_days.email <> EXCLUDED.email THEN NULL
          ELSE COALESCE(ai_usage_account_days.email, EXCLUDED.email)
        END,
        email_conflicted = ai_usage_account_days.email_conflicted
          OR (ai_usage_account_days.email IS NOT NULL AND EXCLUDED.email IS NOT NULL AND ai_usage_account_days.email <> EXCLUDED.email),
        responses = GREATEST(ai_usage_account_days.responses, EXCLUDED.responses),
        total_tokens = GREATEST(ai_usage_account_days.total_tokens, EXCLUDED.total_tokens),
        received_at = now()
      WHERE EXCLUDED.responses > ai_usage_account_days.responses
         OR EXCLUDED.total_tokens > ai_usage_account_days.total_tokens
         OR (NOT ai_usage_account_days.email_conflicted AND ai_usage_account_days.email IS NULL AND EXCLUDED.email IS NOT NULL)
         OR (NOT ai_usage_account_days.email_conflicted AND ai_usage_account_days.email IS NOT NULL AND EXCLUDED.email IS NOT NULL
             AND ai_usage_account_days.email <> EXCLUDED.email)
      RETURNING tool, usage_date`;

    return new Set(changed.map((row) => `${row.tool}|${row.usage_date.toISOString().slice(0, 10)}`));
  }
}
