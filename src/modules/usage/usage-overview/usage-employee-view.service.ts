import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { PersonalVendorUsage } from '../public/usage-evidence.types';
import { usageCutoff } from '../public/usage-retention.policy';
import { UsageEmployeeRepo, type CollectorDayFacts, type SourceCoverage } from './usage-employee.repo';
import {
  MAX_DETAIL_SOURCES,
  type ActiveWindow,
  type CollectorDetail,
  type CountedRange,
  type EmployeeRef,
  type SoftwareDetail,
  type SoftwareLine,
  type SoftwareList,
  type VendorSourceDetail,
} from './usage-employee.types';
import { UsageOverviewRefusedError } from './usage-overview.errors';
import { dataStatusOf, resolveRange, wholeRangeOf } from './usage-overview.policy';
import { UsageOverviewRepo, type SeriesFilter, type SeriesRow } from './usage-overview.repo';
import { UsageOverviewPeopleService } from './usage-overview-people.service';
import { UsageOverviewScopeService, type ScopedEmployee } from './usage-overview-scope.service';
import type { ApplicationRef, UsagePeriod, UsageRange } from './usage-overview.types';

interface ViewQuery {
  from?: string | undefined;
  to?: string | undefined;
}

/** What is read to answer for one person: who they are, the range, the days counted (none while every day asked for is still to come). */
interface Reading {
  employee: ScopedEmployee;
  today: BusinessDate;
  purged: boolean;
  range: UsageRange;
  period: UsagePeriod | null;
}

const refName = (id: string, found: ReadonlyMap<string, ApplicationRef>): ApplicationRef =>
  found.get(id) ?? { id, name: id, logoUrl: null };

/**
 * What an IT Admin reads of one person's usage (`QĐ-111aw`, `QĐ-111ax`): the software they hold a seat of or used in a range, and, for one
 * software, what each source says of them separately. The person is shown by their code alone, never a name or a photo. A person outside the
 * departments of the IT Admin is not told apart from one who does not exist (D8). Nothing here sorts people or software by how much was
 * used; the counts of answers and of tokens are in the detail alone.
 */
@Injectable()
export class UsageEmployeeViewService {
  constructor(
    private readonly employees: UsageEmployeeRepo,
    private readonly series: UsageOverviewRepo,
    private readonly scope: UsageOverviewScopeService,
    private readonly ties: UsageOverviewPeopleService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
  ) {}

  /** Throws UsageOverviewRefusedError (`RANGE_INVALID`, `EMPLOYEE_NOT_FOUND`). */
  async software(
    actor: AuthenticatedPrincipal,
    employeeId: string,
    query: ViewQuery & { page: number; pageSize: number },
  ): Promise<SoftwareList> {
    const reading = await this.reading(actor, employeeId, query);
    const employee = refOf(reading.employee);
    const range = countedOf(reading);
    if (!reading.period) return { employee, range, items: [], total: 0 };
    const people = [personOf(reading.employee)];
    const entitled = await this.ties.entitledOf(people, reading.range);
    if (reading.purged) return this.purgedSoftware(employee, range, entitled, query);
    const { rows, total } = await this.series.page({
      ...this.filterOf(reading, reading.period, people),
      holders: await this.ties.holdersAmong(people, reading.range),
      entitled,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });
    const seats = new Set(entitled.map((pair) => pair.applicationId));
    const names = await this.namesOf(rows);
    const windows = await this.employees.activeWindows([...names.keys()], employeeId, reading.range);

    return {
      employee,
      range,
      items: rows.flatMap((row) =>
        row.applicationId
          ? [lineOf(row, refName(row.applicationId, names), seats, windows.get(row.applicationId) ?? [])]
          : [],
      ),
      total,
    };
  }

  /** Throws UsageOverviewRefusedError (`RANGE_INVALID`, `EMPLOYEE_NOT_FOUND`, `APPLICATION_NOT_FOUND`). */
  async detail(
    actor: AuthenticatedPrincipal,
    employeeId: string,
    applicationId: string,
    query: ViewQuery,
  ): Promise<SoftwareDetail> {
    const reading = await this.reading(actor, employeeId, query);
    const names = await this.namesOf([{ applicationId }]);
    if (!names.has(applicationId)) throw new UsageOverviewRefusedError('APPLICATION_NOT_FOUND');
    const base = {
      employee: refOf(reading.employee),
      application: refName(applicationId, names),
      range: countedOf(reading),
    };
    if (!reading.period || reading.purged) {
      return this.emptyDetailFor(reading, base, applicationId);
    }
    const people = [personOf(reading.employee)];
    const entitled = await this.ties.entitledOf(people, reading.range, applicationId);
    const holders = await this.ties.holdersAmong(people, reading.range, applicationId);
    const { rows } = await this.series.page({
      ...this.filterOf(reading, reading.period, people),
      applicationId,
      holders,
      entitled,
      skip: 0,
      take: 1,
    });
    const overall = rows[0];
    const sources = await this.sourcesOf(applicationId, reading, reading.period);
    const collector = await this.collectorOf(applicationId, holders, reading, reading.period);
    const windows = await this.employees.activeWindows([applicationId], employeeId, reading.range);

    return {
      ...base,
      hasSeat: entitled.length > 0,
      status: dataStatusOf(overall?.coveredDays ?? 0, reading.period.days),
      activeDays: overall?.activeDays ?? 0,
      coveredDays: overall?.coveredDays ?? 0,
      updatedAt: overall?.updatedAt ?? null,
      ...windowDetailOf(windows.get(applicationId), overall),
      ...sources,
      collector,
    };
  }

