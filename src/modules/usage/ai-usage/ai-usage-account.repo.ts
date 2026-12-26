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

export interface UsageAccountDayRow {
  registrationId: string;
  tool: AiToolKey;
  date: BusinessDate;
  accountRef: string;
  email: string | null;
  emailConflicted: boolean;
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

  /** Reads account rows for a page of `(registrationId, tool, date)` keys, sorted per SPEC §3. */
  async findForDays(
    tx: DbTx,
    keys: readonly { registrationId: string; tool: AiToolKey; date: BusinessDate }[],
  ): Promise<UsageAccountDayRow[]> {
    if (keys.length === 0) return [];
    const rows = await tx.$queryRaw<
      Array<{
        registration_id: string;
        tool: AiToolKey;
        usage_date: string;
        account_ref: string;
        email: string | null;
        email_conflicted: boolean;
        responses: number;
        total_tokens: number;
      }>
    >`
      SELECT a.registration_id, a.tool::text AS tool, to_char(a.usage_date, 'YYYY-MM-DD') AS usage_date,
             a.account_ref, a.email, a.email_conflicted, a.responses, a.total_tokens::double precision AS total_tokens
        FROM ai_usage_account_days a
        JOIN unnest(
          ${keys.map((k) => k.registrationId)}::uuid[],
          ${keys.map((k) => k.tool)}::text[],
          ${keys.map((k) => k.date)}::date[]
        ) AS k(registration_id, tool, usage_date)
          ON a.registration_id = k.registration_id AND a.tool = k.tool::"AiToolKey" AND a.usage_date = k.usage_date
       ORDER BY a.responses DESC, a.email ASC NULLS LAST, a.account_ref ASC`;

    return rows.map((row) => ({
      registrationId: row.registration_id,
      tool: row.tool,
      date: row.usage_date,
      accountRef: row.account_ref,
      email: row.email,
      emailConflicted: row.email_conflicted,
      responses: row.responses,
      totalTokens: row.total_tokens,
    }));
  }
}
