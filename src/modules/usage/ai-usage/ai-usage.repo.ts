import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AiToolKey } from '../allowlist/allowlist.policy';
import type { AcceptedUsageRow } from './ai-usage-day.policy';

export interface UpsertContext {
  organizationId: string;
  deviceId: string;
  registrationId: string;
  credentialId: string;
  generatedAt: Date;
}

export interface UsageDayRow {
  usageDate: Date;
  tool: AiToolKey;
  applicationId: string;
  coverage: 'COVERED' | 'PARTIAL' | 'NOT_OBSERVABLE';
  responses: number;
  attributedResponses: number;
  totalTokens: number;
  generatedAt: Date;
  registrationId: string;
}

export interface UsageFilter {
  deviceId: string;
  /** Only these registrations (the machines a person held); every registration of the machine when absent. */
  registrationIds?: readonly string[] | undefined;
  from?: BusinessDate | undefined;
  to?: BusinessDate | undefined;
}

function whereOf(filter: UsageFilter): Prisma.Sql {
  const conditions = [Prisma.sql`device_id = ${filter.deviceId}::uuid`];
  if (filter.registrationIds)
    conditions.push(Prisma.sql`registration_id = ANY(${[...filter.registrationIds]}::uuid[])`);
  if (filter.from) conditions.push(Prisma.sql`usage_date >= ${filter.from}::date`);
  if (filter.to) conditions.push(Prisma.sql`usage_date <= ${filter.to}::date`);

  return Prisma.join(conditions, ' AND ');
}

/** The usage of AI tools, one row for each (registration, tool, day). */
@Injectable()
export class AiUsageRepo {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Merges the accepted days in one statement, keeping the highest counts ever received for each (registration, tool, day) regardless of
   * `generated_at`: strictly higher counts take the incoming coverage; equal counts take the stronger coverage (`COVERED` < `PARTIAL` <
   * `NOT_OBSERVABLE`, so SQL `LEAST`); mixed higher/lower counts take per-field maxima with `PARTIAL`; lower counts leave the row intact.
   * Only rows whose counts or coverage changed are returned (`ACCEPTED`). The second statement advances `generated_at` to the greater
   * instant for every pair in the batch (rows are already locked in fixed order by the first statement, so no deadlock).
   */
  async upsertDays(
    tx: DbTx,
    context: UpsertContext,
    rows: readonly (AcceptedUsageRow & { date: BusinessDate })[],
  ): Promise<Set<string>> {
    if (rows.length === 0) return new Set();
    const ordered = [...rows].sort((a, b) =>
      a.tool === b.tool ? a.date.localeCompare(b.date) : a.tool.localeCompare(b.tool),
    );
    const changed = await tx.$queryRaw<{ tool: string; usage_date: Date }[]>`
      INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id, usage_date,
                                 coverage, responses, attributed_responses, total_tokens, generated_at, content_hash)
      SELECT gen_random_uuid(), ${context.organizationId}::uuid, ${context.deviceId}::uuid, ${context.registrationId}::uuid,
             ${context.credentialId}::uuid, v.tool::"AiToolKey", v.application_id::uuid, v.usage_date::date,
             v.coverage::"UsageCoverage", v.responses, v.attributed_responses, v.total_tokens::bigint, ${context.generatedAt}, v.content_hash
        FROM unnest(
          ${ordered.map((row) => row.tool)}::text[], ${ordered.map((row) => row.applicationId)}::text[],
          ${ordered.map((row) => row.date)}::text[], ${ordered.map((row) => row.coverage)}::text[],
          ${ordered.map((row) => row.responses)}::int[], ${ordered.map((row) => row.attributedResponses)}::int[],
          ${ordered.map((row) => String(row.totalTokens))}::text[], ${ordered.map((row) => row.contentHash)}::text[]
        ) AS v(tool, application_id, usage_date, coverage, responses, attributed_responses, total_tokens, content_hash)
      ON CONFLICT (registration_id, tool, usage_date) DO UPDATE SET
        credential_id = EXCLUDED.credential_id, application_id = EXCLUDED.application_id,
        coverage = CASE
          WHEN (EXCLUDED.responses > ai_usage_days.responses AND EXCLUDED.total_tokens < ai_usage_days.total_tokens)
            OR (EXCLUDED.responses < ai_usage_days.responses AND EXCLUDED.total_tokens > ai_usage_days.total_tokens)
            THEN 'PARTIAL'::"UsageCoverage"
          WHEN EXCLUDED.responses > ai_usage_days.responses OR EXCLUDED.total_tokens > ai_usage_days.total_tokens
            THEN EXCLUDED.coverage
          ELSE LEAST(ai_usage_days.coverage, EXCLUDED.coverage)
        END,
        responses = GREATEST(ai_usage_days.responses, EXCLUDED.responses),
        attributed_responses = GREATEST(ai_usage_days.responses, EXCLUDED.responses) -
          GREATEST(ai_usage_days.responses - ai_usage_days.attributed_responses, EXCLUDED.responses - EXCLUDED.attributed_responses),
        total_tokens = GREATEST(ai_usage_days.total_tokens, EXCLUDED.total_tokens),
        generated_at = GREATEST(ai_usage_days.generated_at, EXCLUDED.generated_at),
        content_hash = encode(sha256(convert_to(
          (CASE
            WHEN (EXCLUDED.responses > ai_usage_days.responses AND EXCLUDED.total_tokens < ai_usage_days.total_tokens)
              OR (EXCLUDED.responses < ai_usage_days.responses AND EXCLUDED.total_tokens > ai_usage_days.total_tokens)
              THEN 'PARTIAL'
            WHEN EXCLUDED.responses > ai_usage_days.responses OR EXCLUDED.total_tokens > ai_usage_days.total_tokens
              THEN EXCLUDED.coverage::text
            ELSE LEAST(ai_usage_days.coverage, EXCLUDED.coverage)::text
          END) || '|' || GREATEST(ai_usage_days.responses, EXCLUDED.responses)::text
               || '|' || GREATEST(ai_usage_days.total_tokens, EXCLUDED.total_tokens)::text,
          'UTF8')), 'hex'),
        received_at = now()
      WHERE EXCLUDED.responses > ai_usage_days.responses OR EXCLUDED.total_tokens > ai_usage_days.total_tokens
         OR (EXCLUDED.responses = ai_usage_days.responses AND EXCLUDED.total_tokens = ai_usage_days.total_tokens
             AND EXCLUDED.coverage < ai_usage_days.coverage)
      RETURNING tool, usage_date`;

    const unattributedChanged = await this.widenUnattributedAndGeneratedAt(tx, context, ordered);

    return new Set(
      [...changed, ...unattributedChanged].map((row) => `${row.tool}|${row.usage_date.toISOString().slice(0, 10)}`),
    );
  }