  private async reading(actor: AuthenticatedPrincipal, employeeId: string, query: ViewQuery): Promise<Reading> {
    const today = await this.organizationReads.businessToday();
    const resolved = resolveRange({ today, from: query.from, to: query.to });
    if (!resolved.ok) throw new UsageOverviewRefusedError('RANGE_INVALID', resolved.problem);
    const employee = await this.scope.employeeInScope(actor, employeeId, today);
    if (!employee) throw new UsageOverviewRefusedError('EMPLOYEE_NOT_FOUND');
    const purged = await this.scope.isPurgedLeaver(employee.employeeId, today);

    return { employee, today, purged, range: resolved.range, period: wholeRangeOf(resolved.range) };
  }

  private async emptyDetailFor(
    reading: Reading,
    base: { employee: EmployeeRef; application: ApplicationRef; range: CountedRange },
    applicationId: string,
  ): Promise<SoftwareDetail> {
    const hasSeat = reading.period
      ? (await this.ties.entitledOf([personOf(reading.employee)], reading.range, applicationId)).length > 0
      : false;

    return emptyDetail(base, hasSeat);
  }

  private async purgedSoftware(
    employee: EmployeeRef,
    range: CountedRange,
    entitled: ReadonlyArray<{ applicationId: string }>,
    query: { page: number; pageSize: number },
  ): Promise<SoftwareList> {
    const appIds = [...new Set(entitled.map((pair) => pair.applicationId))].sort();
    const slice = appIds.slice((query.page - 1) * query.pageSize, query.page * query.pageSize);
    const names = await this.namesOf(slice.map((applicationId) => ({ applicationId })));

    return {
      employee,
      range,
      items: slice.map((applicationId) => ({
        application: refName(applicationId, names),
        hasSeat: true,
        status: 'NO_DATA',
        activeDays: 0,
        coveredDays: 0,
        updatedAt: null,
        lastActiveWindow: null,
      })),
      total: appIds.length,
    };
  }

  private filterOf(
    reading: Reading,
    period: UsagePeriod,
    people: SeriesFilter['people'],
  ): Omit<SeriesFilter, 'holders' | 'entitled' | 'skip' | 'take'> {
    return {
      range: reading.range,
      retentionCutoff: usageCutoff(reading.today),
      periods: [period],
      grouping: 'APPLICATION',
      people,
    };
  }

  /** The applications of the rows, by id, with their name and logo, in one read. */
  private async namesOf(rows: ReadonlyArray<{ applicationId: string | null }>): Promise<Map<string, ApplicationRef>> {
    const ids = [...new Set(rows.flatMap((row) => (row.applicationId ? [row.applicationId] : [])))];
    const found = ids.length > 0 ? await this.catalog.getCollectorApplications(ids) : [];

    return new Map(
      found.map((app): [string, ApplicationRef] => [app.id, { id: app.id, name: app.name, logoUrl: app.logoUrl }]),
    );
  }

  /** What each vendor source says of the person: the days they were active in it, and how many days of the range its reports cover. */
  private async sourcesOf(
    applicationId: string,
    reading: Reading,
    period: UsagePeriod,
  ): Promise<{ vendorSources: VendorSourceDetail[]; sourcesTruncated: boolean }> {
    const read = await this.employees.sourceCoverage(
      applicationId,
      reading.range,
      MAX_DETAIL_SOURCES + 1,
      usageCutoff(reading.today),
    );
    const shown = read.slice(0, MAX_DETAIL_SOURCES);
    const active = await this.employees.vendorActiveDates(applicationId, reading.employee.employeeId, reading.range);

    return {
      vendorSources: shown.map((source) => sourceDetailOf(source, active, period)),
      sourcesTruncated: read.length > MAX_DETAIL_SOURCES,
    };
  }

