import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { RowMeaning } from '../public/usage-evidence.types';
import { usageSourceTemplateJson } from '../vendor-source/vendor-source-template.json';
import { rowMeaningOf } from '../vendor-source/vendor-source.policy';
import type { UsageReportShape } from '../vendor-source/vendor-source.types';
import { MAX_ACTIVE_WINDOWS, type ActiveWindow } from './usage-employee.types';
import type { UsageRange } from './usage-overview.types';

/** A vendor source of the application, with how many days of the range the reports of its imports cover (a day once). */
export interface SourceCoverage {
  sourceId: string;
  name: string;
  rowMeaning: RowMeaning;
  coveredDays: number;
  updatedAt: Date | null;
}

/** One day a collector observed of a person's tool, the machines of that day together. */
export interface CollectorDayFacts {
  date: BusinessDate;
  tool: string;
  coverage: 'COVERED' | 'PARTIAL';
  active: boolean;
  responses: number;
  totalTokens: number;
  updatedAt: Date;
}

export interface PersonalVendorUsageRow {
  applicationId: string;
  reportedUntil: BusinessDate;
  activeDates: BusinessDate[];
  activeWindows: ActiveWindow[];
}

function personalVendorUsageSql(employeeId: string, cutoff: BusinessDate, timeZone: string): Prisma.Sql {
  return Prisma.sql`
    WITH active_apps AS (
      SELECT DISTINCT organization_id, application_id
        FROM usage_identity_mappings
       WHERE employee_id = ${employeeId}::uuid AND ended_at IS NULL
    ),
    reported AS (
      SELECT a.organization_id, a.application_id, max(i.coverage_to) AS reported_until
        FROM active_apps a
        JOIN usage_sources s ON s.organization_id = a.organization_id AND s.application_id = a.application_id
        JOIN usage_imports i ON i.source_id = s.id AND i.status = 'COMPLETED'
       GROUP BY a.organization_id, a.application_id
      HAVING max(i.coverage_to) >= ${cutoff}::date
    ),
    prev_owner AS (
      SELECT m.organization_id, m.application_id, m.identifier_type, m.normalized_identifier,
             max((o.ended_at AT TIME ZONE ${timeZone})::date) AS prev_ended_on
        FROM usage_identity_mappings m
        JOIN usage_identity_mappings o
          ON o.organization_id = m.organization_id AND o.application_id = m.application_id
         AND o.identifier_type = m.identifier_type AND o.normalized_identifier = m.normalized_identifier
         AND o.employee_id <> m.employee_id AND o.ended_at IS NOT NULL
       WHERE m.employee_id = ${employeeId}::uuid AND m.ended_at IS NULL
       GROUP BY m.organization_id, m.application_id, m.identifier_type, m.normalized_identifier
    ),
    matched AS (
      SELECT d.application_id, d.activity_date, d.window_from, d.basis,
             greatest(${cutoff}::date, coalesce(po.prev_ended_on + 1, ${cutoff}::date)) AS min_day
        FROM usage_identity_mappings m
        JOIN reported r ON r.organization_id = m.organization_id AND r.application_id = m.application_id
        LEFT JOIN prev_owner po
          ON po.organization_id = m.organization_id AND po.application_id = m.application_id
         AND po.identifier_type = m.identifier_type AND po.normalized_identifier = m.normalized_identifier
        JOIN usage_activity_days d
          ON d.organization_id = m.organization_id AND d.application_id = m.application_id
         AND d.identifier_type = m.identifier_type AND d.normalized_identifier = m.normalized_identifier
       WHERE m.employee_id = ${employeeId}::uuid AND m.ended_at IS NULL
         AND d.activity_date >= greatest(${cutoff}::date, coalesce(po.prev_ended_on + 1, ${cutoff}::date))
         AND d.superseded_by_import_id IS NULL
         AND d.event_class IN ('VALUE', 'PASSIVE')
    )
    SELECT r.application_id,
           to_char(r.reported_until, 'YYYY-MM-DD') AS reported_until,
           coalesce((SELECT array_agg(to_char(day, 'YYYY-MM-DD') ORDER BY day)
                       FROM (SELECT DISTINCT activity_date AS day FROM matched
                              WHERE application_id = r.application_id AND basis <> 'ACTIVE_IN_WINDOW') d), ARRAY[]::text[]) AS active_dates,
           coalesce((SELECT jsonb_agg(jsonb_build_object('from', to_char(from_day, 'YYYY-MM-DD'), 'to', to_char(to_day, 'YYYY-MM-DD')) ORDER BY from_day, to_day)
                       FROM (SELECT DISTINCT greatest(coalesce(window_from, activity_date), min_day) AS from_day, activity_date AS to_day
                               FROM matched WHERE application_id = r.application_id AND basis = 'ACTIVE_IN_WINDOW') w), '[]'::jsonb) AS active_windows
      FROM reported r ORDER BY r.application_id`;
}

