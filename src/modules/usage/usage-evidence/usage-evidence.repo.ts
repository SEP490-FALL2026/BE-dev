import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { EvidenceMatchMethod, EvidenceWindow, RowMeaning } from '../public/usage-evidence.types';
import { usageCutoff } from '../public/usage-retention.policy';
import { usageSourceTemplateJson } from '../vendor-source/vendor-source-template.json';
import { rowMeaningOf } from '../vendor-source/vendor-source.policy';
import type { UsageReportShape } from '../vendor-source/vendor-source.types';
import { clipVendorWindows, weakestMethod } from './usage-evidence.policy';

export interface VendorSourceFacts {
  id: string;
  name: string;
  rowMeaning: RowMeaning;
  activityDefinition: string;
  strictness: 'STRICT' | 'LOOSE';
  direction: 'POSITIVE_ONLY' | 'POSITIVE_AND_NEGATIVE';
  capMemberList: boolean;
  capLastActivity: boolean;
  capEventDetail: boolean;
  coverageFrom: BusinessDate;
  coverageTo: BusinessDate;
  /** The days each confirmed report covers, oldest first: the days between two reports that no report covers are not covered (`FR-4.14a`(3)). */
  windows: EvidenceWindow[];
}

export interface VendorDay {
  sourceId: string;
  employeeId: string;
  date: BusinessDate;
  eventClass: 'VALUE' | 'PASSIVE' | 'AUTH_ONLY';
  method: EvidenceMatchMethod;
}

export interface CollectorDay {
  registrationId: string;
  tool: string;
  date: BusinessDate;
  responses: number;
  attributedResponses: number;
}

export interface CollectorAccountRow {
  registrationId: string;
  tool: string;
  date: BusinessDate;
  email: string | null;
  responses: number;
}

/**
 * What the evidence of the usage of an application reads: the days each vendor reported tied to people through the mappings in force at the moment
 * of reading, and the days the collectors sent. Reads only; a fixed number of statements however many days there are. The volume of use is never read.
 */