  /** What the collector saw of the tool of the person, day by day; null when no machine of theirs sent a day of the application in the range. */
  private async collectorOf(
    applicationId: string,
    holders: SeriesFilter['holders'],
    reading: Reading,
    period: UsagePeriod,
  ): Promise<CollectorDetail | null> {
    const days = await this.employees.collectorDays(
      applicationId,
      [...new Set(holders.map((h) => h.registrationId))],
      reading.range,
    );

    return days.length === 0 ? null : collectorDetailOf(days, period);
  }

  /** Vendor-reported usage of `employeeId` within the 6-month retention window for personal-data export (N17). */
  async personalVendorUsage(employeeId: string, today: BusinessDate, tx?: DbTx): Promise<PersonalVendorUsage[]> {
    const timeZone = (await this.organizationReads.getOrganization(tx))?.timeZone ?? 'Asia/Ho_Chi_Minh';
    const rows = await this.employees.personalVendorUsage(employeeId, usageCutoff(today), timeZone, tx);
    if (rows.length === 0) return [];
    const apps = await this.catalog.getCollectorApplications(
      rows.map((row) => row.applicationId),
      tx,
    );
    const nameById = new Map(apps.map((app) => [app.id, app.name]));

    return rows
      .map((row) => ({
        applicationName: nameById.get(row.applicationId) ?? row.applicationId,
        reportedUntil: row.reportedUntil,
        activeDates: row.activeDates,
        activeWindows: row.activeWindows,
      }))
      .sort((a, b) => a.applicationName.localeCompare(b.applicationName));
  }
}

const personOf = (employee: ScopedEmployee) => ({
  employeeId: employee.employeeId,
  departmentId: employee.departmentId,
});
const refOf = (employee: ScopedEmployee): EmployeeRef => ({
  id: employee.employeeId,
  employeeCode: employee.employeeCode,
});
const countedOf = (reading: Reading): CountedRange => ({
  from: reading.range.from,
  to: reading.range.to,
  days: reading.period?.days ?? 0,
});

function emptyDetail(
  base: { employee: EmployeeRef; application: ApplicationRef; range: CountedRange },
  hasSeat: boolean,
): SoftwareDetail {
  return {
    ...base,
    hasSeat,
    status: 'NO_DATA',
    activeDays: 0,
    coveredDays: 0,
    updatedAt: null,
    lastActiveWindow: null,
    activeWindows: [],
    vendorSources: [],
    sourcesTruncated: false,
    collector: null,
  };
}

export function lastWindowOf(windows: readonly ActiveWindow[], lastActiveDate: string | null): ActiveWindow | null {
  let latest: ActiveWindow | null = null;
  for (const window of windows) {
    if (!latest || window.to > latest.to || (window.to === latest.to && window.from > latest.from)) latest = window;
  }
  return latest && (lastActiveDate === null || latest.to > lastActiveDate) ? latest : null;
}

function windowDetailOf(activeWindows: ActiveWindow[] = [], overall?: SeriesRow) {
  return { activeWindows, lastActiveWindow: lastWindowOf(activeWindows, overall?.lastActiveDate ?? null) };
}

function lineOf(
  row: SeriesRow,
  application: ApplicationRef,
  seats: ReadonlySet<string>,
  windows: readonly ActiveWindow[],
): SoftwareLine {
  return {
    application,
    hasSeat: seats.has(application.id),
    status: dataStatusOf(row.coveredDays, row.periodDays),
    activeDays: row.activeDays,
    coveredDays: row.coveredDays,
    updatedAt: row.updatedAt,
    lastActiveWindow: lastWindowOf(windows, row.lastActiveDate),
  };
}

function sourceDetailOf(
  source: SourceCoverage,
  active: ReadonlyArray<{ sourceId: string; date: string }>,
  period: UsagePeriod,
): VendorSourceDetail {
  const activeDates = active.filter((day) => day.sourceId === source.sourceId).map((day) => day.date);

  return {
    sourceId: source.sourceId,
    name: source.name,
    rowMeaning: source.rowMeaning,
    status: dataStatusOf(source.coveredDays, period.days),
    activeDays: activeDates.length,
    coveredDays: source.coveredDays,
    activeDates,
    updatedAt: source.updatedAt,
  };
}

function collectorDetailOf(days: readonly CollectorDayFacts[], period: UsagePeriod): CollectorDetail {
  return {
    tool: days[0].tool,
    status: dataStatusOf(days.length, period.days),
    activeDays: days.filter((day) => day.active).length,
    coveredDays: days.length,
    updatedAt: days.reduce<Date | null>(
      (latest, day) => (latest && latest > day.updatedAt ? latest : day.updatedAt),
      null,
    ),
    days: days.map((day) => ({
      date: day.date,
      coverage: day.coverage,
      active: day.active,
      responses: day.responses,
      totalTokens: day.totalTokens,
    })),
  };
}