  /** Returns `tool|YYYY-MM-DD` keys whose stored post-merge `responses > 0` inside the caller's transaction. */
  async findPositiveDays(
    tx: DbTx,
    registrationId: string,
    keys: readonly { tool: AiToolKey; date: BusinessDate }[],
  ): Promise<Set<string>> {
    if (keys.length === 0) return new Set();
    const rows = await tx.$queryRaw<{ tool: string; usage_date: string }[]>`
      SELECT d.tool::text AS tool, to_char(d.usage_date, 'YYYY-MM-DD') AS usage_date
        FROM ai_usage_days d
        JOIN unnest(
          ${keys.map((key) => key.tool)}::text[],
          ${keys.map((key) => key.date)}::date[]
        ) AS k(tool, usage_date)
          ON d.tool = k.tool::"AiToolKey" AND d.usage_date = k.usage_date
       WHERE d.registration_id = ${registrationId}::uuid
         AND d.responses > 0`;

    return new Set(rows.map((row) => `${row.tool}|${row.usage_date}`));
  }

  private async widenUnattributedAndGeneratedAt(
    tx: DbTx,
    context: UpsertContext,
    ordered: readonly (AcceptedUsageRow & { date: BusinessDate })[],
  ): Promise<{ tool: string; usage_date: Date }[]> {
    // When lower or equal counts raise the unattributed part, widen unattributed without touching coverage.
    const unattributedChanged = await tx.$queryRaw<{ tool: string; usage_date: Date }[]>`
      UPDATE ai_usage_days d
         SET attributed_responses = d.responses - v.unattributed,
             received_at = now()
        FROM unnest(
          ${ordered.map((row) => row.tool)}::text[],
          ${ordered.map((row) => row.date)}::text[],
          ${ordered.map((row) => row.responses - row.attributedResponses)}::int[]
        ) AS v(tool, usage_date, unattributed)
       WHERE d.registration_id = ${context.registrationId}::uuid
         AND d.tool = v.tool::"AiToolKey"
         AND d.usage_date = v.usage_date::date
         AND d.responses - d.attributed_responses < v.unattributed
      RETURNING d.tool, d.usage_date`;

    // Advance generated_at to the latest build instant seen for every pair in the batch (the rows are already locked above).
    await tx.$executeRaw`
      UPDATE ai_usage_days d SET generated_at = ${context.generatedAt}
        FROM unnest(${ordered.map((row) => row.tool)}::text[], ${ordered.map((row) => row.date)}::text[]) AS v(tool, usage_date)
       WHERE d.registration_id = ${context.registrationId}::uuid AND d.tool = v.tool::"AiToolKey"
         AND d.usage_date = v.usage_date::date AND d.generated_at < ${context.generatedAt}`;

    return unattributedChanged;
  }