@Injectable()
export class UsageEvidenceRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** The sources of the application with at least one confirmed report, with coverage windows clipped at the 6-month retention cutoff. */
  async vendorSources(applicationId: string, asOf: BusinessDate, tx?: DbTx): Promise<VendorSourceFacts[]> {
    const cutoff = usageCutoff(asOf);
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{
        id: string;
        name: string;
        report_shape: UsageReportShape;
        template: unknown;
        activity_definition: string;
        definition_strictness: 'STRICT' | 'LOOSE';
        evidence_direction: 'POSITIVE_ONLY' | 'POSITIVE_AND_NEGATIVE';
        cap_member_list: boolean;
        cap_last_activity: boolean;
        cap_event_detail: boolean;
        coverage_from: string;
        coverage_to: string;
        windows: Array<{ from: BusinessDate; to: BusinessDate; workspaceId: string | null }>;
      }>
    >`
      SELECT s.id, s.name, s.report_shape::text AS report_shape, s.template, s.activity_definition,
             s.definition_strictness::text AS definition_strictness,
             s.evidence_direction::text AS evidence_direction, s.cap_member_list, s.cap_last_activity, s.cap_event_detail,
             to_char(min(i.coverage_from), 'YYYY-MM-DD') AS coverage_from, to_char(max(i.coverage_to), 'YYYY-MM-DD') AS coverage_to,
             json_agg(json_build_object('from', to_char(i.coverage_from, 'YYYY-MM-DD'), 'to', to_char(i.coverage_to, 'YYYY-MM-DD'),
                        'workspaceId', i.workspace_id) ORDER BY i.coverage_from, i.coverage_to, i.id) AS windows
        FROM usage_sources s
        JOIN usage_imports i ON i.source_id = s.id AND i.status = 'COMPLETED'
       WHERE s.application_id = ${applicationId}::uuid
       GROUP BY s.id
       ORDER BY s.created_at, s.id`;

    return rows.map((row) => {
      const windows = clipVendorWindows(row.windows, cutoff);
      const coverageFrom = windows.reduce(
        (min, w) => (w.from < min ? w.from : min),
        windows[0]?.from ?? row.coverage_from,
      );
      const coverageTo = windows.reduce((max, w) => (w.to > max ? w.to : max), windows[0]?.to ?? row.coverage_to);

      return {
        id: row.id,
        name: row.name,
        rowMeaning: rowMeaningOf(row.report_shape, usageSourceTemplateJson.decode(row.template), {
          memberList: row.cap_member_list,
          lastActivity: row.cap_last_activity,
          eventDetail: row.cap_event_detail,
        }),
        activityDefinition: row.activity_definition,
        strictness: row.definition_strictness,
        direction: row.evidence_direction,
        capMemberList: row.cap_member_list,
        capLastActivity: row.cap_last_activity,
        capEventDetail: row.cap_event_detail,
        coverageFrom,
        coverageTo,
        windows,
      };
    });
  }

  /**
   * The days of these people on or before `asOf` that no later report took over, each tied to the person through the mapping in force now
   * (an identifier with no mapping, or whose mapping ended, belongs to nobody: `INV-12`, `DA6-11`).
   */
  async vendorDays(
    applicationId: string,
    employeeIds: readonly string[],
    asOf: BusinessDate,
    tx?: DbTx,
  ): Promise<VendorDay[]> {
    if (employeeIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{
        source_id: string;
        employee_id: string;
        activity_date: string;
        event_class: VendorDay['eventClass'];
        method: EvidenceMatchMethod;
      }>
    >`
      SELECT d.source_id, m.employee_id, to_char(d.activity_date, 'YYYY-MM-DD') AS activity_date, d.event_class::text AS event_class,
             m.method::text AS method
        FROM usage_activity_days d
        JOIN usage_identity_mappings m
          ON m.organization_id = d.organization_id AND m.application_id = d.application_id AND m.identifier_type = d.identifier_type
         AND m.normalized_identifier = d.normalized_identifier AND m.ended_at IS NULL
       WHERE d.application_id = ${applicationId}::uuid AND m.employee_id = ANY(${[...employeeIds]}::uuid[])
         AND d.superseded_by_import_id IS NULL AND d.activity_date <= ${asOf}::date`;

    return rows.map((row) => ({
      sourceId: row.source_id,
      employeeId: row.employee_id,
      date: row.activity_date,
      eventClass: row.event_class,
      method: row.method,
    }));
  }

  /** The last day a mapping of each of these people was tied or taken back after an earlier tie of the same identifier ended. */
  async mappingChanges(
    applicationId: string,
    employeeIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, BusinessDate>> {
    if (employeeIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).$queryRaw<Array<{ employee_id: string; changed_on: string }>>`
      SELECT employee_id, to_char(max(changed_on), 'YYYY-MM-DD') AS changed_on
        FROM (
          SELECT m.employee_id, m.ended_at::date AS changed_on
            FROM usage_identity_mappings m
           WHERE m.application_id = ${applicationId}::uuid AND m.employee_id = ANY(${[...employeeIds]}::uuid[]) AND m.ended_at IS NOT NULL
          UNION ALL
          SELECT m.employee_id, m.created_at::date
            FROM usage_identity_mappings m
           WHERE m.application_id = ${applicationId}::uuid AND m.employee_id = ANY(${[...employeeIds]}::uuid[]) AND m.ended_at IS NULL
             AND EXISTS (SELECT 1 FROM usage_identity_mappings o
                          WHERE o.application_id = m.application_id AND o.identifier_type = m.identifier_type
                            AND o.normalized_identifier = m.normalized_identifier AND o.ended_at IS NOT NULL)
        ) changes
       GROUP BY employee_id`;

    return new Map(rows.map((row) => [row.employee_id, row.changed_on]));
  }

  /** Weakest active mapping method (`ended_at IS NULL`) per employee for `applicationId` (survives activity-day purge, `VD-N1t`). */
  async activeMappingMethods(
    applicationId: string,
    employeeIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, EvidenceMatchMethod>> {
    if (employeeIds.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).$queryRaw<Array<{ employee_id: string; methods: EvidenceMatchMethod[] }>>`
      SELECT employee_id, array_agg(DISTINCT method::text) AS methods
        FROM usage_identity_mappings
       WHERE application_id = ${applicationId}::uuid
         AND employee_id = ANY(${[...employeeIds]}::uuid[])
         AND ended_at IS NULL
       GROUP BY employee_id`;

    const out = new Map<string, EvidenceMatchMethod>();
    for (const row of rows) {
      const method = weakestMethod(row.methods);
      if (method) out.set(row.employee_id, method);
    }

    return out;
  }

  /** The identifiers of the application nobody is tied to (open or dismissed), each with the last day it was active and who it may be. */
  async unmatched(
    applicationId: string,
    tx?: DbTx,
  ): Promise<
    Array<{ status: 'OPEN' | 'DISMISSED'; lastActivityDate: BusinessDate | null; candidateEmployeeIds: string[] }>
  > {
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{ status: 'OPEN' | 'DISMISSED'; last_date: string | null; candidate_employee_ids: string[] }>
    >`
      SELECT u.status::text AS status, u.candidate_employee_ids,
             (SELECT to_char(max(d.activity_date), 'YYYY-MM-DD') FROM usage_activity_days d
               WHERE d.application_id = u.application_id AND d.identifier_type = u.identifier_type
                 AND d.normalized_identifier = u.normalized_identifier AND d.superseded_by_import_id IS NULL
                 AND d.event_class IN ('VALUE', 'PASSIVE')) AS last_date
        FROM usage_unmatched_identities u
       WHERE u.application_id = ${applicationId}::uuid AND u.status IN ('OPEN', 'DISMISSED')
       ORDER BY u.id`;

    return rows.map((row) => ({
      status: row.status,
      lastActivityDate: row.last_date,
      candidateEmployeeIds: row.candidate_employee_ids,
    }));
  }

  /** The registrations that sent usage of the application (a few: one for each machine). */
  async collectorRegistrations(applicationId: string, tx?: DbTx): Promise<string[]> {
    const rows = await (tx ?? this.prisma).aiUsageDay.findMany({
      where: { applicationId },
      select: { registrationId: true },
      distinct: ['registrationId'],
    });

    return rows.map((row) => row.registrationId);
  }

  /** The days of these registrations on or before `asOf` that a collector observed, with response and attributed counts. */
  async collectorDays(
    applicationId: string,
    registrationIds: readonly string[],
    asOf: BusinessDate,
    tx?: DbTx,
  ): Promise<CollectorDay[]> {
    if (registrationIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{
        registration_id: string;
        tool: string;
        usage_date: string;
        responses: number;
        attributed_responses: number;
      }>
    >`
      SELECT registration_id, tool::text AS tool, to_char(usage_date, 'YYYY-MM-DD') AS usage_date,
             responses, attributed_responses
        FROM ai_usage_days
       WHERE application_id = ${applicationId}::uuid AND registration_id = ANY(${[...registrationIds]}::uuid[])
         AND coverage IN ('COVERED', 'PARTIAL') AND usage_date <= ${asOf}::date`;

    return rows.map((row) => ({
      registrationId: row.registration_id,
      tool: row.tool,
      date: row.usage_date,
      responses: row.responses,
      attributedResponses: row.attributed_responses,
    }));
  }

  /** Positive per-account breakdown rows on the given registrations, on covered/partial days up to `asOf`. */
  async collectorAccountsForDays(
    applicationId: string,
    registrationIds: readonly string[],
    asOf: BusinessDate,
    tx?: DbTx,
  ): Promise<CollectorAccountRow[]> {
    if (registrationIds.length === 0) return [];
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{
        registration_id: string;
        tool: string;
        usage_date: string;
        email: string | null;
        responses: number;
      }>
    >`
      SELECT a.registration_id, a.tool::text AS tool, to_char(a.usage_date, 'YYYY-MM-DD') AS usage_date,
             a.email, a.responses
        FROM ai_usage_account_days a
        JOIN ai_usage_days d
          ON d.registration_id = a.registration_id AND d.tool = a.tool AND d.usage_date = a.usage_date
       WHERE d.application_id = ${applicationId}::uuid
         AND d.registration_id = ANY(${[...registrationIds]}::uuid[])
         AND d.coverage IN ('COVERED', 'PARTIAL')
         AND d.usage_date <= ${asOf}::date
         AND a.responses > 0`;

    return rows.map((row) => ({
      registrationId: row.registration_id,
      tool: row.tool,
      date: row.usage_date,
      email: row.email,
      responses: row.responses,
    }));
  }

  /** Positive per-account rows matching candidate emails across any device in the organization, indexed by `(email, usage_date)`. */
  async collectorExternalAccountRows(
    applicationId: string,
    emails: readonly string[],
    asOf: BusinessDate,
    tx?: DbTx,
  ): Promise<CollectorAccountRow[]> {
    if (emails.length === 0) return [];
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{
        registration_id: string;
        tool: string;
        usage_date: string;
        email: string | null;
        responses: number;
      }>
    >`
      SELECT a.registration_id, a.tool::text AS tool, to_char(a.usage_date, 'YYYY-MM-DD') AS usage_date,
             a.email, a.responses
        FROM ai_usage_account_days a
        JOIN ai_usage_days d
          ON d.registration_id = a.registration_id AND d.tool = a.tool AND d.usage_date = a.usage_date
       WHERE a.email = ANY(${[...emails]}::text[])
         AND a.usage_date <= ${asOf}::date
         AND a.responses > 0
         AND d.application_id = ${applicationId}::uuid
         AND d.coverage IN ('COVERED', 'PARTIAL')`;

    return rows.map((row) => ({
      registrationId: row.registration_id,
      tool: row.tool,
      date: row.usage_date,
      email: row.email,
      responses: row.responses,
    }));
  }

  /** The first and the last day a collector observed anything of the application up to `asOf`; null when none did. */
  async collectorCoverage(
    applicationId: string,
    asOf: BusinessDate,
    tx?: DbTx,
  ): Promise<{ from: BusinessDate; to: BusinessDate } | null> {
    const rows = await (tx ?? this.prisma).$queryRaw<Array<{ from_date: string | null; to_date: string | null }>>`
      SELECT to_char(min(usage_date), 'YYYY-MM-DD') AS from_date, to_char(max(usage_date), 'YYYY-MM-DD') AS to_date
        FROM ai_usage_days
       WHERE application_id = ${applicationId}::uuid AND coverage IN ('COVERED', 'PARTIAL') AND usage_date <= ${asOf}::date`;
    const row = rows[0];

    return row?.from_date && row.to_date ? { from: row.from_date, to: row.to_date } : null;
  }

  /** How many findings of activity with no seat are open. */
  countOpenFindings(tx?: DbTx): Promise<number> {
    return (tx ?? this.prisma).usageNoAssignmentFinding.count({ where: { status: 'OPEN' } });
  }
}
