import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../../catalog/public/catalog.api';
import { LicensingUsageApi } from '../../../licensing/public/licensing-usage.api';
import { IdentityRepo } from '../../identity/identity.repo';
import { NoAssignmentFindingRepo } from '../../identity/no-assignment-finding.repo';
import type { SourceRecord } from '../../vendor-source/vendor-source.types';
import type { StoredRow } from '../vendor-import.types';
import { memberFindingOf } from './vendor-import-people.policy';
import {
  mappingToWrite,
  rangeCovered,
  uncoveredActivity,
  type ActivitySpan,
} from './vendor-import-confirmation.policy';

type JudgedRow = StoredRow & { candidates: string[] };

export interface PeopleOutcome {
  mappingsCreated: number;
  findingsOpened: number;
  findingsClosed: number;
}

const confidenceOf = (method: string): 'HIGH' | 'MEDIUM' => (method === 'ALIAS_RULE' ? 'MEDIUM' : 'HIGH');

function activityIn(row: StoredRow, window: ActivitySpan): ActivitySpan[] {
  return row.cells.days.flatMap((day) => {
    if (day.eventClass !== 'VALUE' && day.eventClass !== 'PASSIVE') return [];
    // A last activity before the report is a fact of the past, not activity without a seat now.
    if (day.date < window.from || day.date > window.to) return [];
    return [{ from: day.windowFrom ?? day.date, to: day.date }];
  });
}

/**
 * What a confirmed report leaves about people, beside the days: the mappings a new match makes (with the identifier as the vendor wrote it), the
 * identifiers nobody could be tied to (in the queue, `INV-12`) and the people who were active with no seat to cover the day (`FR-4.8`, Q-84). It
 * never makes a seat.
 */
@Injectable()
export class VendorImportPeopleService {
  constructor(
    private readonly identities: IdentityRepo,
    private readonly findings: NoAssignmentFindingRepo,
    private readonly licensingUsage: LicensingUsageApi,
    private readonly catalog: CatalogApi,
  ) {}

  async record(
    tx: DbTx,
    input: {
      source: SourceRecord;
      importId: string;
      actorAppUserId: string;
      now: Date;
      today: BusinessDate;
      /** The window the report covers: activity with no seat is looked for in it only. */
      window: { from: BusinessDate; to: BusinessDate };
    },
    rows: readonly JudgedRow[],
  ): Promise<PeopleOutcome> {
    const mappingsCreated = await this.writeMappings(tx, input, rows);
    await this.queueUnmatched(tx, input, rows);
    const { opened, closed } = await this.judgeSeats(tx, input, rows);

    const membersOpened = await this.openMemberFindings(tx, input, rows);
    return { mappingsCreated, findingsOpened: opened + membersOpened, findingsClosed: closed };
  }

  private async openMemberFindings(
    tx: DbTx,
    input: { source: SourceRecord; importId: string; today: BusinessDate; window: ActivitySpan },
    rows: readonly StoredRow[],
  ): Promise<number> {
    if (!input.source.capabilities.memberList) return 0;
    const people = new Map(
      rows.flatMap((row) =>
        row.outcome === 'MATCHED' && row.employeeId && row.matchMethod && row.matchMethod !== 'ALIAS_RULE'
          ? [[row.employeeId, row.matchMethod] as const]
          : [],
      ),
    );
    if (people.size === 0) return 0;
    const seats = await this.licensingUsage.listAssignmentIntervals(
      {
        applicationId: input.source.applicationId,
        employeeIds: [...people.keys()],
        from: input.window.to,
        to: input.today,
      },
      tx,
    );
    const covered = new Set(seats.map((seat) => seat.employeeId));
    const admins = await this.catalog.getWorkingDeclaredAdminsOfApplication(input.source.applicationId, tx);
    let opened = 0;
    for (const [employeeId, matchedBy] of people) {
      const member = memberFindingOf({
        capMemberList: true,
        matchedBy,
        windowTo: input.window.to,
        coveredFromWindowToToday: covered.has(employeeId),
        declaredAdmin: admins.has(employeeId),
      });
      if (!member) continue;
      const inserted = await this.findings.openOrWiden(tx, {
        ...member,
        organizationId: input.source.organizationId,
        applicationId: input.source.applicationId,
        employeeId,
        firstActivityDate: member.memberOn,
        lastActivityDate: member.memberOn,
        importId: input.importId,
      });
      if (inserted) opened += 1;
    }
    return opened;
  }

  private async writeMappings(
    tx: DbTx,
    input: { source: SourceRecord; actorAppUserId: string; now: Date },
    rows: readonly StoredRow[],
  ): Promise<number> {
    const { source } = input;
    const matched = [
      ...new Set(rows.filter((row) => row.outcome === 'MATCHED').map((row) => row.identifierNormalized)),
    ];
    const inForce = await this.identities.mappingsInForce(source.applicationId, source.identifierType, matched, tx);
    const methods = new Map([...inForce].map(([identifier, mapping]) => [identifier, mapping.method]));
    const wanted = new Map<string, Parameters<IdentityRepo['insertMappingsIfAbsent']>[1][number]>();
    for (const row of rows) {
      const method = mappingToWrite(row, methods);
      if (method === null || row.employeeId === null || wanted.has(row.identifierNormalized)) continue;
      wanted.set(row.identifierNormalized, {
        organizationId: source.organizationId,
        applicationId: source.applicationId,
        identifierType: source.identifierType,
        normalizedIdentifier: row.identifierNormalized,
        rawIdentifier: row.identifierRaw,
        employeeId: row.employeeId,
        method,
        confidence: confidenceOf(method),
      });
    }
    const created = await this.identities.insertMappingsIfAbsent(tx, [...wanted.values()], input.actorAppUserId);
    await this.identities.resolveByMappings(
      tx,
      {
        applicationId: source.applicationId,
        identifierType: source.identifierType,
        byAppUserId: input.actorAppUserId,
        at: input.now,
      },
      created,
    );

    return created.size;
  }