  /** Runs read statements inside a single RepeatableRead snapshot. */
  inRepeatableRead<T>(work: (tx: DbTx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work(tx), { isolationLevel: 'RepeatableRead' });
  }

  /** A page of the days counted on a machine, newest day first, with the total of the same snapshot. */
  async page(
    filter: UsageFilter,
    skip: number,
    take: number,
    tx?: DbTx,
  ): Promise<{ rows: UsageDayRow[]; total: number }> {
    const read = async (client: DbTx) => {
      const rows = await client.$queryRaw<UsageDayRow[]>`
        SELECT usage_date AS "usageDate", tool, application_id AS "applicationId", coverage, responses,
               attributed_responses AS "attributedResponses", total_tokens::double precision AS "totalTokens",
               generated_at AS "generatedAt", registration_id AS "registrationId"
          FROM ai_usage_days WHERE ${whereOf(filter)}
         ORDER BY usage_date DESC, tool, id LIMIT ${take} OFFSET ${skip}`;
      const counted = await client.$queryRaw<
        { total: bigint }[]
      >`SELECT count(*) AS total FROM ai_usage_days WHERE ${whereOf(filter)}`;

      return { rows, total: Number(counted[0]?.total ?? 0n) };
    };

    return tx ? read(tx) : this.inRepeatableRead(read);
  }

  /** Distinct registration ids among `registrationIds` that have at least one stored row for `tool` in `[from, to]`. */
  async registrationsWithToolUsage(
    tx: DbTx,
    input: {
      registrationIds: readonly string[];
      tool: AiToolKey;
      from: BusinessDate;
      to: BusinessDate;
    },
  ): Promise<string[]> {
    if (input.registrationIds.length === 0) return [];
    const rows = await tx.$queryRaw<{ registration_id: string }[]>`
      SELECT DISTINCT registration_id
        FROM ai_usage_days
       WHERE registration_id = ANY(${[...input.registrationIds]}::uuid[])
         AND tool = ${input.tool}::"AiToolKey"
         AND usage_date >= ${input.from}::date
         AND usage_date <= ${input.to}::date`;

    return rows.map((row) => row.registration_id);
  }

  /**
   * Deletes daily collector rows for `(registrationIds, tool, [from, to])`, locking rows first in the same
   * `(registration_id, tool, usage_date)` order as collector batch upserts; child `ai_usage_account_days` rows cascade.
   */
  async deleteDays(
    tx: DbTx,
    input: {
      registrationIds: readonly string[];
      tool: AiToolKey;
      from: BusinessDate;
      to: BusinessDate;
    },
  ): Promise<{ deletedCount: number; affectedRegistrationIds: string[] }> {
    if (input.registrationIds.length === 0) return { deletedCount: 0, affectedRegistrationIds: [] };
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
        FROM ai_usage_days
       WHERE registration_id = ANY(${[...input.registrationIds]}::uuid[])
         AND tool = ${input.tool}::"AiToolKey"
         AND usage_date >= ${input.from}::date
         AND usage_date <= ${input.to}::date
       ORDER BY registration_id, tool, usage_date
       FOR UPDATE`;
    if (locked.length === 0) return { deletedCount: 0, affectedRegistrationIds: [] };
    const deleted = await tx.$queryRaw<{ id: string; registration_id: string }[]>`
      DELETE FROM ai_usage_days
       WHERE id = ANY(${locked.map((row) => row.id)}::uuid[])
       RETURNING id, registration_id`;

    return {
      deletedCount: deleted.length,
      affectedRegistrationIds: [...new Set(deleted.map((row) => row.registration_id))],
    };
  }

  /** All collected usage days across `registrationIds`, oldest first. */
  async allOfRegistrations(registrationIds: readonly string[], tx?: DbTx): Promise<UsageDayRow[]> {
    if (registrationIds.length === 0) return [];
    const read = async (client: DbTx) =>
      client.$queryRaw<UsageDayRow[]>`
        SELECT usage_date AS "usageDate", tool, application_id AS "applicationId", coverage, responses,
               attributed_responses AS "attributedResponses", total_tokens::double precision AS "totalTokens",
               generated_at AS "generatedAt", registration_id AS "registrationId"
          FROM ai_usage_days
         WHERE registration_id = ANY(${[...registrationIds]}::uuid[])
         ORDER BY usage_date ASC, tool ASC, id ASC`;

    return tx ? read(tx) : this.inRepeatableRead(read);
  }
}