/**
 * What the detail of one person's usage of one application reads beyond the series: for each source of the application how many days of the range its
 * reports cover, the days the person was active in each, and what the collector saw of them each day. Reads only, a fixed number of statements.
 */
@Injectable()
export class UsageEmployeeRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** The sources of the application, the newest first, at most `limit`, with the days of the range on or after `retentionCutoff` their completed reports cover. */
  async sourceCoverage(
    applicationId: string,
    range: UsageRange,
    limit: number,
    retentionCutoff: BusinessDate,
  ): Promise<SourceCoverage[]> {
    const effectiveFrom = retentionCutoff > range.from ? retentionCutoff : range.from;
    const rows = await this.prisma.$queryRaw<
      Array<{
        source_id: string;
        name: string;
        covered_days: number;
        updated_at: Date | null;
        report_shape: UsageReportShape;
        template: unknown;
        cap_member_list: boolean;
        cap_last_activity: boolean;
        cap_event_detail: boolean;
      }>
    >`
      SELECT s.id AS source_id, s.name, s.report_shape::text AS report_shape, s.template,
             s.cap_member_list, s.cap_last_activity, s.cap_event_detail,
             count(DISTINCT greatest(i.coverage_from, ${effectiveFrom}::date) + g.n)::int AS covered_days, max(i.confirmed_at) AS updated_at
        FROM usage_sources s
        LEFT JOIN usage_imports i ON i.source_id = s.id AND i.status = 'COMPLETED'
         AND ${effectiveFrom}::date <= ${range.effectiveTo}::date
         AND i.coverage_from <= ${range.effectiveTo}::date AND i.coverage_to >= ${effectiveFrom}::date
        LEFT JOIN LATERAL generate_series(0, least(i.coverage_to, ${range.effectiveTo}::date) - greatest(i.coverage_from, ${effectiveFrom}::date)) AS g(n) ON true
       WHERE s.application_id = ${applicationId}::uuid
       GROUP BY s.id, s.name, s.created_at
       ORDER BY s.created_at DESC, s.id
       LIMIT ${limit}`;

    return rows.map((row) => ({
      sourceId: row.source_id,
      name: row.name,
      rowMeaning: rowMeaningOf(row.report_shape, usageSourceTemplateJson.decode(row.template), {
        memberList: row.cap_member_list,
        lastActivity: row.cap_last_activity,
        eventDetail: row.cap_event_detail,
      }),
      coveredDays: row.covered_days,
      updatedAt: row.updated_at,
    }));
  }

  /** The days of the range the person was active in the application, for each source, through the mapping in force now (a login alone is not activity). */
  async vendorActiveDates(
    applicationId: string,
    employeeId: string,
    range: UsageRange,
  ): Promise<Array<{ sourceId: string; date: BusinessDate }>> {
    const rows = await this.prisma.$queryRaw<Array<{ source_id: string; day: string }>>`
      SELECT d.source_id, to_char(d.activity_date, 'YYYY-MM-DD') AS day
        FROM usage_identity_mappings m
        JOIN usage_activity_days d ON d.organization_id = m.organization_id AND d.application_id = m.application_id
         AND d.identifier_type = m.identifier_type AND d.normalized_identifier = m.normalized_identifier
       WHERE m.employee_id = ${employeeId}::uuid AND m.ended_at IS NULL AND m.application_id = ${applicationId}::uuid
         AND d.activity_date BETWEEN ${range.from}::date AND ${range.effectiveTo}::date
         AND d.basis <> 'ACTIVE_IN_WINDOW'
         AND d.superseded_by_import_id IS NULL AND d.event_class IN ('VALUE', 'PASSIVE')
       GROUP BY d.source_id, d.activity_date
       ORDER BY d.activity_date, d.source_id`;

    return rows.map((row) => ({ sourceId: row.source_id, date: row.day }));
  }

  async activeWindows(
    applicationIds: readonly string[],
    employeeId: string,
    range: UsageRange,
  ): Promise<Map<string, ActiveWindow[]>> {
    const byApplication = new Map<string, ActiveWindow[]>();
    if (applicationIds.length === 0) return byApplication;
    const rows = await this.prisma.$queryRaw<Array<{ application_id: string; from_day: string; to_day: string }>>`
      WITH windows AS (
        SELECT DISTINCT d.application_id, d.window_from, d.activity_date
          FROM usage_identity_mappings m
          JOIN usage_activity_days d ON d.organization_id = m.organization_id AND d.application_id = m.application_id
           AND d.identifier_type = m.identifier_type AND d.normalized_identifier = m.normalized_identifier
         WHERE m.employee_id = ${employeeId}::uuid AND m.ended_at IS NULL
           AND d.application_id = ANY(${[...applicationIds]}::uuid[])
           AND d.activity_date BETWEEN ${range.from}::date AND ${range.effectiveTo}::date
           AND d.basis = 'ACTIVE_IN_WINDOW' AND d.event_class IN ('VALUE', 'PASSIVE')
           AND d.superseded_by_import_id IS NULL
      ), ranked AS (
        SELECT *, row_number() OVER (PARTITION BY application_id ORDER BY activity_date DESC, window_from DESC) AS rank FROM windows
      )
      SELECT application_id, to_char(window_from, 'YYYY-MM-DD') AS from_day, to_char(activity_date, 'YYYY-MM-DD') AS to_day
        FROM ranked WHERE rank <= ${MAX_ACTIVE_WINDOWS} ORDER BY application_id, rank`;
    for (const row of rows) {
      const windows = byApplication.get(row.application_id) ?? [];
      windows.push({ from: row.from_day, to: row.to_day });
      byApplication.set(row.application_id, windows);
    }
    return byApplication;
  }

  /** The days the registrations of the person were observed on in the range, one row for each day (the machines of that day together; an application has one tool). */
  async collectorDays(
    applicationId: string,
    registrationIds: readonly string[],
    range: UsageRange,
  ): Promise<CollectorDayFacts[]> {
    if (registrationIds.length === 0) return [];
    const rows = await this.prisma.$queryRaw<
      Array<{
        day: string;
        tool: string;
        covered: boolean;
        responses: number;
        total_tokens: number;
        updated_at: Date;
      }>
    >`
      SELECT to_char(usage_date, 'YYYY-MM-DD') AS day, min(tool::text) AS tool, bool_or(coverage = 'COVERED') AS covered,
             sum(responses)::int AS responses, sum(total_tokens)::double precision AS total_tokens, max(received_at) AS updated_at
        FROM ai_usage_days
       WHERE application_id = ${applicationId}::uuid AND registration_id = ANY(${[...registrationIds]}::uuid[])
         AND usage_date BETWEEN ${range.from}::date AND ${range.effectiveTo}::date AND coverage IN ('COVERED', 'PARTIAL')
       GROUP BY usage_date
       ORDER BY usage_date`;

    return rows.map((row) => ({
      date: row.day,
      tool: row.tool,
      coverage: row.covered ? 'COVERED' : 'PARTIAL',
      active: row.responses > 0,
      responses: row.responses,
      totalTokens: row.total_tokens,
      updatedAt: row.updated_at,
    }));
  }

  /**
   * Vendor-reported usage of one person across every mapped software whose confirmed reports reach on or after `cutoff` (N17).
   * One statement: active mappings only (`ended_at IS NULL`), `VALUE`/`PASSIVE` non-superseded activity on or after `cutoff`
   * and strictly after the latest ended mapping of another employee for the same identifier (`D02-15`), with windows clamped.
   */
  async personalVendorUsage(
    employeeId: string,
    cutoff: BusinessDate,
    timeZone: string,
    tx?: DbTx,
  ): Promise<PersonalVendorUsageRow[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{ application_id: string; reported_until: string; active_dates: string[]; active_windows: ActiveWindow[] }>
    >(personalVendorUsageSql(employeeId, cutoff, timeZone));

    return rows.map((row) => ({
      applicationId: row.application_id,
      reportedUntil: row.reported_until,
      activeDates: row.active_dates,
      activeWindows: row.active_windows,
    }));
  }
}