  private async queueUnmatched(
    tx: DbTx,
    input: { source: SourceRecord; importId: string },
    rows: readonly JudgedRow[],
  ): Promise<void> {
    const emergency = new Set(
      (await this.catalog.getEmergencyAccountIdentitiesOfApplication(input.source.applicationId, tx)).map((id) =>
        id.trim().toLowerCase(),
      ),
    );
    const items = new Map<
      string,
      {
        normalizedIdentifier: string;
        rawIdentifier: string;
        reason: 'NOT_FOUND' | 'AMBIGUOUS';
        candidateEmployeeIds: string[];
      }
    >();
    for (const row of rows) {
      if (row.outcome !== 'UNMATCHED' && row.outcome !== 'AMBIGUOUS') continue;
      if (emergency.has(row.identifierNormalized.trim().toLowerCase())) continue;
      items.set(row.identifierNormalized, {
        normalizedIdentifier: row.identifierNormalized,
        rawIdentifier: row.identifierRaw,
        reason: row.outcome === 'AMBIGUOUS' ? 'AMBIGUOUS' : 'NOT_FOUND',
        candidateEmployeeIds: row.candidates,
      });
    }
    const { source } = input;
    await this.identities.upsertUnmatchedMany(
      tx,
      {
        organizationId: source.organizationId,
        applicationId: source.applicationId,
        sourceId: source.id,
        identifierType: source.identifierType,
        importId: input.importId,
      },
      [...items.values()],
    );
  }

  /**
   * Opens a finding for each matched person with activity in the window that no seat covers (`FR-4.8`), then closes each open finding of the
   * people of the report whose own days, first to last, a seat covers now: a finding is never closed for days it does not name.
   */
  private async judgeSeats(
    tx: DbTx,
    input: { source: SourceRecord; importId: string; now: Date; window: { from: BusinessDate; to: BusinessDate } },
    rows: readonly StoredRow[],
  ): Promise<{ opened: number; closed: number }> {
    const activityOf = new Map<string, ActivitySpan[]>();
    const people = new Set<string>();
    for (const row of rows) {
      // A person found only by the rule of aliases is not sure enough to be told they used the tool without a seat (`FR-4.8`, `TC-2`).
      if (row.outcome !== 'MATCHED' || row.employeeId === null || row.matchMethod === 'ALIAS_RULE') continue;
      people.add(row.employeeId);
      const activity = activityIn(row, input.window);
      if (activity.length === 0) continue;
      const previous = activityOf.get(row.employeeId);
      if (previous) previous.push(...activity);
      else activityOf.set(row.employeeId, activity);
    }
    if (people.size === 0) return { opened: 0, closed: 0 };

    const opened = await this.openFindings(tx, input, activityOf);
    const closed = await this.closeFindings(tx, input, [...people]);

    return { opened, closed };
  }

  private async openFindings(
    tx: DbTx,
    input: { source: SourceRecord; importId: string },
    activityOf: ReadonlyMap<string, readonly ActivitySpan[]>,
  ): Promise<number> {
    const all = [...activityOf.values()].flatMap((spans) => spans.flatMap(({ from, to }) => [from, to])).sort();
    if (all.length === 0) return 0;
    const seats = await this.licensingUsage.listAssignmentIntervals(
      {
        applicationId: input.source.applicationId,
        employeeIds: [...activityOf.keys()],
        from: all[0],
        to: all[all.length - 1],
      },
      tx,
    );
    let opened = 0;
    for (const [employeeId, activity] of activityOf) {
      const gap = uncoveredActivity(
        activity,
        seats.filter((seat) => seat.employeeId === employeeId),
      );
      if (gap === null) continue;
      const inserted = await this.findings.openOrWiden(tx, {
        kind: 'ACTIVITY',
        organizationId: input.source.organizationId,
        applicationId: input.source.applicationId,
        employeeId,
        firstActivityDate: gap.first,
        lastActivityDate: gap.last,
        importId: input.importId,
      });
      if (inserted) opened += 1;
    }

    return opened;
  }

  private async closeFindings(
    tx: DbTx,
    input: { source: SourceRecord; now: Date },
    people: readonly string[],
  ): Promise<number> {
    const ranges = await this.findings.openRangesOf(input.source.applicationId, people, tx);
    if (ranges.size === 0) return 0;
    const days = [...ranges.values()].flatMap((range) => [range.first, range.last]).sort();
    const seats = await this.licensingUsage.listAssignmentIntervals(
      {
        applicationId: input.source.applicationId,
        employeeIds: [...ranges.keys()],
        from: days[0],
        to: days[days.length - 1],
      },
      tx,
    );
    const covered = [...ranges].flatMap(([employeeId, range]) =>
      rangeCovered(
        range,
        seats.filter((seat) => seat.employeeId === employeeId),
      )
        ? [employeeId]
        : [],
    );

    return this.findings.closeCovered(tx, {
      applicationId: input.source.applicationId,
      employeeIds: covered,
      at: input.now,
      reason: 'ASSIGNMENT_COVERS',
    });
  }
}
