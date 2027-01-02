import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export const VENDOR_USAGE_RETENTION_BATCH = 5000;

export interface LeaverRetentionTarget {
  employeeId: string;
  leftOn: BusinessDate;
}

/**
 * Shared CTE resolving identifiers owned by leavers:
 * active mapping (`ended_at IS NULL`) takes precedence; otherwise the latest ended mapping wins.
 * Any `EMAIL` identifier in `excludedEmails` (work email of an employee outside this leaver batch, `D02-23`) is omitted.
 */
function leaverIdentifiersCte(
  organizationId: string,
  leavers: readonly LeaverRetentionTarget[],
  excludedEmails: readonly string[] = [],
): Prisma.Sql {
  const employeeIds = leavers.map((leaver) => leaver.employeeId);
  const leftOns = leavers.map((leaver) => leaver.leftOn);
  const excluded = [...excludedEmails];

  return Prisma.sql`
    WITH leavers AS (
      SELECT employee_id, left_on::date AS left_on
        FROM unnest(${employeeIds}::uuid[], ${leftOns}::text[]) AS t(employee_id, left_on)
    ),
    latest_mapping AS (
      SELECT DISTINCT ON (organization_id, application_id, identifier_type, normalized_identifier)
             organization_id, application_id, identifier_type, normalized_identifier, employee_id
        FROM usage_identity_mappings
       WHERE organization_id = ${organizationId}::uuid
       ORDER BY organization_id, application_id, identifier_type, normalized_identifier,
                (ended_at IS NULL) DESC, ended_at DESC NULLS FIRST, created_at DESC, id DESC
    ),
    leaver_identifiers AS (
      SELECT m.application_id, m.identifier_type, m.normalized_identifier, l.left_on
        FROM latest_mapping m
        JOIN leavers l ON l.employee_id = m.employee_id
       WHERE NOT (m.identifier_type = 'EMAIL' AND m.normalized_identifier = ANY(${excluded}::text[]))
    )`;
}

function closedImportCondition(now: Date): Prisma.Sql {
  return Prisma.sql`(i.status IN ('COMPLETED', 'CANCELLED')
    OR (i.status = 'PREVIEW' AND i.expires_at <= ${now}::timestamptz - interval '1 day'))`;
}

@Injectable()
export class VendorUsageRetentionRepo {
  /** Deletes up to one batch of vendor activity days strictly before `cutoff` (including superseded rows). */
  deleteDaysBefore(tx: DbTx, organizationId: string, cutoff: BusinessDate): Promise<number> {
    return tx.$executeRaw(Prisma.sql`
      DELETE FROM usage_activity_days WHERE id IN (
        SELECT id FROM usage_activity_days
         WHERE organization_id = ${organizationId}::uuid AND activity_date < ${cutoff}::date
         ORDER BY activity_date, id
         LIMIT ${VENDOR_USAGE_RETENTION_BATCH}
         FOR UPDATE SKIP LOCKED)`);
  }

  /** Distinct normalized EMAIL identifiers whose latest mapping resolves to one of `leavers`. */
  async leaverEmailIdentifiers(
    tx: DbTx,
    organizationId: string,
    leavers: readonly LeaverRetentionTarget[],
  ): Promise<string[]> {
    if (leavers.length === 0) return [];
    const rows = await tx.$queryRaw<Array<{ normalized_identifier: string }>>(Prisma.sql`
      ${leaverIdentifiersCte(organizationId, leavers)}
      SELECT DISTINCT normalized_identifier
        FROM leaver_identifiers
       WHERE identifier_type = 'EMAIL'`);

    return rows.map((row) => row.normalized_identifier);
  }

  /** Deletes up to one batch of vendor activity days belonging to leavers, capped at `leftOn` for both active and ended mappings (`D02-15`). */
  async deleteDaysOfLeavers(
    tx: DbTx,
    organizationId: string,
    leavers: readonly LeaverRetentionTarget[],
    excludedEmails: readonly string[] = [],
  ): Promise<number> {
    if (leavers.length === 0) return 0;

    return tx.$executeRaw(Prisma.sql`
      ${leaverIdentifiersCte(organizationId, leavers, excludedEmails)}
      DELETE FROM usage_activity_days WHERE id IN (
        SELECT d.id
          FROM usage_activity_days d
          JOIN leaver_identifiers li
            ON li.application_id = d.application_id
           AND li.identifier_type = d.identifier_type
           AND li.normalized_identifier = d.normalized_identifier
         WHERE d.organization_id = ${organizationId}::uuid
           AND (CASE WHEN d.basis = 'ACTIVE_IN_WINDOW' THEN coalesce(d.window_from, d.activity_date) ELSE d.activity_date END) <= li.left_on
         ORDER BY d.activity_date, d.id
         LIMIT ${VENDOR_USAGE_RETENTION_BATCH}
         FOR UPDATE OF d SKIP LOCKED)`);
  }

  /** Deletes up to one batch of raw import rows from closed imports whose `coverage_to` is strictly before `cutoff`. */
  deleteRowsOfImportsBefore(
    tx: DbTx,
    organizationId: string,
    cutoff: BusinessDate,
    now: Date = new Date(),
  ): Promise<number> {
    return tx.$executeRaw(Prisma.sql`
      DELETE FROM usage_import_rows WHERE (import_id, line_number) IN (
        SELECT r.import_id, r.line_number
          FROM usage_import_rows r
          JOIN usage_imports i ON i.id = r.import_id
         WHERE i.organization_id = ${organizationId}::uuid
           AND ${closedImportCondition(now)}
           AND i.coverage_to < ${cutoff}::date
         ORDER BY r.import_id, r.line_number
         LIMIT ${VENDOR_USAGE_RETENTION_BATCH}
         FOR UPDATE OF r SKIP LOCKED)`);
  }

  /** Deletes up to one batch of raw import rows from closed imports belonging to leavers, capped at `coverage_from <= leftOn` (`D02-15`). */
  async deleteRowsOfLeavers(
    tx: DbTx,
    organizationId: string,
    leavers: readonly LeaverRetentionTarget[],
    now: Date = new Date(),
    excludedEmails: readonly string[] = [],
  ): Promise<number> {
    if (leavers.length === 0) return 0;

    return tx.$executeRaw(Prisma.sql`
      ${leaverIdentifiersCte(organizationId, leavers, excludedEmails)}
      DELETE FROM usage_import_rows WHERE (import_id, line_number) IN (
        SELECT r.import_id, r.line_number
          FROM usage_import_rows r
          JOIN usage_imports i ON i.id = r.import_id
          JOIN usage_sources s ON s.id = i.source_id
          JOIN leaver_identifiers li
            ON li.application_id = s.application_id
           AND li.identifier_type = s.identifier_type
           AND li.normalized_identifier = r.identifier_normalized
         WHERE i.organization_id = ${organizationId}::uuid
           AND ${closedImportCondition(now)}
           AND i.coverage_from <= li.left_on
         ORDER BY r.import_id, r.line_number
         LIMIT ${VENDOR_USAGE_RETENTION_BATCH}
         FOR UPDATE OF r SKIP LOCKED)`);
  }
}
